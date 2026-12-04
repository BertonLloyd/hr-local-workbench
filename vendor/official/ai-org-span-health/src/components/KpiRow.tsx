import type { Diagnosis } from "../types";
import type { Rules } from "../lib/rules";
import { anomalySentence, headcountSentence, potentialSentence, salarySentence, spanSentence } from "../lib/sentences";

export function KpiRow({ diagnosis, rules }: { diagnosis: Diagnosis; rules: Rules }) {
  const cards = [
    {
      label: "组织总人数与汇报层级",
      text: headcountSentence(diagnosis.total, diagnosis.maxDepth, rules.maxDepth),
      testid: "kpi-headcount",
      tone: diagnosis.maxDepth > rules.maxDepth ? "seal" : "jade",
    },
    {
      label: "平均管理幅度与官兵比",
      text: diagnosis.total ? spanSentence(diagnosis.avgSpan, diagnosis.officerRatio, rules.officerRatioLimit) : "还没有人员",
      extra: salarySentence(diagnosis.salaryRatio),
      testid: "kpi-span",
      tone: diagnosis.officerRatio > rules.officerRatioLimit ? "seal" : "jade",
    },
    {
      label: "异常管理节点",
      text: anomalySentence(diagnosis.narrow.length, diagnosis.wide.length),
      testid: "kpi-anomaly",
      tone: "seal",
    },
    {
      label: "组织精简潜力",
      text: potentialSentence(diagnosis.microCount, rules.minSpan, diagnosis.flattenedDepth, diagnosis.maxDepth),
      testid: "kpi-potential",
      tone: "amber",
    },
  ] as const;

  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(22rem,1.45fr)_minmax(16.5rem,1.2fr)_minmax(0,1fr)]">
      {cards.map((card) => (
        <article
          key={card.testid}
          className={`rounded-xl border bg-paper p-3 shadow-sm xl:p-4 ${card.tone === "seal" ? "kpi-flash border-seal" : "border-ink/20"}`}
          data-testid={card.testid}
        >
          <div className={`kpi-bar mb-2 h-1.5 w-12 rounded-full ${card.tone === "seal" ? "bg-seal" : card.tone === "amber" ? "bg-amber" : "bg-jade"}`} />
          <p className="kpi-label text-xs text-ink/70">{card.label}</p>
          <p className={`kpi-value tabular mt-2 text-sm font-semibold leading-6 whitespace-normal xl:whitespace-nowrap ${card.tone === "seal" ? "text-seal" : "text-ink"}`}>
            {card.text}
          </p>
          {"extra" in card && card.extra ? <p className="kpi-extra mt-2 text-sm leading-5 text-ink/75">{card.extra}</p> : null}
        </article>
      ))}
    </section>
  );
}
