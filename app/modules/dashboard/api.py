from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core.auth.dashboard_access import DashboardPrincipal, Permission
from app.core.auth.dependencies import (
    require_dashboard_permission,
    set_dashboard_error_format,
    validate_dashboard_session,
)
from app.core.openai.model_registry import get_model_registry, is_public_model
from app.core.usage.pricing import UsageTokens, calculate_cost_from_usage
from app.core.usage.pricing_catalog import get_active_prices
from app.db.session import detach_session_objects, get_background_session
from app.dependencies import DashboardContext, ProxyContext, get_dashboard_context, get_proxy_context
from app.modules.dashboard.cli_effort import display_efforts
from app.modules.dashboard.schemas import (
    ActiveAccountLeases,
    DashboardOverviewResponse,
    DashboardOverviewTimeframeKey,
    DashboardProjectionsResponse,
    DashboardRequestActivityResponse,
    RoutingSignal,
)
from app.modules.model_sources.catalog import source_models_to_upstream_models
from app.modules.model_sources.repository import ModelSourcesRepository
from app.modules.proxy.route_activity import recent_route_signals
from app.modules.read_snapshots.service import SnapshotReader

router = APIRouter(
    prefix="/api",
    tags=["dashboard"],
    dependencies=[Depends(validate_dashboard_session), Depends(set_dashboard_error_format)],
)


@router.get(
    "/dashboard/overview",
    response_model=DashboardOverviewResponse,
    dependencies=[Depends(require_dashboard_permission(Permission.ACCOUNTS_READ))],
)
async def get_overview(
    timeframe: DashboardOverviewTimeframeKey = Query("7d"),
    timezone_hint: str | None = Query(None, alias="timezone", max_length=100),
    principal: DashboardPrincipal = Depends(validate_dashboard_session),
    context: DashboardContext = Depends(get_dashboard_context),
) -> DashboardOverviewResponse:
    payload = await SnapshotReader(context.session).dashboard(
        timeframe=timeframe,
        redact_identity=not principal.has(Permission.ACCOUNTS_WRITE),
        timezone_hint=timezone_hint,
    )
    return DashboardOverviewResponse.model_validate(payload)


@router.get(
    "/dashboard/projections",
    response_model=DashboardProjectionsResponse,
    dependencies=[Depends(require_dashboard_permission(Permission.ACCOUNTS_READ))],
)
async def get_projections(
    context: DashboardContext = Depends(get_dashboard_context),
) -> DashboardProjectionsResponse:
    payload = await SnapshotReader(context.session).dashboard(timeframe=None)
    return DashboardProjectionsResponse.model_validate(payload)


@router.get(
    "/dashboard/request-activity",
    response_model=DashboardRequestActivityResponse,
    dependencies=[Depends(require_dashboard_permission(Permission.ACCOUNTS_READ))],
)
async def get_request_activity(
    timezone_name: Annotated[str | None, Query(alias="timezone")] = None,
    context: DashboardContext = Depends(get_dashboard_context),
) -> DashboardRequestActivityResponse:
    return await context.service.get_request_activity(timezone_name)


@router.get("/dashboard/activity", dependencies=[Depends(require_dashboard_permission(Permission.DASHBOARD_READ))])
async def get_routing_activity(
    principal: DashboardPrincipal = Depends(validate_dashboard_session),
    context: ProxyContext = Depends(get_proxy_context),
) -> list[ActiveAccountLeases]:
    show_identity = principal.has(Permission.ACCOUNTS_WRITE)
    return [
        ActiveAccountLeases(account_id=account_id if show_identity else None, creates=creates, streams=streams)
        for account_id, creates, streams in await context.service.active_account_leases()
    ]


@router.get(
    "/dashboard/activity/signals", dependencies=[Depends(require_dashboard_permission(Permission.DASHBOARD_READ))]
)
async def get_activity_signals(
    principal: DashboardPrincipal = Depends(validate_dashboard_session),
) -> list[RoutingSignal]:
    show_identity = principal.has(Permission.ACCOUNTS_WRITE)
    rows = recent_route_signals()
    can_read_turns = principal.has(Permission.CONVERSATIONS_READ)
    efforts = await display_efforts([
        (row.conversation_id if can_read_turns else None, row.model, row.reasoning_effort, row.observed_at_ms / 1000)
        for row in rows
    ])
    return [
        RoutingSignal(
            account_id=row.account_id if show_identity else None,
            model=row.model,
            reasoning_effort=effort,
            kind=row.kind,
            sequence=row.sequence,
            observed_at_ms=row.observed_at_ms,
        )
        for row, effort in zip(rows, efforts, strict=True)
    ]


@router.get(
    "/dashboard/activity/quotes", dependencies=[Depends(require_dashboard_permission(Permission.DASHBOARD_READ))]
)
async def get_activity_quotes(
    requested_at: datetime,
    input_tokens: int = Query(ge=0, le=2**53 - 1),
    output_tokens: int = Query(ge=0, le=2**53 - 1),
    cached_tokens: int = Query(ge=0, le=2**53 - 1),
    service_tier: str | None = Query(None, max_length=64),
) -> dict[str, float | None]:
    usage = UsageTokens(input_tokens, output_tokens, min(cached_tokens, input_tokens))
    return {
        model: calculate_cost_from_usage(usage, price, service_tier=service_tier, requested_at=requested_at)
        for model, price in get_active_prices().items()
    }


@router.get("/models", dependencies=[Depends(require_dashboard_permission(Permission.DASHBOARD_READ))])
async def list_models() -> dict:
    registry = get_model_registry()
    models_by_slug = registry.get_models_with_fallback()
    if not models_by_slug:
        return {"models": []}
    allowed_efforts = {"minimal", "low", "medium", "high", "xhigh", "max", "ultra"}

    def _normalize_effort(value: str | None) -> str | None:
        if not isinstance(value, str):
            return None
        normalized = value.strip().lower()
        if normalized in allowed_efforts:
            return normalized
        return None

    # Offer every model that becomes listable once selected. That includes Codex
    # shell-command models upstream flags API-unsupported: naming one in a key's
    # allowlist is the only way to list it in that key's OpenAI-compatible catalog.
    models = [
        {
            "id": slug,
            "name": model.display_name or slug,
            "sourceOnly": False,
            "apiUnsupported": not model.supported_in_api,
            "supportedReasoningEfforts": list(
                dict.fromkeys(
                    effort
                    for effort in (_normalize_effort(level.effort) for level in model.supported_reasoning_levels)
                    if effort is not None
                )
            ),
            "defaultReasoningEffort": _normalize_effort(model.default_reasoning_level),
        }
        for slug, model in models_by_slug.items()
        if is_public_model(model, {model.slug})
    ]
    # The API-key "allowed models" picker must offer OpenAI-compatible source
    # models too, or source-scoped allowlists cannot be configured in the UI.
    seen_slugs = set(models_by_slug)
    async with get_background_session() as session:
        sources = await ModelSourcesRepository(session).list_enabled_sources()
        detach_session_objects(session)
    for source_model in source_models_to_upstream_models(sources):
        if source_model.slug in seen_slugs:
            continue
        seen_slugs.add(source_model.slug)
        models.append(
            {
                "id": source_model.slug,
                "name": source_model.display_name or source_model.slug,
                "sourceOnly": True,
                "apiUnsupported": False,
            }
        )
    return {"models": models}
