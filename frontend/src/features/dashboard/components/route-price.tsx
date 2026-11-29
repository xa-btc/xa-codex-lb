import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getActivityQuotes } from "../api";
import type { RequestLog } from "../schemas";

export const dollars = (n: number | null | undefined) => n == null ? "—" : new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 6,
}).format(n);

const comparisonModelKey = "codex-lb-activity-compare-model";

export function RoutePrice({ row, open, onOpenChange }: { row: RequestLog; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState(() => {
    try {
      return window.localStorage.getItem(comparisonModelKey) ?? "";
    } catch {
      return "";
    }
  });
  function chooseModel(model: string) {
    setChoice(model);
    try {
      window.localStorage.setItem(comparisonModelKey, model);
    } catch {
      // The selection still applies while this view is open.
    }
  }
  const quote = useQuery({
    queryKey: ["dashboard", "activity", "quotes", row.requestedAt, row.serviceTier, row.inputTokens, row.cachedInputTokens, row.outputTokens],
    queryFn: () => getActivityQuotes(row),
    enabled: row.inputTokens != null && row.outputTokens != null,
    placeholderData: keepPreviousData,
    staleTime: 300_000,
  });
  const models = Object.keys(quote.data ?? {}).filter(model => model !== row.model).sort();
  const model = choice || (models.find(m => m.startsWith("gpt-") && m.includes("mini")) ?? models[0]);
  return <div className="grid gap-4 border-t bg-muted/20 p-4 sm:grid-cols-[1fr_1fr]">
    <div>
      <h3 className="mb-1 text-xs font-medium text-muted-foreground">{t("activity.recordedPrice")}</h3>
      <div className="text-base font-medium">{row.model} <span className="ml-2 font-mono text-primary">{dollars(row.costUsd)}</span></div>
      <p className="mt-1 text-xs text-muted-foreground">{t("activity.mix", { input: row.inputTokens?.toLocaleString() ?? "—", cached: row.cachedInputTokens?.toLocaleString() ?? "—", output: row.outputTokens?.toLocaleString() ?? "—" })}</p>
    </div>
    <div>
      <label className="mb-1 block text-xs text-muted-foreground" htmlFor="route-price-model">{t("activity.compare")}</label>
      <div className="flex flex-wrap items-baseline gap-2">
        <Select open={open} onOpenChange={onOpenChange} disabled={!model} value={model ?? ""} onValueChange={chooseModel}>
          <SelectTrigger id="route-price-model" size="sm"><SelectValue placeholder={quote.isLoading ? t("activity.connecting") : "—"} /></SelectTrigger>
          <SelectContent position="popper">
            {choice && !models.includes(choice) && <SelectItem value={choice}>{choice}</SelectItem>}
            {models.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <output className="font-mono text-primary">{dollars(model && !quote.isPlaceholderData ? quote.data?.[model] : null)}</output>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{t(quote.isError ? "activity.priceError" : "activity.priceBasis")}</p>
    </div>
  </div>;
}
