import type { Affinity, TagId } from "./types";

export function weightSum(weights: number[]): number {
  const sum = weights.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0);
  return Math.round(sum * 100) / 100;
}

export function normalizeTo100(raw: number[]): number[] {
  if (raw.length === 0) return [];
  const safe = raw.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const sum = safe.reduce((total, value) => total + value, 0);
  if (sum <= 0) {
    const base = Math.floor(100 / safe.length);
    const out = safe.map(() => base);
    let left = 100 - base * safe.length;
    for (let index = 0; index < out.length && left > 0; index += 1, left -= 1) out[index] += 1;
    return out;
  }
  const exact = safe.map((value) => (value / sum) * 100);
  const out = exact.map((value) => Math.floor(value));
  let left = 100 - out.reduce((total, value) => total + value, 0);
  const order = exact
    .map((value, index) => ({ index, frac: value - Math.floor(value) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (let cursor = 0; cursor < order.length && left > 0; cursor += 1, left -= 1) {
    out[order[cursor].index] += 1;
  }
  for (let index = 0; index < out.length; index += 1) {
    if (safe[index] > 0 && out[index] === 0) {
      const donor = out.findIndex((value, donorIndex) => value > 1 && donorIndex !== index);
      if (donor >= 0) {
        out[donor] -= 1;
        out[index] = 1;
      }
    }
  }
  const repaired = out.reduce((total, value) => total + value, 0);
  if (repaired !== 100) out[0] += 100 - repaired;
  return out;
}

export function tagFactor(affinity: Affinity | undefined, tags: TagId[]): number {
  return tags.reduce((factor, tag) => factor + (affinity?.[tag] ?? 0), 1);
}

export function applyTagWeights<T extends { baseWeight: number; affinity: Affinity; weight: number }>(
  items: T[],
  tags: TagId[],
): T[] {
  const weights = normalizeTo100(items.map((item) => item.baseWeight * tagFactor(item.affinity, tags)));
  return items.map((item, index) => ({ ...item, weight: weights[index] ?? 0 }));
}

export function rebalanceDisplayed<T extends { weight: number; baseWeight: number; affinity: Affinity }>(
  items: T[],
  tags: TagId[],
): T[] {
  const weights = normalizeTo100(items.map((item) => item.weight));
  return items.map((item, index) => {
    const weight = weights[index] ?? 0;
    const factor = tagFactor(item.affinity, tags);
    return { ...item, weight, baseWeight: factor > 0 ? weight / factor : weight };
  });
}
