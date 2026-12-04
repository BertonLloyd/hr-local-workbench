import { KPI_ANOMALY, KPI_HEADCOUNT, KPI_PAYABLE, KPI_SAVE, PAY_CASH, PAY_COMP } from "../content/copy.ts";
import { formatYuan } from "../lib/money.ts";
import type { PayMode, Summary } from "../lib/types.ts";

export function KpiCards({
  summary,
  payMode,
  periodLabel,
  sourceLabel,
  onPayMode,
}: {
  summary: Summary;
  payMode: PayMode;
  periodLabel: string;
  sourceLabel: string;
  onPayMode: (mode: PayMode) => void;
}) {
  const cash200 = payMode === "comp" ? 0 : summary.pay200;
  return (
    <section aria-label="本月核对指标" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article className="rounded-2xl bg-white p-4 shadow-[0_10px_30px_rgba(30,58,95,0.06)] ring-1 ring-navy/5">
        <p className="text-sm text-navy/70">{KPI_HEADCOUNT}</p>
        <p className="mt-2 text-4xl font-semibold tabular-nums text-navy">{summary.headcount}</p>
        <p className="mt-2 text-sm text-navy/70">{periodLabel} · {sourceLabel}</p>
      </article>
      <article className="rounded-2xl border-t-4 border-cinnabar bg-white p-4 shadow-[0_10px_30px_rgba(30,58,95,0.06)] ring-1 ring-navy/5">
        <p className="text-sm text-navy/70">{KPI_ANOMALY}</p>
        <p className={`mt-2 text-4xl font-semibold tabular-nums text-cinnabar ${summary.anomalyCount > 0 ? "warn-blink" : ""}`}>{summary.anomalyCount}</p>
        <p className={`mt-2 text-sm font-semibold leading-6 text-cinnabar ${summary.anomalyCount > 0 ? "warn-blink" : ""}`}>{summary.headline}</p>
      </article>
      <article className="rounded-2xl bg-white p-4 shadow-[0_10px_30px_rgba(30,58,95,0.06)] ring-1 ring-navy/5">
        <p className="text-sm text-navy/70">{KPI_PAYABLE}</p>
        <p className="mt-2 text-3xl font-semibold tabular-nums text-navy">{formatYuan(summary.payable)} <span className="text-base font-medium">元</span></p>
        <p className="mt-2 text-sm leading-6 text-navy/80">
          300% {formatYuan(summary.pay300)} · 200% {formatYuan(cash200)} · 150% {formatYuan(summary.pay150)}
        </p>
        <p className="mt-1 text-xs text-navy/60">
          {payMode === "comp"
            ? `当前为休息日优先调休，休息日加班费 ${formatYuan(summary.pay200)} 元未计入现金。`
            : "当前为全发加班费，三项都计入现金。"}
        </p>
      </article>
      <article className="rounded-2xl border-t-4 border-jade bg-white p-4 shadow-[0_10px_30px_rgba(30,58,95,0.06)] ring-1 ring-navy/5">
        <p className="text-sm text-navy/70">{KPI_SAVE}</p>
        <p className="mt-2 text-3xl font-semibold tabular-nums text-jade">{formatYuan(summary.savings)} <span className="text-base font-medium">元</span></p>
        <div className="mt-3 flex flex-wrap gap-1 rounded-full bg-paper p-1" role="group" aria-label="发放方式">
          <button type="button" aria-pressed={payMode === "cash"} className={`rounded-full px-3 py-1.5 text-xs sm:text-sm ${payMode === "cash" ? "bg-navy text-white" : "text-navy"}`} onClick={() => onPayMode("cash")}>{PAY_CASH}</button>
          <button type="button" aria-pressed={payMode === "comp"} className={`rounded-full px-3 py-1.5 text-xs sm:text-sm ${payMode === "comp" ? "bg-jade text-white" : "text-navy"}`} onClick={() => onPayMode("comp")}>{PAY_COMP}</button>
        </div>
        <p className="mt-2 text-xs leading-5 text-navy/70">
          {payMode === "comp"
            ? "已按休息日优先调休少付这笔现金。法定三薪仍按 300% 全额计发。"
            : "这是改成休息日优先调休后能少付的现金。法定三薪不能用调休抵掉。"}
        </p>
      </article>
    </section>
  );
}
