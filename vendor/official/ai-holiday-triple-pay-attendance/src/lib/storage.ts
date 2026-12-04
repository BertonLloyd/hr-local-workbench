import { demoEmployees } from "./demo.ts";
import { defaultRules, normalizeRules } from "./rules.ts";
import type { Employee, Rules } from "./types.ts";

const RULES_KEY = "holiday-triple-pay.rules.v1";
const DATA_KEY = "holiday-triple-pay.dataset.v1";
const GUIDE_KEY = "holiday-triple-pay.guide.dismissed.v1";

export interface StoredDataset {
  source: "demo" | "import";
  employees: Employee[];
}

function browserStorage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadRules(): Rules {
  const storage = browserStorage();
  if (!storage) return defaultRules();
  const raw = storage.getItem(RULES_KEY);
  if (!raw) return defaultRules();
  try {
    return normalizeRules(JSON.parse(raw));
  } catch {
    return defaultRules();
  }
}

export function saveRules(rules: Rules) {
  browserStorage()?.setItem(RULES_KEY, JSON.stringify(rules));
}

export function loadDataset(): StoredDataset | null {
  const storage = browserStorage();
  const raw = storage?.getItem(DATA_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredDataset;
    if (!parsed || !Array.isArray(parsed.employees)) return null;
    if (parsed.source !== "import") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDataset(dataset: StoredDataset) {
  if (dataset.source !== "import") {
    browserStorage()?.removeItem(DATA_KEY);
    return;
  }
  browserStorage()?.setItem(DATA_KEY, JSON.stringify(dataset));
}

export function clearDataset() {
  browserStorage()?.removeItem(DATA_KEY);
}

export function loadGuideDismissed(): boolean {
  return browserStorage()?.getItem(GUIDE_KEY) === "1";
}

export function dismissGuide() {
  browserStorage()?.setItem(GUIDE_KEY, "1");
}

export function initialEmployees(): { source: "demo" | "import"; employees: Employee[] } {
  return loadDataset() ?? { source: "demo", employees: demoEmployees() };
}
