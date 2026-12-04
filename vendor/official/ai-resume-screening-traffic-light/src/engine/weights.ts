import type { Weights } from "./types";
import { clamp } from "./dates";

export const WEIGHT_KEYS = ["skill", "industry", "stability", "salary", "potential"] as const;

export type WeightKey = (typeof WEIGHT_KEYS)[number];

export function sumWeights(weights: Weights): number {
  return WEIGHT_KEYS.reduce((sum, key) => sum + weights[key], 0);
}

function largestRemainder(raw: number[], target: number): number[] {
  const floored = raw.map((value) => Math.floor(value));
  let leftover = target - floored.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, frac: value - Math.floor(value) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  const out = [...floored];
  for (let i = 0; i < leftover; i += 1) {
    const slot = order[i];
    if (!slot) break;
    out[slot.index] = (out[slot.index] ?? 0) + 1;
  }
  return out;
}

export function normalizeWeights(weights: Weights): Weights {
  const safe = WEIGHT_KEYS.map((key) => {
    const value = Number(weights[key]);
    return Number.isFinite(value) && value > 0 ? value : 0;
  });
  const total = safe.reduce((sum, value) => sum + value, 0);
  if (total <= 0) {
    return { skill: 20, industry: 20, stability: 20, salary: 20, potential: 20 };
  }
  const scaled = largestRemainder(
    safe.map((value) => (value / total) * 100),
    100,
  );
  return {
    skill: scaled[0] ?? 0,
    industry: scaled[1] ?? 0,
    stability: scaled[2] ?? 0,
    salary: scaled[3] ?? 0,
    potential: scaled[4] ?? 0,
  };
}

export function adjustWeight(weights: Weights, key: WeightKey, next: number): Weights {
  const locked = clamp(Math.round(next), 0, 100);
  const others = WEIGHT_KEYS.filter((item) => item !== key);
  const restSum = others.reduce((sum, item) => sum + Math.max(0, weights[item]), 0);
  const remain = 100 - locked;
  const draft: Weights = { ...weights, [key]: locked };
  if (remain === 0) {
    others.forEach((item) => {
      draft[item] = 0;
    });
    return draft;
  }
  if (restSum <= 0) {
    const base = Math.floor(remain / others.length);
    let leftover = remain - base * others.length;
    others.forEach((item) => {
      draft[item] = base + (leftover > 0 ? 1 : 0);
      if (leftover > 0) leftover -= 1;
    });
    return draft;
  }
  const raw = others.map((item) => (Math.max(0, weights[item]) / restSum) * remain);
  const scaled = largestRemainder(raw, remain);
  others.forEach((item, index) => {
    draft[item] = scaled[index] ?? 0;
  });
  return draft;
}
