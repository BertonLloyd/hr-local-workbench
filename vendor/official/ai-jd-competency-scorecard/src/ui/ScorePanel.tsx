import { useMemo } from "react";
import { THRESHOLD_SENTENCE } from "../content/copy";
import { conclusionDetail, conclude, exampleScores, weightedTotal } from "../domain/score";
import type { Competency, Position } from "../domain/types";
import { weightSum } from "../domain/weights";
import { ScoreRadar } from "./charts";
import { TextField } from "./primitives";

const SCORE_LABEL: Record<number, string> = {
  1: "明显不达标/红线行为",
  3: "合格胜任标准行为",
  5: "标杆卓越行为",
};

export function ScorePanel({
  position,
  scores,
  pass,
  watch,
  onChange,
  onScore,
  onFill,
}: {
  position: Position;
  scores: (number | null)[];
  pass: number;
  watch: number;
  onChange: (mutator: (position: Position) => Position) => void;
  onScore: (index: number, score: number) => void;
  onFill: (scores: number[]) => void;
}) {
  const weightTotal = weightSum(position.competencies.map((item) => item.weight));
  const complete = scores.length === position.competencies.length && scores.every((score) => score != null);
  const total = complete ? weightedTotal(position.competencies.map((item, index) => ({ weight: item.weight, score: scores[index] ?? 0 }))) : null;
  const verdict = total == null ? null : conclude(total, { pass, watch });
  const examples = useMemo(
    () => exampleScores(position.competencies.map((item) => item.weight), { pass, watch }),
    [position.competencies, pass, watch],
  );
  const tone = verdict === "匹配" ? "text-emerald" : verdict === "待观察" ? "text-amber" : "text-alert";

  function patch(index: number, partial: Partial<Competency>) {
    onChange((item) => ({
      ...item,
      competencies: item.competencies.map((row, rowIndex) => (rowIndex === index ? { ...row, ...partial } : row)),
    }));
  }

  return (
    <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <p className="text-sm text-emerald">模块二</p>
      <h2 className="text-xl font-semibold">职级行为锚定胜任力评分卡</h2>
      <p className="mt-2 text-sm leading-6 text-navy/80">
        按冰山模型，水面以上是 3 项专业硬技能，水面以下是 3 项通用素质。6 项权重合计应为 100%。1 分、3 分、5 分是行为锚点，2 分和 4 分可以点选，描述看相邻锚点。
      </p>
      <p className={`mt-2 text-sm ${weightTotal === 100 ? "text-emerald" : "text-amber"}`}>胜任力权重合计 {weightTotal}%</p>

      <div className="mt-4 rounded-xl border border-line bg-paper p-3">
        <ScoreRadar competencies={position.competencies} scores={scores} />
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg bg-white p-3">
            <p className="text-sm text-navy/70">加权总分</p>
            <p className="text-3xl font-semibold">{total == null ? "—" : total.toFixed(2)}</p>
            <p className="text-sm">{complete ? "6 项都已打分" : `已打分 ${scores.filter((score) => score != null).length} / ${position.competencies.length}`}</p>
          </div>
          <div className="rounded-lg bg-white p-3">
            <p className="text-sm text-navy/70">录用 / 晋升建议</p>
            <p className={`text-3xl font-semibold ${verdict ? tone : ""}`}>{verdict ?? "待打分"}</p>
            <p className="text-sm">{verdict ? conclusionDetail(verdict) : "请为 6 个维度各选 1–5 分"}</p>
          </div>
        </div>
        <p className="mt-3 text-sm leading-6 text-navy/80">{THRESHOLD_SENTENCE}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {examples.map((example) => (
            <button
              key={example.conclusion}
              type="button"
              className="rounded-lg border border-line bg-white px-3 py-2 text-sm hover:border-emerald"
              onClick={() => onFill(example.scores)}
            >
              示例：{example.conclusion} {example.total.toFixed(2)} 分
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {position.competencies.map((item, index) => (
          <article key={item.id} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-xs ${item.kind === "专业硬技能" ? "bg-navy text-paper" : "bg-emerald text-white"}`}>
                {item.kind}
              </span>
              <span className="text-sm text-navy/70">第 {index + 1} 项</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_110px_110px]">
              <TextField label="胜任力名称" value={item.name} onChange={(name) => patch(index, { name })} />
              <label className="block text-sm">
                <span className="mb-1 block font-medium">权重 %</span>
                <input
                  className="w-full rounded-lg border border-line px-3 py-2"
                  inputMode="decimal"
                  value={String(item.weight)}
                  onChange={(event) => patch(index, { weight: Number(event.target.value) || 0 })}
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">目标分</span>
                <input
                  className="w-full rounded-lg border border-line px-3 py-2"
                  inputMode="decimal"
                  value={String(item.target)}
                  onChange={(event) => {
                    const target = Number(event.target.value);
                    patch(index, { target: Number.isFinite(target) ? Math.min(5, Math.max(1, target)) : item.target });
                  }}
                />
              </label>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-3">
              {([1, 3, 5] as const).map((score) => (
                <TextField
                  key={score}
                  label={`${score} 分（${SCORE_LABEL[score]}）`}
                  value={score === 1 ? item.s1 : score === 3 ? item.s3 : item.s5}
                  multiline
                  onChange={(text) => patch(index, score === 1 ? { s1: text } : score === 3 ? { s3: text } : { s5: text })}
                />
              ))}
            </div>
            <p className="mt-2 text-sm text-navy/70">2 分、4 分可点选。2 分低于合格、未到红线；4 分高于合格、未到标杆。描述以 1 / 3 / 5 分为锚。</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  className={`h-10 w-10 rounded-full border text-sm font-semibold ${
                    scores[index] === score ? "border-emerald bg-emerald text-white" : "border-line bg-white text-navy"
                  }`}
                  onClick={() => onScore(index, score)}
                >
                  {score}
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-3">
              <TextField label="行为面试追问" value={item.question} multiline onChange={(question) => patch(index, { question })} />
              <TextField label="追问要点" value={item.probes} multiline onChange={(probes) => patch(index, { probes })} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
