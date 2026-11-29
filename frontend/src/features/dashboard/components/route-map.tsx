import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { RouteSignal } from "../api";
import { AccountQuotaCells } from "./account-list";
import { accountSubscriptionCredits, formatCreditValue, formatPurchasedCredits } from "../account-credit-display";
import type { AccountSummary, RequestLog } from "../schemas";
import { formatModelLabel } from "@/utils/formatters";
import { RoutingBrain } from "./routing-brain";
import "./route-map.css";

export const requestKey = (r: RequestLog) => JSON.stringify([r.requestId, r.requestedAt, r.accountId, r.model]);
type Destination = Pick<RequestLog, "model" | "reasoningEffort">;
const destinationKey = (r: Destination) => JSON.stringify([r.model, r.reasoningEffort]);
export type UsagePulse = { row: RequestLog; sequence: number };
type Lease = { accountId: string | null; creates: number; streams: number };
type Props = {
  rows: RequestLog[];
  signals: RouteSignal[];
  usage: UsagePulse[];
  leases: Lease[];
  accounts: AccountSummary[];
  blurAccounts?: boolean;
  label: (id: string | null) => string;
  selected?: RequestLog;
  creates: number;
  streams: number;
};

// Allocate colors before traffic sorting so activity and paging never reassign them.
function accountColors(ids: (string | null)[]) {
  const hues = [178, 12, 90, 145, 305, 240, 55, 335, 205, 275];
  const colors = new Map<string | null, string>();
  const used = new Set<number>();
  for (const id of ids) {
    if (id === null) {
      colors.set(id, "var(--muted-foreground)");
      continue;
    }
    let hash = 0;
    for (const char of id) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
    let index = hash % hues.length;
    while (used.has(index)) index = (index + 1) % hues.length;
    used.add(index);
    const cycle = Math.floor((colors.size - Number(colors.has(null))) / hues.length);
    const hue = (hues[index] + cycle * 137.508) % 360;
    colors.set(id, `oklch(var(--route-lightness) 0.16 ${hue})`);
    if (used.size === hues.length) used.clear();
  }
  return colors;
}

function Packets({ path, usage, color }: { path: string; usage: boolean; color: string | undefined }) {
  const group = useRef<SVGGElement>(null);
  useEffect(() => {
    const motions = group.current?.querySelectorAll("animateMotion");
    motions?.forEach((motion, i) => motion.beginElementAt(i * 0.12));
  }, [path]);
  return <g ref={group} aria-hidden="true" className="route-packets" style={{ color }}>
    {[0, 1, 2].map((i) => <circle key={i} cx="0" cy="0" r={i === 0 ? (usage ? 5 : 3.5) : 2.5} fill={usage && i === 0 ? "var(--card)" : "currentColor"} stroke="currentColor" opacity={1 - i * 0.2}>
      <animateMotion path={path} begin="indefinite" dur="1.45s" fill="remove" />
    </circle>)}
  </g>;
}

