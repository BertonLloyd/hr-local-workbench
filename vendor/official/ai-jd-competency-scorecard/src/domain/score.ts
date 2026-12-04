import type { Conclusion, Thresholds } from "./types";

export const DEFAULT_THRESHOLDS: Thresholds = { pass: 3.8, watch: 3.2 };

export function weightedTotal(items: { weight: number; score: number }[]): number {
  const denom = items.reduce((sum, item) => sum + item.weight, 0);
  if (denom <= 0) return 0;
  const raw = items.reduce((sum, item) => sum + item.score * item.weight, 0) / denom;
  return Math.round(raw * 100) / 100;
}

export function conclude(score: number, thresholds: Thresholds = DEFAULT_THRESHOLDS): Conclusion {
  if (score >= thresholds.pass) return "匹配";
  if (score >= thresholds.watch) return "待观察";
  return "差距过大";
}

export function conclusionDetail(conclusion: Conclusion): string {
  if (conclusion === "匹配") return "建议通过";
  if (conclusion === "待观察") return "待复议";
  return "不匹配";
}

export type ScoreExample = { scores: number[]; total: number; conclusion: Conclusion };

const exampleCache = new Map<string, ScoreExample[]>();

export function exampleScores(weights: number[], thresholds: Thresholds = DEFAULT_THRESHOLDS): ScoreExample[] {
  const count = weights.length;
  if (count === 0) return [];
  const cacheKey = `${weights.join(",")}|${thresholds.pass}|${thresholds.watch}`;
  const cached = exampleCache.get(cacheKey);
  if (cached) return cached;
  const best = new Map<Conclusion, { scores: number[]; total: number; variance: number }>();
  const targetOf = (band: Conclusion) => {
    if (band === "匹配") return Math.max(thresholds.pass, 4);
    if (band === "待观察") return (thresholds.pass + thresholds.watch) / 2;
    return Math.max(1, Math.min(3, thresholds.watch - 0.2));
  };
  const consider = (scores: number[]) => {
    const total = weightedTotal(scores.map((score, index) => ({ score, weight: weights[index] ?? 0 })));
    const band = conclude(total, thresholds);
    const variance = scores.reduce((sum, score) => sum + (score - total) ** 2, 0);
    const current = best.get(band);
    const distance = Math.abs(total - targetOf(band));
    if (!current) {
      best.set(band, { scores: [...scores], total, variance });
      return;
    }
    const currentDistance = Math.abs(current.total - targetOf(band));
    const better =
      distance < currentDistance - 0.001 ||
      (Math.abs(distance - currentDistance) <= 0.001 && variance < current.variance - 0.001);
    if (better) best.set(band, { scores: [...scores], total, variance });
  };
  const scores = Array.from({ length: count }, () => 1);
  const bump = () => {
    for (let index = count - 1; index >= 0; index -= 1) {
      if (scores[index] < 5) {
        scores[index] += 1;
        return true;
      }
      scores[index] = 1;
    }
    return false;
  };
  consider(scores);
  while (bump()) consider(scores);
  const result = (["匹配", "待观察", "差距过大"] as Conclusion[])
    .map((band) => {
      const found = best.get(band);
      return found ? { scores: found.scores, total: found.total, conclusion: band } : null;
    })
    .filter((item): item is ScoreExample => item !== null);
  exampleCache.set(cacheKey, result);
  return result;
}
