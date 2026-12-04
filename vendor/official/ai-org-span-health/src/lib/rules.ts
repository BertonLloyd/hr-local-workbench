export type Rules = {
  minSpan: number;
  maxSpan: number;
  maxDepth: number;
  managerPrefixes: string[];
  /** 0 到 1。0.18 表示 18%。 */
  officerRatioLimit: number;
};

export const RULES_STORAGE_KEY = "org-span-health-checker.rules.v1";
export const GUIDE_STORAGE_KEY = "org-span-health-checker.guide.dismissed";

export type RulesResult = { ok: true; rules: Rules } | { ok: false; message: string };

export function defaultRules(): Rules {
  return {
    minSpan: 3,
    maxSpan: 12,
    maxDepth: 5,
    managerPrefixes: ["M", "经理", "主管", "总监"],
    officerRatioLimit: 0.18,
  };
}

export function cloneRules(rules: Rules): Rules {
  return {
    minSpan: rules.minSpan,
    maxSpan: rules.maxSpan,
    maxDepth: rules.maxDepth,
    managerPrefixes: [...rules.managerPrefixes],
    officerRatioLimit: rules.officerRatioLimit,
  };
}

/** 放弃未生效修改：立刻回到已经生效的规则，而不是默认值。 */
export function discardUnapplied(effective: Rules): Rules {
  return cloneRules(effective);
}

export function prefixesToText(prefixes: string[]): string {
  return prefixes.join("/");
}

export function officerPercentText(ratio: number): string {
  const pct = Math.round(ratio * 1000) / 10;
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
}

export function splitPrefixes(text: string): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const part of text.split(/[/|,，、\s]+/)) {
    const token = part.trim();
    if (!token || seen.has(token)) continue;
    seen.add(token);
    list.push(token);
  }
  return list;
}

function fail(message: string): RulesResult {
  return { ok: false, message };
}

export function rulesFromForm(input: {
  minSpan: string;
  maxSpan: string;
  maxDepth: string;
  prefixesText: string;
  officerPercent: string;
}): RulesResult {
  const minSpan = Number(input.minSpan);
  const maxSpan = Number(input.maxSpan);
  const maxDepth = Number(input.maxDepth);
  const officerPercent = Number(input.officerPercent);
  const errors: string[] = [];
  if (!Number.isInteger(minSpan) || minSpan < 1) errors.push("管理幅度健康下限需要大于等于 1 的整数。");
  if (!Number.isInteger(maxSpan) || maxSpan < 1) errors.push("管理幅度健康上限需要大于等于 1 的整数。");
  if (Number.isInteger(minSpan) && Number.isInteger(maxSpan) && maxSpan < minSpan) {
    errors.push("上限不能小于下限。");
  }
  if (!Number.isInteger(maxDepth) || maxDepth < 1) errors.push("最大健康层级需要大于等于 1 的整数。");
  if (!Number.isFinite(officerPercent) || officerPercent <= 0 || officerPercent > 100) {
    errors.push("官兵比红线需要是 0 到 100 之间的百分数，例如 18。");
  }
  const managerPrefixes = splitPrefixes(input.prefixesText);
  if (managerPrefixes.length === 0) errors.push("请至少保留一个管理者职级识别词。");
  if (errors.length) return fail(errors.join(""));
  return {
    ok: true,
    rules: {
      minSpan,
      maxSpan,
      maxDepth,
      managerPrefixes,
      officerRatioLimit: officerPercent / 100,
    },
  };
}

export function normalizeRules(input: unknown): RulesResult {
  if (!input || typeof input !== "object") return fail("配置内容无法识别。");
  const raw = input as Record<string, unknown>;
  const base = defaultRules();
  const errors: string[] = [];

  const readInt = (value: unknown, fallback: number, label: string) => {
    if (value == null || value === "") return fallback;
    const n = typeof value === "number" ? value : Number(String(value).trim());
    if (!Number.isInteger(n)) {
      errors.push(`${label}需要整数。`);
      return fallback;
    }
    return n;
  };

  const minSpan = readInt(raw.minSpan, base.minSpan, "管理幅度健康下限");
  const maxSpan = readInt(raw.maxSpan, base.maxSpan, "管理幅度健康上限");
  const maxDepth = readInt(raw.maxDepth, base.maxDepth, "最大健康层级");

  let officerRatioLimit = base.officerRatioLimit;
  if (raw.officerRatioLimit != null && raw.officerRatioLimit !== "") {
    const n = typeof raw.officerRatioLimit === "number" ? raw.officerRatioLimit : Number(String(raw.officerRatioLimit).trim());
    if (!Number.isFinite(n) || n <= 0) {
      errors.push("官兵比红线无法识别。");
    } else if (n > 1 && n <= 100) {
      officerRatioLimit = n / 100;
    } else if (n <= 1) {
      officerRatioLimit = n;
    } else {
      errors.push("官兵比红线请写成 0.18，或写成 18 表示 18%。");
    }
  }

  let managerPrefixes = base.managerPrefixes;
  if (raw.managerPrefixes != null) {
    if (Array.isArray(raw.managerPrefixes)) {
      managerPrefixes = splitPrefixes(raw.managerPrefixes.map((item) => String(item)).join("/"));
    } else if (typeof raw.managerPrefixes === "string") {
      managerPrefixes = splitPrefixes(raw.managerPrefixes);
    } else {
      errors.push("管理者职级识别词需要是一组词。");
    }
  }
  if (managerPrefixes.length === 0) errors.push("请至少保留一个管理者职级识别词。");
  if (minSpan < 1) errors.push("管理幅度健康下限需要大于等于 1。");
  if (maxSpan < minSpan) errors.push("上限不能小于下限。");
  if (maxDepth < 1) errors.push("最大健康层级需要大于等于 1。");
  if (errors.length) return fail(errors.join(""));
  return { ok: true, rules: { minSpan, maxSpan, maxDepth, managerPrefixes, officerRatioLimit } };
}

export function parseRulesJson(text: string): RulesResult {
  try {
    return normalizeRules(JSON.parse(text));
  } catch {
    return fail("这个文件不是合法的 JSON。");
  }
}

export function loadRules(): Rules {
  try {
    if (typeof localStorage === "undefined") return defaultRules();
    const raw = localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return defaultRules();
    const parsed = parseRulesJson(raw);
    return parsed.ok ? parsed.rules : defaultRules();
  } catch {
    return defaultRules();
  }
}

export function saveRules(rules: Rules) {
  localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
}
