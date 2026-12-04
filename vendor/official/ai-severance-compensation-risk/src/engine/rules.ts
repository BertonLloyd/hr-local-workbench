import { CITY_PRESETS, cloneCities, wageScopeOf } from "./cities";
import { commitNumericDraft } from "./money";
import type { CityRule, Rules } from "./types";

export const RULES_STORAGE_KEY = "severance-workbench.rules.v1";

export function defaultRules(): Rules {
  return {
    version: 1,
    payDays: 21.75,
    unionIsRedLine: true,
    negotiateLowExtra: 0,
    negotiateHighExtra: 1,
    cities: cloneCities(),
  };
}

export function cloneRules(rules: Rules): Rules {
  return {
    version: 1,
    payDays: rules.payDays,
    unionIsRedLine: rules.unionIsRedLine,
    negotiateLowExtra: rules.negotiateLowExtra,
    negotiateHighExtra: rules.negotiateHighExtra,
    cities: cloneCities(rules.cities),
  };
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function sanitizeCity(raw: unknown, fallback: CityRule): CityRule {
  if (!raw || typeof raw !== "object") return { ...fallback };
  const record = raw as Record<string, unknown>;
  const monthly = finiteOr(record.monthlyAverage, fallback.monthlyAverage);
  const year = finiteOr(record.year, fallback.year);
  return {
    id: fallback.id,
    name: fallback.name,
    province: fallback.province,
    year: year >= 1990 && year <= 2100 ? Math.round(year) : fallback.year,
    monthlyAverage: monthly > 0 ? monthly : fallback.monthlyAverage,
    basis: typeof record.basis === "string" && record.basis.trim() ? record.basis.trim() : fallback.basis,
    sourceNote:
      typeof record.sourceNote === "string" && record.sourceNote.trim()
        ? record.sourceNote.trim()
        : fallback.sourceNote,
    wageScope: wageScopeOf(record.wageScope, fallback.wageScope),
  };
}

function sanitizeCustomCity(raw: unknown): CityRule | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const monthly = finiteOr(record.monthlyAverage, 0);
  if (!id || !name || !(monthly > 0)) return null;
  const year = finiteOr(record.year, 2025);
  return {
    id,
    name,
    province: typeof record.province === "string" && record.province.trim() ? record.province.trim() : "自定义",
    year: year >= 1990 && year <= 2100 ? Math.round(year) : 2025,
    monthlyAverage: monthly,
    basis: typeof record.basis === "string" && record.basis.trim() ? record.basis.trim() : "本机录入的职工月平均工资参考值",
    sourceNote:
      typeof record.sourceNote === "string" && record.sourceNote.trim()
        ? record.sourceNote.trim()
        : "本机新增城市，请与当地人社局最新公布核对。不是政务实时接口。",
    wageScope: "city",
  };
}

/** 导入的规则只覆盖认识的字段。坏数字退回当前值或出厂值，不会把工资上限收成 1000。 */
export function sanitizeRules(raw: unknown, base: Rules = defaultRules()): Rules {
  const fallback = cloneRules(base);
  if (!raw || typeof raw !== "object") return fallback;
  const record = raw as Record<string, unknown>;
  const payDays = finiteOr(record.payDays, fallback.payDays);
  const low = finiteOr(record.negotiateLowExtra, fallback.negotiateLowExtra);
  const high = finiteOr(record.negotiateHighExtra, fallback.negotiateHighExtra);
  const incoming = Array.isArray(record.cities) ? record.cities : [];
  const byId = new Map<string, unknown>();
  for (const city of incoming) {
    if (city && typeof city === "object" && typeof (city as CityRule).id === "string") {
      byId.set((city as CityRule).id, city);
    }
  }
  const presetIds = new Set(CITY_PRESETS.map((city) => city.id));
  const presets = CITY_PRESETS.map((preset) => {
    const current = fallback.cities.find((city) => city.id === preset.id) ?? preset;
    return sanitizeCity(byId.get(preset.id), current);
  });
  const custom = incoming
    .filter((city) => city && typeof city === "object" && typeof (city as CityRule).id === "string" && !presetIds.has((city as CityRule).id))
    .map((city) => sanitizeCustomCity(city))
    .filter((city): city is CityRule => city !== null);
  return {
    version: 1,
    payDays: payDays > 0 ? payDays : fallback.payDays,
    unionIsRedLine: typeof record.unionIsRedLine === "boolean" ? record.unionIsRedLine : fallback.unionIsRedLine,
    negotiateLowExtra: low >= 0 ? low : fallback.negotiateLowExtra,
    negotiateHighExtra: high >= 0 ? high : fallback.negotiateHighExtra,
    cities: [...presets, ...custom],
  };
}

export function rulesEqual(a: Rules, b: Rules): boolean {
  return JSON.stringify(cloneRules(a)) === JSON.stringify(cloneRules(b));
}

/** 放弃未生效修改：回到已经生效的规则，不是出厂默认。 */
export function revertUnapplied(committed: Rules): Rules {
  return cloneRules(committed);
}

export function loadRules(): Rules {
  if (typeof localStorage === "undefined") return defaultRules();
  try {
    const raw = localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return defaultRules();
    return sanitizeRules(JSON.parse(raw));
  } catch {
    return defaultRules();
  }
}

export function saveRules(rules: Rules): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(cloneRules(rules)));
}

export function commitRuleNumber(draft: string, previous: number): number {
  return commitNumericDraft(draft, previous);
}

export function findCity(rules: Rules, cityId: string): CityRule {
  return rules.cities.find((city) => city.id === cityId) ?? rules.cities[0];
}
