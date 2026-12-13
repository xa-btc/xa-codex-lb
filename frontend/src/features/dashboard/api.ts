import { z } from "zod";
import { get } from "@/lib/api-client";

import {
  ConversationDetailsSchema,
  ConversationsResponseSchema,
  DEFAULT_OVERVIEW_TIMEFRAME,
  DashboardOverviewSchema,
  DashboardProjectionsSchema,
  RequestActivityResponseSchema,
  RequestLogFilterOptionsSchema,
  RequestLogsResponseSchema,
  type ConversationTimeframe,
  type OverviewTimeframe,
  type RequestLog,
  type RequestLogTimeframe,
} from "@/features/dashboard/schemas";

const DASHBOARD_PATH = "/api/dashboard";
const REQUEST_LOGS_PATH = "/api/request-logs";
const CONVERSATIONS_PATH = "/api/conversations";
const REQUEST_ACTIVITY_PATH = `${DASHBOARD_PATH}/request-activity`;

export type RequestLogsListFilters = {
  activityDisplay?: boolean;
  limit?: number;
  offset?: number;
  search?: string;
  accountIds?: string[];
  apiKeyIds?: string[];
  statuses?: string[];
  modelOptions?: string[];
  upstreams?: string[];
  timeframe?: Exclude<RequestLogTimeframe, "all">;
  since?: string;
  until?: string;
  conversationId?: string;
};

export type RequestLogFacetFilters = {
  timeframe?: Exclude<RequestLogTimeframe, "all">;
  since?: string;
  until?: string;
  accountIds?: string[];
  apiKeyIds?: string[];
  modelOptions?: string[];
  upstreams?: string[];
  statuses?: string[];
};

export type DashboardOverviewParams = {
  timeframe?: OverviewTimeframe;
};

export type DashboardRequestActivityParams = {
  timezone?: string;
};

function appendMany(params: URLSearchParams, key: string, values?: string[]): void {
  if (!values || values.length === 0) {
    return;
  }
  for (const value of values) {
    if (value) {
      params.append(key, value);
    }
  }
}

export function getDashboardOverview(params: DashboardOverviewParams = {}) {
  const query = new URLSearchParams();
  query.set("timeframe", params.timeframe ?? DEFAULT_OVERVIEW_TIMEFRAME);
  query.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
  return get(`${DASHBOARD_PATH}/overview?${query.toString()}`, DashboardOverviewSchema);
}

export function getDashboardProjections() {
  return get(`${DASHBOARD_PATH}/projections`, DashboardProjectionsSchema);
}

export function getDashboardRequestActivity(params: DashboardRequestActivityParams = {}) {
  const query = new URLSearchParams();
  if (params.timezone) {
    query.set("timezone", params.timezone);
  }
  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  return get(`${REQUEST_ACTIVITY_PATH}${suffix}`, RequestActivityResponseSchema);
}

const leasesSchema = z.array(z.object({
  accountId: z.string().nullable(),
  creates: z.number().int().nonnegative(),
  streams: z.number().int().nonnegative(),
}));

const signalSchema = z.object({
  accountId: z.string().nullable(),
  model: z.string(),
  reasoningEffort: z.string().nullable().default(null),
  kind: z.enum(["started", "output", "reasoning", "tool"]),
  sequence: z.number().int(),
  observedAtMs: z.number(),
});
export type RouteSignal = z.infer<typeof signalSchema>;
export function getActivitySignals() {
  return get("/api/dashboard/activity/signals", signalSchema.array());
}

export function getActivityQuotes(row: RequestLog) {
  if (row.inputTokens == null || row.outputTokens == null) throw new Error("Missing request usage");
  const params = new URLSearchParams({
    requested_at: row.requestedAt,
    input_tokens: String(row.inputTokens),
    output_tokens: String(row.outputTokens),
    cached_tokens: String(row.cachedInputTokens ?? 0),
  });
  if (row.serviceTier) params.set("service_tier", row.serviceTier);
  return get("/api/dashboard/activity/quotes?" + params, z.record(z.string(), z.number().nonnegative().nullable()));
}

export function getRoutingActivity() {
  return get("/api/dashboard/activity", leasesSchema);
}

export function getRequestLogs(params: RequestLogsListFilters = {}) {
  const query = new URLSearchParams();
  if (params.activityDisplay) query.set("activityDisplay", "true");
  if (typeof params.limit === "number") {
    query.set("limit", String(params.limit));
  }
  if (typeof params.offset === "number") {
    query.set("offset", String(params.offset));
  }
  if (params.search) {
    query.set("search", params.search);
  }
  appendMany(query, "accountId", params.accountIds);
  appendMany(query, "apiKeyId", params.apiKeyIds);
  appendMany(query, "status", params.statuses);
  appendMany(query, "modelOption", params.modelOptions);
  appendMany(query, "upstream", params.upstreams);
  if (params.conversationId) {
    query.set("conversation_id", params.conversationId);
  }
  if (params.timeframe) {
    query.set("timeframe", params.timeframe);
  }
  if (params.since) {
    query.set("since", params.since);
  }
  if (params.until) {
    query.set("until", params.until);
  }
  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  return get(`${REQUEST_LOGS_PATH}${suffix}`, RequestLogsResponseSchema);
}

export function getRequestLogOptions(params: RequestLogFacetFilters = {}) {
  const query = new URLSearchParams();
  if (params.timeframe) {
    query.set("timeframe", params.timeframe);
  }
  if (params.since) {
    query.set("since", params.since);
  }
  if (params.until) {
    query.set("until", params.until);
  }
  appendMany(query, "accountId", params.accountIds);
  appendMany(query, "apiKeyId", params.apiKeyIds);
  appendMany(query, "modelOption", params.modelOptions);
  appendMany(query, "upstream", params.upstreams);
  appendMany(query, "status", params.statuses);
  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  return get(`${REQUEST_LOGS_PATH}/options${suffix}`, RequestLogFilterOptionsSchema);
}

export type ConversationListFilters = {
  limit?: number;
  offset?: number;
  search?: string;
  timeframe?: ConversationTimeframe;
  since?: string;
};

export function getConversations(params: ConversationListFilters = {}) {
  const query = new URLSearchParams();
  if (typeof params.limit === "number") {
    query.set("limit", String(params.limit));
  }
  if (typeof params.offset === "number") {
    query.set("offset", String(params.offset));
  }
  if (params.search) {
    query.set("search", params.search);
  }
  if (params.timeframe) {
    query.set("timeframe", params.timeframe);
  }
  if (params.since) {
    query.set("since", params.since);
  }
  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  return get(`${CONVERSATIONS_PATH}${suffix}`, ConversationsResponseSchema);
}

export function getConversationDetails(conversationId: string) {
  const opaqueId = conversationId === "." || conversationId === ".."
    ? ` ${conversationId}`
    : conversationId;
  const encoded = encodeURIComponent(opaqueId);
  return get(`${CONVERSATIONS_PATH}/${encoded}`, ConversationDetailsSchema);
}
