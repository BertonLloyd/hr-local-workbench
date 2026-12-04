import { defaultRules, parseRulesJson, validateRules } from "./cities.ts";
import type { Employee, Rules } from "../types.ts";

const RULES_KEY = "si-hf-base-cost-calculator.rules.v1";
const PEOPLE_KEY = "si-hf-base-cost-calculator.people.v1";
const GUIDE_KEY = "si-hf-base-cost-calculator.guide-dismissed.v1";

function store(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readEmployee(value: unknown): Employee | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Employee>;
  if (typeof raw.id !== "string" || typeof raw.name !== "string" || typeof raw.department !== "string") return null;
  if (typeof raw.oldSiBase !== "number" || typeof raw.oldHfBase !== "number" || typeof raw.avgWage !== "number") return null;
  if (![raw.oldSiBase, raw.oldHfBase, raw.avgWage].every((item) => Number.isFinite(item) && item >= 0)) return null;
  return {
    id: raw.id,
    name: raw.name,
    department: raw.department,
    oldSiBase: raw.oldSiBase,
    oldHfBase: raw.oldHfBase,
    avgWage: raw.avgWage,
    cityId: typeof raw.cityId === "string" ? raw.cityId : undefined,
  };
}

export function loadRules(): Rules {
  const raw = store()?.getItem(RULES_KEY);
  if (!raw) return defaultRules();
  const parsed = parseRulesJson(raw);
  return parsed.rules ?? defaultRules();
}

export function saveRules(rules: Rules): boolean {
  const box = store();
  if (!box) return false;
  if (validateRules(rules).length) return false;
  try {
    box.setItem(RULES_KEY, JSON.stringify(rules));
    return true;
  } catch {
    return false;
  }
}

export function loadPeople(): Employee[] | null {
  const raw = store()?.getItem(PEOPLE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const people = parsed.map(readEmployee);
    if (people.some((item) => item == null)) return null;
    return people.filter((item): item is Employee => item != null);
  } catch {
    return null;
  }
}

export function savePeople(people: Employee[]): boolean {
  const box = store();
  if (!box) return false;
  try {
    box.setItem(PEOPLE_KEY, JSON.stringify(people));
    return true;
  } catch {
    return false;
  }
}

export function clearPeople() {
  store()?.removeItem(PEOPLE_KEY);
}

export function loadGuideDismissed(): boolean {
  return store()?.getItem(GUIDE_KEY) === "1";
}

export function saveGuideDismissed() {
  try {
    store()?.setItem(GUIDE_KEY, "1");
  } catch {
    /* 引导关闭失败时，下次仍可再次关闭。 */
  }
}