export function RouteMap({ rows, signals, usage, leases, accounts, label, blurAccounts, selected, creates, streams }: Props) {
  const { t } = useTranslation();
  const clip = useId();
  const [bursts, setBursts] = useState<RouteSignal[]>([]);
  const lastSequence = useRef(0);
  useEffect(() => {
    const fresh = signals.filter(signal => signal.sequence > lastSequence.current && Date.now() - signal.observedAtMs < 3500);
    // Keep a packet on screen until it reaches the model, even when another poll arrives mid-flight.
    if (signals.length) lastSequence.current = signals[signals.length - 1].sequence;
    else lastSequence.current = 0;
    if (fresh.length) setBursts(old => [...old.filter(s => Date.now() - s.observedAtMs < 3000), ...fresh].slice(-100));
  }, [signals]);
  useEffect(() => {
    if (!bursts.length) return;
    const timer = window.setTimeout(() => setBursts([]), 2050);
    return () => window.clearTimeout(timer);
  }, [bursts]);
  const allIds = [...new Set([...leases.map(r => r.accountId), ...signals.map(r => r.accountId), ...rows.map(r => r.accountId), ...accounts.map(a => a.accountId)])].sort((a, b) => (a ?? "").localeCompare(b ?? ""));
  const colors = accountColors(allIds);
  const destinations = new Map<string, Destination>();
  for (const route of [...signals, ...rows]) destinations.set(destinationKey(route), route);
  const allModels = [...destinations.keys()].sort();
  // Keep the central router visible in large pools and prioritize routes with current traffic.
  const hotIds = new Set([...leases, ...signals].map(r => r.accountId));
  const hotModels = new Set(signals.map(destinationKey));
  allIds.sort((a, b) => Number(hotIds.has(b)) - Number(hotIds.has(a)));
  allModels.sort((a, b) => Number(hotModels.has(b)) - Number(hotModels.has(a)));
  const [page, setPage] = useState(0);
  const accountsPerPage = 3;
  const modelsPerPage = 6;
  const pages = Math.max(1, Math.ceil(allIds.length / accountsPerPage), Math.ceil(allModels.length / modelsPerPage));
  const currentPage = Math.min(page, pages - 1);
  // Keep the shorter column in view when only the opposite column needs paging.
  const pageOf = <T,>(values: T[], size: number) => {
    const start = Math.min(currentPage, Math.max(0, Math.ceil(values.length / size) - 1)) * size;
    return values.slice(start, start + size);
  };
  const ids = pageOf(allIds, accountsPerPage);
  const models = pageOf(allModels, modelsPerPage);
  const height = Math.max(310, 82 + Math.max(ids.length * 111, models.length * 51));
  const mid = height / 2 + 8;
  const lane = (i: number, n: number, spacing = 51) => mid + (i - (n - 1) / 2) * spacing;
  const centerY = (i: number) => lane(i, ids.length, 26);
  const inPath = (i: number) => {
    const y = lane(i, ids.length, 111);
    return `M208 ${y} C315 ${y} 352 ${centerY(i)} 450 ${centerY(i)}`;
  };
  const modelPort = (i: number, j: number) => lane(j, models.length) + (i - (ids.length - 1) / 2) * 7;
  const outgoingCurve = (i: number, j: number) =>
    `C548 ${centerY(i)} 585 ${modelPort(i, j)} 692 ${modelPort(i, j)}`;
  const signalPath = (id: string | null, model: string) => {
    const i = ids.indexOf(id);
    return inPath(i) + " " + outgoingCurve(i, models.indexOf(model));
  };
  const connections = new Map<string, Set<string | null>>();
  for (const route of [...rows, ...signals, ...bursts, ...usage.map(p => p.row)]) {
    const key = destinationKey(route);
    if (!connections.has(key)) connections.set(key, new Set());
    connections.get(key)!.add(route.accountId);
  }
  const latest = signals.at(-1);
  return <><div className="route-map-scroll">
    <svg viewBox={`0 0 900 ${height}`} className="route-map" role="group" aria-label={t("activity.title")}>
      <text x="16" y="25" className="route-heading">{t("activity.accountLane")}</text>
      <text x="700" y="25" className="route-heading">{t("activity.modelLane")}</text>
      {ids.map((id, i) => {
        const y = lane(i, ids.length, 111);
        const account = accounts.find(item => item.accountId === id);
        const cardHeight = account ? 101 : 34;
        const matching = leases.filter(r => r.accountId === id);
        const live = matching.reduce((v, r) => v + r.creates + r.streams, 0);
        return <g key={JSON.stringify(id)} style={{ color: colors.get(id) }}>
          <path d={inPath(i)} className={live ? "route-wire leased" : "route-wire"} />
          {live > 0 && <path d={inPath(i)} className="route-current" />}
          <rect x="12" y={y-cardHeight/2} width="196" height={cardHeight} rx="7" className="route-node" />
          <circle cx="208" cy={y} r="3" fill="currentColor" />
          <foreignObject x="20" y={y-cardHeight/2} width="179" height={cardHeight}>
            <div className="route-account-card">
              <div className="route-label" title={blurAccounts ? undefined : label(id)}><span className={blurAccounts && id ? "privacy-blur" : undefined}>{label(id)}</span>{live > 0 && <b>×{live}</b>}</div>
              {account && <>
                <AccountQuotaCells account={account} compact />
                <dl className="route-balances">
                  <dt>{t("dashboard.accountList.headers.subscriptionCredits")}</dt><dd>{formatCreditValue(accountSubscriptionCredits(account))}</dd>
                  <dt>{t("dashboard.accountList.headers.purchasedCredits")}</dt><dd>{formatPurchasedCredits(account, t("common.states.unlimited"))}</dd>
                  <dt>{t("activity.bankedResets")}</dt><dd>{account.availableResetCredits ?? "—"}</dd>
                </dl>
              </>}
            </div>
          </foreignObject>
        </g>;
      })}
      {models.map((model, i) => {
        const y = lane(i, models.length);
        const destination = destinations.get(model)!;
        const effort = destination.reasoningEffort || t("activity.unspecified");
        const observed = latest && destinationKey(latest) === model;
        const frame = [...signals].reverse().find(s => destinationKey(s) === model);
        return <g key={model}>
          <rect x="692" y={y-21} width="196" height="42" rx="7" className="route-node" />
          {ids.map((id, source) => {
            if (!connections.get(model)?.has(id)) return null;
            const highlighted = (observed && latest.accountId === id) ||
              (selected && destinationKey(selected) === model && selected.accountId === id);
            return <g key={JSON.stringify(id)} style={{ color: colors.get(id) }}>
              <path d={`M450 ${centerY(source)} ${outgoingCurve(source, i)}`} className={highlighted ? "route-wire highlighted" : "route-wire"} />
              <circle cx="692" cy={modelPort(source, i)} r="2.8" fill="currentColor" />
            </g>;
          })}
          <foreignObject x="703" y={y-21} width="178" height="42">
            <div className="route-model" title={formatModelLabel(destination.model, effort)}>
              <span>{destination.model}</span>
              <div className="route-model-detail"><b aria-label={`${t("activity.effort")} · ${effort}`}>{effort}</b>{frame && <small>{t(`activity.frame.${frame.kind}`)}</small>}</div>
            </div>
          </foreignObject>
        </g>;
      })}
      <foreignObject x="299" y={mid-106} width="302" height="212" pointerEvents="none">
        <RoutingBrain creates={creates} streams={streams} working={bursts.length > 0 || usage.length > 0} />
      </foreignObject>
      <defs><clipPath id={clip}><rect x="203" y="30" width="495" height={height-30} /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
      {bursts.filter(s => ids.includes(s.accountId) && models.includes(destinationKey(s))).map(s => <Packets key={"s"+s.sequence} color={colors.get(s.accountId)} path={signalPath(s.accountId, destinationKey(s))} usage={false} />)}
      {usage.filter(p => ids.includes(p.row.accountId) && models.includes(destinationKey(p.row))).map(p =>
        <Packets key={"u"+p.sequence} color={colors.get(p.row.accountId)} path={signalPath(p.row.accountId, destinationKey(p.row))} usage />)}
      </g>
    </svg>
  </div>
  {pages > 1 && <div className="flex items-center justify-end gap-3 px-4 py-1 text-xs">
    <button className="rounded border px-2 disabled:opacity-40" aria-label={t("activity.previous")} disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>←</button>
    <span>{currentPage + 1} / {pages}</span>
    <button className="rounded border px-2 disabled:opacity-40" aria-label={t("activity.next")} disabled={currentPage + 1 === pages} onClick={() => setPage(currentPage + 1)}>→</button>
  </div>}</>;
}
