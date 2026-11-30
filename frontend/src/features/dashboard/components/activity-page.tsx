import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { listAccounts } from "@/features/accounts/api";
import { usePermission } from "@/features/auth/hooks/use-auth";

import { getActivitySignals, getRequestLogs, getRoutingActivity } from "@/features/dashboard/api";
import { usePrivacyStore } from "@/hooks/use-privacy";
import type { AccountSummary, RequestLog } from "../schemas";
import { requestKey, RouteMap, type UsagePulse } from "./route-map";
import { RoutePrice, dollars } from "./route-price";

const emptyRows: RequestLog[] = [];

export default function ActivityPage() {
  const { t, i18n } = useTranslation();
  const privateMode = usePrivacyStore((state) => state.blurred);
  const canReadAccounts = usePermission("accounts:read");
  const accounts = useQuery({
    queryKey: ["accounts", "list"],
    queryFn: listAccounts,
    enabled: canReadAccounts,
    refetchInterval: 30_000,
    staleTime: 30_000,
  });
  const history = useQuery({
    queryKey: ["dashboard", "activity", "recent"],
    queryFn: () => getRequestLogs({ limit: 20, activityDisplay: true }),
    refetchInterval: 2000,
  });
  const rows = history.data?.requests ?? emptyRows;
  const [selection, setSelection] = useState("");
  const [comparisonRow, setComparisonRow] = useState<RequestLog | null>(null);
  const selected = comparisonRow ?? rows.find(row => requestKey(row) === selection) ?? rows[0];
  function accountLabel(id: string | null) {
    if (!id) return t("activity.unspecified");
    const account = canReadAccounts ? accounts.data?.accounts.find((item) => item.accountId === id) : null;
    return account?.displayName || account?.email || id;
  }
  function clientLabel(row: RequestLog) {
    const group = row.useragentGroup?.trim();
    switch (group?.toLowerCase()) {
      case "codex-cli":
      case "codex_cli_rs":
      case "codex-tui": return "Codex CLI";
      case "codex_vscode": return t("activity.vscode");
      default: return group || t("activity.unknownClient");
    }
  }
  return (
    <section className="mx-auto w-full min-w-0 max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("activity.title")}</h1>
      <LiveRouter rows={rows} selected={selected} accounts={canReadAccounts ? accounts.data?.accounts ?? [] : []}
        accountLabel={accountLabel} privateMode={privateMode} />
      {selected && <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <div><h2 className="font-semibold">{t("activity.inspect")}</h2>
            <p className="mt-1 break-all font-mono text-sm"><span className={privateMode && selected.accountId ? "privacy-blur" : undefined}>{accountLabel(selected.accountId)}</span> → {selected.model}</p>
            <p className="mt-1 text-sm">{clientLabel(selected)} · {t(`activity.kind.${selected.requestKind}`)}</p>
            {selected.connectionOwner && <p className="mt-1 text-xs">{t("activity.connectionOwner")} · <span className={privateMode ? "privacy-blur" : undefined}>{selected.connectionOwner}</span></p>}
            <p className="mt-1 text-xs text-muted-foreground">{[selected.transport, selected.upstreamTransport, selected.upstreamProxyRouteMode, selected.upstreamProxyFallbackUsed && t("activity.fallback"), selected.status].filter(Boolean).join(" · ")}</p>
          </div>
          <select aria-label={t("activity.inspect")} className="max-w-full rounded border bg-background p-2 text-xs" value={selection && rows.some(r => requestKey(r) === selection) ? selection : ""} onChange={e => setSelection(e.target.value)}>
            <option value="">{t("activity.follow")}</option>
            {rows.map(row => <option key={requestKey(row)} value={requestKey(row)}>{new Date(row.requestedAt).toLocaleTimeString(i18n.language)} · {row.model} · {row.status}</option>)}
          </select>
        </div><RoutePrice row={selected} open={comparisonRow !== null} onOpenChange={open => setComparisonRow(open ? selected : null)} />
      </div>}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">{t("activity.recent")}</h2>
        {(history.isError || history.isPaused) && <p role="status">{t("activity.historyError")}</p>}
        {history.isLoading && <p>{t("activity.connecting")}</p>}
        {history.data && (history.data.requests.length === 0 ? <p>{t("activity.noRecords")}</p> : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground"><tr>
                {["time", "account", "client", "model", "effort", "tokens", "usedTokens", "recordedPrice", "status"].map((key) => <th key={key} className="whitespace-nowrap px-4 py-3">{t(`activity.${key}`)}</th>)}
              </tr></thead>
              <tbody>{history.data.requests.map(row => (
                <tr key={requestKey(row)} className="border-t">
                  <td className="whitespace-nowrap px-4 py-3">{new Date(row.requestedAt).toLocaleString(i18n.language)}</td>
                  <td className="max-w-56 break-all px-4"><span className={privateMode && row.accountId ? "privacy-blur" : undefined}>{accountLabel(row.accountId)}</span></td>
                  <td className="max-w-56 break-words px-4">{clientLabel(row)}</td>
                  <td className="px-4 font-medium">{row.model}</td>
                  <td className="px-4">{row.reasoningEffort ?? "—"}</td>
                  <td className="px-4 tabular-nums">{row.reasoningTokens?.toLocaleString(i18n.language) ?? "—"}</td>
                  <td className="px-4 tabular-nums">{row.tokens?.toLocaleString(i18n.language) ?? "—"}</td>
                  <td className="px-4 font-mono">{dollars(row.costUsd)}</td>
                  <td className="px-4">{row.status}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  );
}


function LiveRouter({ rows, selected, accounts, accountLabel, privateMode }: {
  rows: RequestLog[];
  selected?: RequestLog;
  accounts: AccountSummary[];
  accountLabel: (id: string | null) => string;
  privateMode: boolean;
}) {
  const { t, i18n } = useTranslation();
  const live = useQuery({
    queryKey: ["dashboard", "activity", "leases"],
    queryFn: getRoutingActivity,
    refetchInterval: 2000,
    retry: false,
  });
  const feed = useQuery({
    queryKey: ["dashboard", "activity", "signals"],
    queryFn: getActivitySignals,
    refetchInterval: 900,
    retry: false,
  });
  const previous = useRef<Map<string, number> | null>(null);
  const serial = useRef(0);
  const [usage, setUsage] = useState<UsagePulse[]>([]);
  useEffect(() => {
    if (rows === emptyRows) return;
    const next = new Map(rows.map(row => [requestKey(row), row.tokens ?? 0]));
    const before = previous.current;
    previous.current = next;
    if (!before) return;
    const arrivals = rows.filter(row => (row.tokens ?? 0) > (before.get(requestKey(row)) ?? 0));
    const pulses = arrivals.map(row => ({ row, sequence: ++serial.current }));
    if (pulses.length) setUsage(current => [...current, ...pulses].slice(-60));
  }, [rows]);
  useEffect(() => {
    if (!usage.length) return;
    const timer = window.setTimeout(() => setUsage([]), 2100);
    return () => window.clearTimeout(timer);
  }, [usage]);
  const signals = feed.isSuccess && !feed.isPaused ? feed.data : [];
  const lastFrame = signals.at(-1);
  const receiving = lastFrame != null && feed.dataUpdatedAt - lastFrame.observedAtMs < 2200;
  const [lastSeen, setLastSeen] = useState<typeof lastFrame>(undefined);
  useEffect(() => {
    if (lastFrame) setLastSeen(lastFrame);
  }, [lastFrame]);
  const lastAction = lastFrame ?? lastSeen;
  const priced = rows.filter(row => row.costUsd != null);
  const latestRecord = rows[0];
  const lastTime = Math.max(lastAction?.observedAtMs ?? 0, latestRecord ? Date.parse(latestRecord.requestedAt) : 0);
  const available = live.isSuccess && !live.isPaused;
  const leases = available ? live.data : [];
  const creates = leases.reduce((sum, row) => sum + row.creates, 0);
  const streams = leases.reduce((sum, row) => sum + row.streams, 0);
  const status = live.isPaused || live.isError ? "unavailable" : !available ? "connecting" : receiving ? "receiving" : leases.length ? "active" : "idle";
  return (
    <div className="overflow-hidden rounded-2xl border bg-card text-card-foreground">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <h2 className="font-semibold">{t("activity.router")}</h2>
          <span role="status" className="rounded-full border bg-muted px-3 py-1 text-xs"><span>{t(`activity.${status}`)}</span> · {available ? creates : "—"} {t("activity.creates")} / {available ? streams : "—"} {t("activity.streams")}</span>
        </div>
        <RouteMap rows={rows} usage={usage} signals={signals} leases={leases} selected={selected}
          creates={creates} streams={streams} accounts={accounts} label={accountLabel} blurAccounts={privateMode} />
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 py-2 text-xs text-muted-foreground">
          <span><span aria-hidden="true">┄</span> {t("activity.openLease")}</span>
          <span><span aria-hidden="true">●</span> {t("activity.liveFrames")}</span>
          <span><span aria-hidden="true">◉</span> {t("activity.usageSignals")}</span>
        </div>
        <div className="grid grid-cols-2 gap-px border-t bg-border lg:grid-cols-4">
          {[
            [t("activity.lastAction"), lastTime ? new Date(lastTime).toLocaleTimeString(i18n.language) : "—",
              lastAction && lastAction.observedAtMs === lastTime ? t(`activity.frame.${lastAction.kind}`) : latestRecord?.status],
            [t("activity.totalCost"), dollars(priced.length ? priced.reduce((sum, r) => sum + (r.costUsd ?? 0), 0) : null), t("activity.coverage", { count: priced.length, total: rows.length })],
            [t("activity.usedTokens"), rows.some(r => r.tokens != null) ? rows.reduce((sum, r) => sum + (r.tokens ?? 0), 0).toLocaleString(i18n.language) : "—", t("activity.recent")],
            [t("activity.duration"), selected?.latencyMs != null ? (selected.latencyMs / 1000).toFixed(2) + " s" : "—", selected?.model],
          ].map(([name, value, note]) => <div key={name} className="min-w-0 bg-card p-4"><div className="text-xs text-muted-foreground">{name}</div><div className="mt-1 truncate font-mono text-lg">{value}</div><div className="truncate text-xs text-muted-foreground">{note}</div></div>)}
        </div>
        {(feed.isError || feed.isPaused) && <p role="status" className="border-t px-4 py-2 text-xs">{t("activity.signalError")}</p>}
      </div>
  );
}
