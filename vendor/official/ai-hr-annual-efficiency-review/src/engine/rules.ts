import { parseDays, parseRate, parseTarget, parseTenureMonth } from "./parse";
import type { Brand, CostItems, Rules, RulesForm, TenureBucket, Thresholds } from "./types";
import { THRESHOLD_FIELDS } from "./types";

export function defaultRules(): Rules {
  return {
    thresholds: {
      turnoverWarning: 12,
      turnoverRed: 18,
      laborCostRed: 30,
      cycleWarning: 40,
      cycleRed: 45,
      productivityTarget: 8,
    },
    turnoverBasis: "期末在职人数法",
    costItems: {
      base: true,
      social: true,
      bonus: true,
      welfare: true,
      recruit: false,
      training: false,
      outsource: false,
    },
    tenureBuckets: [
      { id: "m0", label: "不足6个月", startMonth: 0, endMonth: 6 },
      { id: "m6", label: "6个月至1年", startMonth: 6, endMonth: 12 },
      { id: "y1", label: "1年至3年", startMonth: 12, endMonth: 36 },
      { id: "y3", label: "3年及以上", startMonth: 36, endMonth: null },
    ],
    brand: {
      companyName: "示例科技",
      reportTitle: "年度人效复盘",
      subtitle: "供经营会使用的人效、离职与成本对照",
      presenter: "人力资源部",
      footerNote: "本页数字由当前台账与已生效规则计算，可与明细对账。",
    },
  };
}

export function rulesToForm(rules: Rules): RulesForm {
  return {
    thresholds: {
      turnoverWarning: String(rules.thresholds.turnoverWarning),
      turnoverRed: String(rules.thresholds.turnoverRed),
      laborCostRed: String(rules.thresholds.laborCostRed),
      cycleWarning: String(rules.thresholds.cycleWarning),
      cycleRed: String(rules.thresholds.cycleRed),
      productivityTarget: String(rules.thresholds.productivityTarget),
    },
    turnoverBasis: rules.turnoverBasis,
    costItems: { ...rules.costItems },
    tenureBuckets: rules.tenureBuckets.map((bucket) => ({
      id: bucket.id,
      label: bucket.label,
      startText: String(bucket.startMonth),
      endText: bucket.endMonth === null ? "" : String(bucket.endMonth),
    })),
    brand: { ...rules.brand },
  };
}

export type FormParse = { ok: true; rules: Rules } | { ok: false; errors: string[] };

export function formToRules(form: RulesForm): FormParse {
  const errors: string[] = [];
  const thresholds = {} as Thresholds;
  for (const field of THRESHOLD_FIELDS) {
    const text = form.thresholds[field.key];
    const parsed =
      field.kind === "days"
        ? parseDays(text)
        : field.kind === "target"
          ? parseTarget(text)
          : parseRate(text);
    if (!parsed.ok) errors.push(`${field.label}：${parsed.error}`);
    else thresholds[field.key] = parsed.value;
  }
  if (
    Number.isFinite(thresholds.turnoverWarning) &&
    Number.isFinite(thresholds.turnoverRed) &&
    thresholds.turnoverWarning > thresholds.turnoverRed
  ) {
    errors.push("离职率关注线不能高于红线");
  }
  if (
    Number.isFinite(thresholds.cycleWarning) &&
    Number.isFinite(thresholds.cycleRed) &&
    thresholds.cycleWarning > thresholds.cycleRed
  ) {
    errors.push("招聘周期关注线不能高于红线");
  }
  if (!Object.values(form.costItems).some(Boolean)) {
    errors.push("人工成本至少要包含一项");
  }
  const buckets: TenureBucket[] = [];
  for (const bucket of form.tenureBuckets) {
    const label = bucket.label.trim();
    if (!label) errors.push("司龄分段名称不能为空");
    const start = parseTenureMonth(bucket.startText);
    if (!start.ok) errors.push(`司龄分段「${label || "未命名"}」起始：${start.error}`);
    let endMonth: number | null = null;
    if (bucket.endText.trim() !== "") {
      const end = parseTenureMonth(bucket.endText);
      if (!end.ok) errors.push(`司龄分段「${label || "未命名"}」结束：${end.error}`);
      else endMonth = end.value;
    }
    if (start.ok) {
      buckets.push({
        id: bucket.id,
        label,
        startMonth: start.value,
        endMonth,
      });
    }
  }
  errors.push(...validateBuckets(buckets));
  errors.push(...validateBrand(form.brand));
  if (errors.length > 0 || buckets.length !== form.tenureBuckets.length) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    rules: {
      thresholds,
      turnoverBasis: form.turnoverBasis,
      costItems: { ...form.costItems },
      tenureBuckets: buckets,
      brand: {
        companyName: form.brand.companyName.trim(),
        reportTitle: form.brand.reportTitle.trim(),
        subtitle: form.brand.subtitle.trim(),
        presenter: form.brand.presenter.trim(),
        footerNote: form.brand.footerNote.trim(),
      },
    },
  };
}

