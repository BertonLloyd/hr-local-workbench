import type { Affinity, CompKind, CompSeed, DutySeed, Qualification } from "../types";

const DUTY_AFFINITY: Affinity[] = [
  { compliance: 0.5, cost: 0.05 },
  { cost: 0.55, startup: 0.1 },
  { cost: 0.35, compliance: 0.2 },
  { collab: 0.7 },
  { startup: 0.75, collab: 0.15 },
];

const COMP_AFFINITY: Affinity[] = [
  { compliance: 0.25 },
  { cost: 0.5 },
  { startup: 0.4 },
  { collab: 0.6 },
  { compliance: 0.3, cost: 0.15 },
  { collab: 0.25, startup: 0.25 },
];

export function duty(slot: number, name: string, weight: number, deliverable: string): DutySeed {
  return { name, weight, deliverable, affinity: DUTY_AFFINITY[slot] ?? {} };
}

export function comp(
  slot: number,
  name: string,
  kind: CompKind,
  weight: number,
  target: number,
  s1: string,
  s3: string,
  s5: string,
  question: string,
  probes: string,
): CompSeed {
  return { name, kind, weight, target, s1, s3, s5, question, probes, affinity: COMP_AFFINITY[slot] ?? {} };
}

export function qual(education: string, years: string, skill: string, industry: string): Qualification {
  return { education, years, skill, industry };
}
