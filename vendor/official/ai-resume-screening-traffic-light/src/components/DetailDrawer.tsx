import { AS_OF, formatMoney, formatPoints, formatYears } from "../engine/dates";
import { buildShareText } from "../engine/questions";
import { DIMENSION_LABELS, LIGHT_LABEL, type JobProfile, type Resume, type ScoreResult, type ScoringRules } from "../engine/types";
import { LABELS } from "../content/copy";
import { copyText } from "../lib/download";
import { MatchRadar } from "./RadarChart";

const LIGHT_TEXT: Record<ScoreResult["light"], string> = {
  green: "text-signal-green",
  yellow: "text-signal-amber",
  red: "text-signal-red",
};

export function DetailDrawer({
  resume,
  result,
  job,
  rules,
  onClose,
  onCopied,
}: {
  resume: Resume;
  result: ScoreResult;
  job: JobProfile;
  rules: ScoringRules;
  onClose: () => void;
  onCopied: (ok: boolean) => void;
}) {
  const values = rules.valueQuestions.filter((item) => item.trim());
  const business = rules.businessQuestions.filter((item) => item.trim());
  const penaltySum = result.penalties.reduce((sum, item) => sum + item.points, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${resume.name}的深度评估`}
        className="h-full w-full max-w-xl overflow-y-auto bg-card shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-card px-4 py-3">
          <div>
            <p className="text-xs text-muted">{job.name}</p>
            <h2 className="text-xl font-semibold">{resume.name}</h2>
            <p className={`text-sm font-medium ${LIGHT_TEXT[result.light]}`}>{LIGHT_LABEL[result.light]}</p>
          </div>
          <div className="text-right">
            <p className={`text-4xl font-bold tabular-nums ${LIGHT_TEXT[result.light]}`}>{result.score}</p>
            <button type="button" className="mt-1 text-sm" onClick={onClose}>
              关闭
            </button>
          </div>
        </header>
        <div className="space-y-5 px-4 py-4 text-sm leading-6">
          <p className="text-muted">
            {resume.education} · {resume.school} · {resume.major} · {resume.city} · 期望月薪{" "}
            {resume.expectedSalary == null ? "未填" : `${formatMoney(resume.expectedSalary)} 元`} · 相关经历约{" "}
            {formatYears(result.facts.relevantYears)} 年
          </p>
          <section>
            <h3 className="mb-1 font-semibold">五维匹配</h3>
            <MatchRadar key={resume.id} dimensions={result.dimensions} light={result.light} />
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {DIMENSION_LABELS.map((item) => (
                <li key={item.key} className="rounded-xl bg-paper px-2 py-2 text-center">
                  <p className="text-xs text-muted whitespace-nowrap">{item.label}</p>
                  <p className="text-lg font-semibold tabular-nums">{result.dimensions[item.key]}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">
              五维加权 {formatPoints(result.weighted)}，规则扣分 {formatPoints(penaltySum)}，综合匹配分按四舍五入为 {result.score}。
            </p>
          </section>
          <section>
            <h3 className="font-semibold">一句话优势</h3>
            <p>{result.advantage}</p>
          </section>
          <section>
            <h3 className="font-semibold">履历时间</h3>
            <ol className="mt-2 space-y-2">
              {resume.stints.map((stint, index) => (
                <li key={`${stint.company}-${stint.start}-${index}`} className="rounded-xl border border-line px-3 py-2">
                  <p className="font-medium">
                    {stint.start} 至 {stint.end ?? AS_OF} · {stint.company}
                  </p>
                  <p>
                    {stint.title}
                    {stint.intern ? " · 实习" : ""}
                    {stint.campus ? " · 应届" : ""}
                    {stint.industry ? ` · ${stint.industry}` : ""}
                  </p>
                  {stint.highlights ? <p className="text-muted">{stint.highlights}</p> : null}
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h3 className="font-semibold">履历风险标红诊断</h3>
            <ul className="mt-2 space-y-2">
              {result.diagnoses.map((item) => (
                <li
                  key={item.title}
                  className={`rounded-xl px-3 py-2 ${item.level === "alert" ? "bg-signal-red/10 text-signal-red" : "bg-paper"}`}
                >
                  <p className="font-medium">{item.title}</p>
                  <p>{item.detail}</p>
                  <p>背景核实重点：{item.checkPoint}</p>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">专属 STAR 追问</h3>
              <button
                type="button"
                className="whitespace-nowrap rounded-lg bg-navy px-3 py-1.5 text-white"
                onClick={() => {
                  void copyText(buildShareText(resume, result, job, rules)).then(onCopied);
                }}
              >
                {LABELS.copyForInterviewer}
              </button>
            </div>
            <ol className="mt-2 space-y-3">
              {result.questions.map((item, index) => (
                <li key={item.question} className="rounded-xl border border-line px-3 py-2">
                  <p className="font-medium">
                    {index + 1}. {item.question}
                  </p>
                  <p className="mt-1 text-muted">考察要点与追问方向：{item.focus}</p>
                </li>
              ))}
            </ol>
          </section>
          {values.length > 0 || business.length > 0 ? (
            <section className="space-y-2">
              <h3 className="font-semibold">本公司追加题目</h3>
              {values.length > 0 ? (
                <div>
                  <p className="font-medium">价值观/文化匹配题</p>
                  <ul className="list-disc pl-5">
                    {values.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {business.length > 0 ? (
                <div>
                  <p className="font-medium">业务深挖题</p>
                  <ul className="list-disc pl-5">
                    {business.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}
          {result.penalties.length > 0 ? (
            <section>
              <h3 className="font-semibold">扣分明细</h3>
              <ul className="mt-1 text-muted">
                {result.penalties.map((item) => (
                  <li key={item.label}>
                    {item.label}，扣 {formatPoints(item.points)} 分
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