function validateBuckets(buckets: TenureBucket[]): string[] {
  const errors: string[] = [];
  if (buckets.length === 0) return ["至少保留一段司龄"];
  const labels = new Set<string>();
  for (const bucket of buckets) {
    if (!bucket.label) continue;
    if (labels.has(bucket.label)) errors.push(`司龄分段「${bucket.label}」重复`);
    labels.add(bucket.label);
    if (bucket.endMonth !== null && bucket.endMonth <= bucket.startMonth) {
      errors.push(`「${bucket.label}」结束月须大于起始月`);
    }
  }
  const sorted = [...buckets].sort((a, b) => a.startMonth - b.startMonth);
  if (sorted[0] && sorted[0].startMonth !== 0) errors.push("第一段司龄须从 0 个月开始");
  for (let i = 0; i < sorted.length; i += 1) {
    const current = sorted[i];
    const last = i === sorted.length - 1;
    if (!last && current.endMonth === null) errors.push("只有最后一段可以不设结束月");
    if (last && current.endMonth !== null) errors.push("最后一段司龄须不设上限，才能覆盖全部人员");
    if (!last && current.endMonth !== null && sorted[i + 1].startMonth !== current.endMonth) {
      errors.push("司龄分段须首尾相接，不能重叠或断开");
    }
  }
  return errors;
}

function validateBrand(brand: Brand): string[] {
  const errors: string[] = [];
  if (!brand.companyName.trim()) errors.push("公司名称不能为空");
  if (brand.companyName.trim().length > 80) errors.push("公司名称请缩短到 80 字以内，未自动截断");
  if (!brand.reportTitle.trim()) errors.push("汇报标题不能为空");
  if (brand.reportTitle.trim().length > 80) errors.push("汇报标题请缩短到 80 字以内，未自动截断");
  if (brand.subtitle.trim().length > 120) errors.push("副标题请缩短到 120 字以内，未自动截断");
  if (brand.presenter.trim().length > 40) errors.push("汇报人请缩短到 40 字以内，未自动截断");
  if (brand.footerNote.trim().length > 160) errors.push("页脚说明请缩短到 160 字以内，未自动截断");
  return errors;
}

export interface RulesState {
  applied: Rules;
  draft: RulesForm;
}

export type RulesAction =
  | { type: "replace-draft"; draft: RulesForm }
  | { type: "discard" }
  | { type: "reset-draft-to-factory" }
  | { type: "save" };

export function rulesReducer(state: RulesState, action: RulesAction): RulesState {
  if (action.type === "replace-draft") return { ...state, draft: action.draft };
  if (action.type === "discard") return { ...state, draft: rulesToForm(state.applied) };
  if (action.type === "reset-draft-to-factory") {
    return { ...state, draft: rulesToForm(defaultRules()) };
  }
  if (action.type === "save") {
    const parsed = formToRules(state.draft);
    if (!parsed.ok) return state;
    return { applied: parsed.rules, draft: rulesToForm(parsed.rules) };
  }
  return state;
}

export function reloadDemoKeepsRules<T>(rules: T): T {
  return rules;
}

export function formsEqual(a: RulesForm, b: RulesForm): boolean {
  return JSON.stringify(normalizeForm(a)) === JSON.stringify(normalizeForm(b));
}

function normalizeForm(form: RulesForm): RulesForm {
  const costItems = {} as CostItems;
  (Object.keys(form.costItems) as (keyof CostItems)[]).forEach((key) => {
    costItems[key] = form.costItems[key];
  });
  return {
    thresholds: { ...form.thresholds },
    turnoverBasis: form.turnoverBasis,
    costItems,
    tenureBuckets: form.tenureBuckets.map((bucket) => ({ ...bucket })),
    brand: { ...form.brand },
  };
}

export function bucketOf(months: number, buckets: TenureBucket[]): TenureBucket | null {
  for (const bucket of buckets) {
    if (months >= bucket.startMonth && (bucket.endMonth === null || months < bucket.endMonth)) {
      return bucket;
    }
  }
  return null;
}
