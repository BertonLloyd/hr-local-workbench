import { ADJACENT_PAIRS, buildComparison } from "../domain/compare";
import type { LevelId, Position } from "../domain/types";
import { CompareRadar } from "./charts";

export function ComparePanel({
  lower,
  upper,
  lowerId,
  upperId,
  available,
  levelName,
  onPair,
}: {
  lower?: Position;
  upper?: Position;
  lowerId: LevelId;
  upperId: LevelId;
  available: LevelId[];
  levelName: (levelId: LevelId) => string;
  onPair: (lower: LevelId, upper: LevelId) => void;
}) {
  const pairs = ADJACENT_PAIRS.filter(([low, high]) => available.includes(low) && available.includes(high));
  const ready = lower && upper && lower.trackId === upper.trackId;
  const comparison = ready ? buildComparison(lower, upper) : null;

  return (
    <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <p className="text-sm text-emerald">模块三</p>
      <h2 className="text-xl font-semibold">相邻职级阶梯对比</h2>
      <p className="mt-2 text-sm leading-6 text-navy/80">同一序列里只对照相邻两档，看清升一档时的四条分水岭。</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {pairs.map(([low, high]) => {
          const active = low === lowerId && high === upperId;
          return (
            <button
              key={`${low}-${high}`}
              type="button"
              className={`rounded-full px-3 py-2 text-sm ${active ? "bg-emerald text-white" : "border border-line bg-paper text-navy"}`}
              onClick={() => onPair(low, high)}
            >
              {levelName(low)} → {levelName(high)}
            </button>
          );
        })}
      </div>
      {!comparison || !lower || !upper ? (
        <p className="mt-4 rounded-xl bg-amber/10 px-3 py-3 text-sm text-amber">请选择同一序列中相邻的两个职级。</p>
      ) : (
        <>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-navy/20 bg-paper p-3">
              <p className="text-sm text-navy/70">较低职级</p>
              <p className="text-lg font-semibold">{lower.title}</p>
              <p className="text-sm">{lower.levelLadder} · {lower.levelCode}</p>
            </div>
            <div className="rounded-xl border border-emerald/40 bg-emerald/5 p-3">
              <p className="text-sm text-emerald">较高职级</p>
              <p className="text-lg font-semibold">{upper.title}</p>
              <p className="text-sm">{upper.levelLadder} · {upper.levelCode}</p>
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="bg-navy text-paper">
                  <th className="px-3 py-2 text-left font-medium">分水岭</th>
                  <th className="px-3 py-2 text-left font-medium">{lower.title}</th>
                  <th className="px-3 py-2 text-left font-medium">{upper.title}</th>
                  <th className="px-3 py-2 text-left font-medium">跃迁要点</th>
                </tr>
              </thead>
              <tbody>
                {comparison.watersheds.map((item) => (
                  <tr key={item.title} className="border-b border-line align-top">
                    <th className="bg-emerald/10 px-3 py-3 text-left font-semibold text-emerald">{item.title}</th>
                    <td className="px-3 py-3 whitespace-pre-wrap">{item.lower}</td>
                    <td className="px-3 py-3 whitespace-pre-wrap">{item.upper}</td>
                    <td className="bg-amber/10 px-3 py-3 whitespace-pre-wrap text-navy">{item.highlight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[360px_1fr]">
            <CompareRadar dimensions={comparison.dimensions} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="py-2">较低职级胜任力</th>
                    <th className="py-2">目标</th>
                    <th className="py-2">较高职级胜任力</th>
                    <th className="py-2">目标</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.dimensions.map((item, index) => (
                    <tr key={`${item.lowerName}-${index}`} className="border-b border-line">
                      <td className="py-2 pr-2">{item.lowerName}</td>
                      <td className="py-2 text-navy">{item.lowerTarget.toFixed(1)}</td>
                      <td className="py-2 pr-2">{item.upperName}</td>
                      <td className={`py-2 ${item.upperTarget > item.lowerTarget ? "font-semibold text-emerald" : ""}`}>
                        {item.upperTarget.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-sm">
                胜任力达标加权目标从 {comparison.lowerTarget.toFixed(2)} 分到 {comparison.upperTarget.toFixed(2)} 分，抬升 {comparison.lift.toFixed(2)} 分。
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
