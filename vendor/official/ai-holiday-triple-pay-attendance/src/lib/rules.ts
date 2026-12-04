import { datesOf } from "./calendar2027.ts";
import type { BaseMode, DateKind, Rules } from "./types.ts";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const BASE_MODES: readonly BaseMode[] = ["base", "gross", "net", "custom"];

const SPRING_TOUCHED = [
  "2027-02-05",
  "2027-02-06",
  "2027-02-07",
  "2027-02-08",
  "2027-02-09",
  "2027-02-10",
  "2027-02-11",
  "2027-02-12",
  "2027-02-13",
];

export type SpringPreset = "chuxi-to-chusi" | "chuyi-to-chusi" | "legal-chuxi-to-chusan";

export interface RuleSession {
  effective: Rules;
  draft: Rules;
}

export function defaultRules(): Rules {
  return {
    payDays: 21.75,
    hoursPerDay: 8,
    baseMode: "base",
    customBase: null,
    sickPayRatio: 0.8,
    minimumWage: 2740,
    overtimeWarnHours: 36,
    tripleDates: datesOf("triple"),
    publicRestDates: datesOf("rest"),
    makeupWorkDates: datesOf("makeup"),
  };
}

function uniqueDates(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const found = new Set<string>();
  for (const item of list) {
    if (typeof item === "string" && DATE_PATTERN.test(item)) found.add(item);
  }
  return [...found].sort();
}

function positive(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function nonNegative(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

function normalizeRatio(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  const ratio = number > 1 && number <= 100 ? number / 100 : number;
  if (ratio < 0 || ratio > 1) return fallback;
  return ratio;
}

function isBaseMode(value: unknown): value is BaseMode {
  return typeof value === "string" && BASE_MODES.includes(value as BaseMode);
}

function dedupeKinds(triple: string[], rest: string[], makeup: string[]) {
  const tripleSet = new Set(triple);
  const makeupDates = makeup.filter((date) => !tripleSet.has(date));
  const makeupSet = new Set(makeupDates);
  const restDates = rest.filter((date) => !tripleSet.has(date) && !makeupSet.has(date));
  return {
    tripleDates: [...tripleSet].sort(),
    publicRestDates: [...new Set(restDates)].sort(),
    makeupWorkDates: [...makeupSet].sort(),
  };
}

export function normalizeRules(input: unknown): Rules {
  const fallback = defaultRules();
  const source = input && typeof input === "object" ? (input as Partial<Rules>) : {};
  const hasDates = Array.isArray(source.tripleDates)
    || Array.isArray(source.publicRestDates)
    || Array.isArray(source.makeupWorkDates);
  const kinds = hasDates
    ? dedupeKinds(uniqueDates(source.tripleDates), uniqueDates(source.publicRestDates), uniqueDates(source.makeupWorkDates))
    : {
      tripleDates: [...fallback.tripleDates],
      publicRestDates: [...fallback.publicRestDates],
      makeupWorkDates: [...fallback.makeupWorkDates],
    };
  const customRaw = source.customBase;
  const customNumber = customRaw == null || customRaw === ("" as unknown) ? null : Number(customRaw);
  return {
    payDays: positive(source.payDays, fallback.payDays),
    hoursPerDay: positive(source.hoursPerDay, fallback.hoursPerDay),
    baseMode: isBaseMode(source.baseMode) ? source.baseMode : fallback.baseMode,
    customBase: customNumber != null && Number.isFinite(customNumber) ? customNumber : null,
    sickPayRatio: normalizeRatio(source.sickPayRatio, fallback.sickPayRatio),
    minimumWage: nonNegative(source.minimumWage, fallback.minimumWage),
    overtimeWarnHours: nonNegative(source.overtimeWarnHours, fallback.overtimeWarnHours),
    ...kinds,
  };
}

export function validateRules(rules: Rules): string | null {
  if (!(rules.payDays > 0)) return "计薪天数要大于 0。";
  if (!(rules.hoursPerDay > 0)) return "日工时要大于 0。";
  if (!(rules.sickPayRatio >= 0 && rules.sickPayRatio <= 1)) return "病假发放比例要在 0 到 100 之间。";
  if (!(rules.minimumWage >= 0)) return "月最低工资不能是负数。";
  if (!(rules.overtimeWarnHours >= 0)) return "月加班预警上限不能是负数。";
  if (rules.customBase != null && !(rules.customBase >= 0)) return "自定义基数不能是负数。";
  return null;
}

function snapshot(rules: Rules) {
  return {
    payDays: rules.payDays,
    hoursPerDay: rules.hoursPerDay,
    baseMode: rules.baseMode,
    customBase: rules.customBase,
    sickPayRatio: rules.sickPayRatio,
    minimumWage: rules.minimumWage,
    overtimeWarnHours: rules.overtimeWarnHours,
    tripleDates: [...rules.tripleDates].sort(),
    publicRestDates: [...rules.publicRestDates].sort(),
    makeupWorkDates: [...rules.makeupWorkDates].sort(),
  };
}

export function rulesEqual(left: Rules, right: Rules): boolean {
  return JSON.stringify(snapshot(left)) === JSON.stringify(snapshot(right));
}

export function editDraft(session: RuleSession, patch: Partial<Rules>): RuleSession {
  return { ...session, draft: normalizeRules({ ...session.draft, ...patch }) };
}

export function replaceDraft(session: RuleSession, draft: Rules): RuleSession {
  return { ...session, draft: normalizeRules(draft) };
}

export function abandonDraft(session: RuleSession): RuleSession {
  return { ...session, draft: structuredClone(session.effective) };
}

export function commitDraft(session: RuleSession): RuleSession {
  const effective = structuredClone(session.draft);
  return { effective, draft: structuredClone(effective) };
}

export function dateKind(rules: Rules, iso: string): DateKind {
  if (rules.tripleDates.includes(iso)) return "triple";
  if (rules.makeupWorkDates.includes(iso)) return "makeup";
  if (rules.publicRestDates.includes(iso)) return "rest";
  return "normal";
}

export function setDateKind(rules: Rules, iso: string, kind: DateKind): Rules {
  return normalizeRules({
    ...rules,
    tripleDates: kind === "triple" ? [...rules.tripleDates, iso] : rules.tripleDates.filter((date) => date !== iso),
    publicRestDates: kind === "rest" ? [...rules.publicRestDates, iso] : rules.publicRestDates.filter((date) => date !== iso),
    makeupWorkDates: kind === "makeup" ? [...rules.makeupWorkDates, iso] : rules.makeupWorkDates.filter((date) => date !== iso),
  });
}

export function applySpringPreset(rules: Rules, preset: SpringPreset): Rules {
  const drop = (list: string[]) => list.filter((date) => !SPRING_TOUCHED.includes(date));
  const triple = preset === "chuyi-to-chusi"
    ? ["2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"]
    : preset === "legal-chuxi-to-chusan"
      ? ["2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08"]
      : ["2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"];
  const rest = preset === "chuyi-to-chusi"
    ? ["2027-02-05", "2027-02-10", "2027-02-11", "2027-02-12", "2027-02-13"]
    : preset === "legal-chuxi-to-chusan"
      ? ["2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12", "2027-02-13"]
      : ["2027-02-10", "2027-02-11", "2027-02-12", "2027-02-13"];
  return normalizeRules({
    ...rules,
    tripleDates: [...drop(rules.tripleDates), ...triple],
    publicRestDates: [...drop(rules.publicRestDates), ...rest],
  });
}
