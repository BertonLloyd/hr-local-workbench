import type { CityParams, RetroMonths, Rules } from "../types.ts";

const DISCLAIMER = "仅供演示，请按本地最新文件改上下限和比例。";

export const BUILTIN_CITIES: CityParams[] = [
  {
    id: "beijing",
    name: "北京",
    sourceNote: `社保：2025年7月起 7162–35811（京人社发〔2025〕11号），2026年7月起 7270–36348（京人社发〔2026〕7号）。公积金：2025住房公积金年度 2540–35811，2026住房公积金年度 2540–36348（京房公积金管委会办〔2026〕6号）。养老单位 16%、个人 8%；医疗（含生育）单位 9.8%、个人 2%，另加大额医疗个人 3 元/月；失业各 0.5%；工伤演示取 0.4%（可改 0.2%–1.9%）；公积金演示各 12%（可改 5%–12%）。${DISCLAIMER}`,
    siOldLower: 7162,
    siOldUpper: 35811,
    siNewLower: 7270,
    siNewUpper: 36348,
    hfOldLower: 2540,
    hfOldUpper: 35811,
    hfNewLower: 2540,
    hfNewUpper: 36348,
    pensionEr: 16,
    pensionEe: 8,
    medicalEr: 9.8,
    medicalEe: 2,
    criticalEr: 0,
    criticalEe: 3,
    unempEr: 0.5,
    unempEe: 0.5,
    injuryEr: 0.4,
    hfEr: 12,
    hfEe: 12,
  },
  {
    id: "shanghai",
    name: "上海",
    sourceNote: `社保：2025年7月起 7460–37302，2026年7月起 7546–37731。公积金：2026年7月起 2740–37731（沪公积金管委会〔2026〕3号）；2025年度上限 37302 见该通知表述，下限通知未单列，演示与 2026 年同为 2740。养老 16%/8%，医疗（含生育）9%/2%，失业各 0.5%，工伤演示 0.2%，公积金演示各 7%（基本比例常见 5%–7%，含补充时可在 5%–12% 内上调）。${DISCLAIMER}`,
    siOldLower: 7460,
    siOldUpper: 37302,
    siNewLower: 7546,
    siNewUpper: 37731,
    hfOldLower: 2740,
    hfOldUpper: 37302,
    hfNewLower: 2740,
    hfNewUpper: 37731,
    pensionEr: 16,
    pensionEe: 8,
    medicalEr: 9,
    medicalEe: 2,
    criticalEr: 0,
    criticalEe: 0,
    unempEr: 0.5,
    unempEe: 0.5,
    injuryEr: 0.2,
    hfEr: 7,
    hfEe: 7,
  },
  {
    id: "guangzhou",
    name: "广州",
    sourceNote: `企业职工养老保险：2025年7月起广州下限 5510、上限 27549（粤人社发〔2025〕32号），2026年7月起 5521–27603（粤人社发〔2026〕24号）。公积金下限 2026年9月1日起由 2500 调为 2680；上限按 2026 年度缴存调整通知口径预填 41697，上年度上限未另取得不同数字时先与新上限相同。养老 16%/8%，医疗（含生育）参考 6.85%/2%，失业单位 0.8%、个人 0.2%，工伤演示 0.2%，公积金演示各 8%。医保基数若与养老不一致，请改社保上下限。${DISCLAIMER}`,
    siOldLower: 5510,
    siOldUpper: 27549,
    siNewLower: 5521,
    siNewUpper: 27603,
    hfOldLower: 2500,
    hfOldUpper: 41697,
    hfNewLower: 2680,
    hfNewUpper: 41697,
    pensionEr: 16,
    pensionEe: 8,
    medicalEr: 6.85,
    medicalEe: 2,
    criticalEr: 0,
    criticalEe: 0,
    unempEr: 0.8,
    unempEe: 0.2,
    injuryEr: 0.2,
    hfEr: 8,
    hfEe: 8,
  },
  {
    id: "shenzhen",
    name: "深圳",
    sourceNote: `养老保险随广东省企业职工口径：2025年7月起 5510–27549，2026年7月起 5521–27603。深圳医保上下限可能不同于养老，这里的社保上下限按养老保险预填。公积金 2026 年度上限参考 48471、在职职工下限参考 2520；2026年9月1日起新参加工作及新调入职工下限为 2700（深圳市住房和建设局答复）。上年度公积金上限未另填差异。养老单位参考 15%、个人 8%，医疗按一档参考 5%/2%（二档更低），失业 0.8%/0.2%，工伤演示 0.2%，公积金演示各 8%。${DISCLAIMER}`,
    siOldLower: 5510,
    siOldUpper: 27549,
    siNewLower: 5521,
    siNewUpper: 27603,
    hfOldLower: 2520,
    hfOldUpper: 48471,
    hfNewLower: 2520,
    hfNewUpper: 48471,
    pensionEr: 15,
    pensionEe: 8,
    medicalEr: 5,
    medicalEe: 2,
    criticalEr: 0,
    criticalEe: 0,
    unempEr: 0.8,
    unempEe: 0.2,
    injuryEr: 0.2,
    hfEr: 8,
    hfEe: 8,
  },
  {
    id: "hangzhou",
    name: "杭州",
    sourceNote: `浙江全省社会保险个人缴费基数：2025年 4986–25299，2026年 5122–25611（浙人社发〔2026〕52号及上年对照，请核对原文）。公积金 2026年7月1日起市区下限 2660、上限 42151。上年度公积金下限按调整前市区最低工资 2490 预填，上年度上限未另取得不同数字时先与新上限相同。养老单位参考 15%、个人 8%，医疗参考 9.5%/2%，失业各 0.5%，工伤演示 0.4%，公积金演示各 12%。${DISCLAIMER}`,
    siOldLower: 4986,
    siOldUpper: 25299,
    siNewLower: 5122,
    siNewUpper: 25611,
    hfOldLower: 2490,
    hfOldUpper: 42151,
    hfNewLower: 2660,
    hfNewUpper: 42151,
    pensionEr: 15,
    pensionEe: 8,
    medicalEr: 9.5,
    medicalEe: 2,
    criticalEr: 0,
    criticalEe: 0,
    unempEr: 0.5,
    unempEe: 0.5,
    injuryEr: 0.4,
    hfEr: 12,
    hfEe: 12,
  },
  {
    id: "chengdu",
    name: "成都",
    sourceNote: `四川职工养老、失业、工伤：2025年 4588–22938，2026年 4699–23493（川人社办发〔2026〕50号）。医保如有单列请改社保上下限。公积金 2025年上限 31378；2026年起上限 32969，新区及中心城区下限 2330（成公积金委〔2026〕5号口径）。2025年下限当年报道未调整，演示按此前市区最低工资 2100 预填。养老 16%/8%，医疗参考 7.5%/2%，失业单位 0.6%、个人 0.4%，工伤演示 0.2%，公积金演示各 12%。${DISCLAIMER}`,
    siOldLower: 4588,
    siOldUpper: 22938,
    siNewLower: 4699,
    siNewUpper: 23493,
    hfOldLower: 2100,
    hfOldUpper: 31378,
    hfNewLower: 2330,
    hfNewUpper: 32969,
    pensionEr: 16,
    pensionEe: 8,
    medicalEr: 7.5,
    medicalEe: 2,
    criticalEr: 0,
    criticalEe: 0,
    unempEr: 0.6,
    unempEe: 0.4,
    injuryEr: 0.2,
    hfEr: 12,
    hfEe: 12,
  },
  {
    id: "wuhan",
    name: "武汉",
    sourceNote: `湖北社保：2025年武汉及省直 4498–22488（鄂人社发〔2025〕28号第1档），2026社保年度 4552–22761（鄂人社发〔2026〕29号）。公积金 2026 年度参考上限 36072.25、下限 2400（武公中发〔2026〕6号公开汇总，请核对原文）。上年度公积金下限按此前最低工资 2210 预填，上年度上限未另取得不同数字时先与新上限相同。养老 16%/8%，医疗参考 8.7%/2%，失业单位 0.7%、个人 0.3%，工伤演示 0.4%，公积金演示各 8%。${DISCLAIMER}`,
    siOldLower: 4498,
    siOldUpper: 22488,
    siNewLower: 4552,
    siNewUpper: 22761,
    hfOldLower: 2210,
    hfOldUpper: 36072.25,
    hfNewLower: 2400,
    hfNewUpper: 36072.25,
    pensionEr: 16,
    pensionEe: 8,
    medicalEr: 8.7,
    medicalEe: 2,
    criticalEr: 0,
    criticalEe: 0,
    unempEr: 0.7,
    unempEe: 0.3,
    injuryEr: 0.4,
    hfEr: 8,
    hfEe: 8,
  },
];

export const DEPARTMENT_ORDER = ["生产部", "研发部", "销售部", "职能部", "管理部"];

export function defaultRules(): Rules {
  return {
    version: 1,
    activeCityId: "beijing",
    retroMonths: 0,
    cities: BUILTIN_CITIES.map((city) => ({ ...city })),
  };
}

export function activeCity(rules: Rules): CityParams {
  return rules.cities.find((city) => city.id === rules.activeCityId) ?? rules.cities[0]!;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function checkBand(errors: string[], cityName: string, label: string, lower: number, upper: number) {
  if (!finite(lower) || !finite(upper)) {
    errors.push(`${cityName}的${label}上下限需要填写有效数字。`);
    return;
  }
  if (lower < 0 || upper < 0) errors.push(`${cityName}的${label}上下限不能为负数。`);
  if (lower > upper) errors.push(`${cityName}的${label}下限不能高于上限。`);
}

function checkPercent(errors: string[], cityName: string, label: string, value: number, min: number, max: number) {
  if (!finite(value)) {
    errors.push(`${cityName}的${label}需要填写有效数字。`);
    return;
  }
  if (value < min || value > max) {
    errors.push(`${cityName}的${label}需在 ${min}%–${max}% 之间。`);
  }
}

export function validateRules(rules: Rules): string[] {
  const errors: string[] = [];
  if (rules.version !== 1) errors.push("配置版本无法识别。");
  if (![0, 1, 2, 3].includes(rules.retroMonths)) {
    errors.push("追溯补缴月数只能是 0、1、2 或 3 个月。");
  }
  if (!Array.isArray(rules.cities) || rules.cities.length === 0) {
    errors.push("至少需要一座城市的基数与比例。");
    return errors;
  }
  const ids = new Set<string>();
  for (const city of rules.cities) {
    if (!city.id || !city.name.trim()) {
      errors.push("每座城市都需要名称。");
      continue;
    }
    if (ids.has(city.id)) errors.push(`${city.name}的标识重复。`);
    ids.add(city.id);
    checkBand(errors, city.name, "社保旧", city.siOldLower, city.siOldUpper);
    checkBand(errors, city.name, "社保新", city.siNewLower, city.siNewUpper);
    checkBand(errors, city.name, "公积金旧", city.hfOldLower, city.hfOldUpper);
    checkBand(errors, city.name, "公积金新", city.hfNewLower, city.hfNewUpper);
    checkPercent(errors, city.name, "养老企业比例", city.pensionEr, 0, 100);
    checkPercent(errors, city.name, "养老个人比例", city.pensionEe, 0, 100);
    checkPercent(errors, city.name, "医疗企业比例", city.medicalEr, 0, 100);
    checkPercent(errors, city.name, "医疗个人比例", city.medicalEe, 0, 100);
    checkPercent(errors, city.name, "失业企业比例", city.unempEr, 0, 100);
    checkPercent(errors, city.name, "失业个人比例", city.unempEe, 0, 100);
    checkPercent(errors, city.name, "工伤企业比例", city.injuryEr, 0.2, 1.9);
    checkPercent(errors, city.name, "公积金企业比例", city.hfEr, 5, 12);
    checkPercent(errors, city.name, "公积金个人比例", city.hfEe, 5, 12);
    if (!finite(city.criticalEr) || city.criticalEr < 0) errors.push(`${city.name}的大病企业定额不能为负数。`);
    if (!finite(city.criticalEe) || city.criticalEe < 0) errors.push(`${city.name}的大病个人定额不能为负数。`);
  }
  if (!ids.has(rules.activeCityId)) errors.push("当前城市不在配置列表中。");
  return errors;
}

function num(value: unknown): number {
  return typeof value === "number" ? value : Number.NaN;
}

function readCity(value: unknown): CityParams | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<CityParams>;
  if (typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  return {
    id: raw.id,
    name: raw.name,
    sourceNote: typeof raw.sourceNote === "string" ? raw.sourceNote : "",
    siOldLower: num(raw.siOldLower),
    siOldUpper: num(raw.siOldUpper),
    siNewLower: num(raw.siNewLower),
    siNewUpper: num(raw.siNewUpper),
    hfOldLower: num(raw.hfOldLower),
    hfOldUpper: num(raw.hfOldUpper),
    hfNewLower: num(raw.hfNewLower),
    hfNewUpper: num(raw.hfNewUpper),
    pensionEr: num(raw.pensionEr),
    pensionEe: num(raw.pensionEe),
    medicalEr: num(raw.medicalEr),
    medicalEe: num(raw.medicalEe),
    criticalEr: num(raw.criticalEr),
    criticalEe: num(raw.criticalEe),
    unempEr: num(raw.unempEr),
    unempEe: num(raw.unempEe),
    injuryEr: num(raw.injuryEr),
    hfEr: num(raw.hfEr),
    hfEe: num(raw.hfEe),
  };
}

export function parseRulesJson(text: string): { rules: Rules | null; errors: string[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text) as unknown;
  } catch {
    return { rules: null, errors: ["这份配置备份读不出来，请确认文件完整。"] };
  }
  if (!raw || typeof raw !== "object") return { rules: null, errors: ["这份配置备份不是规则内容。"] };
  const body = raw as Partial<Rules>;
  const cities = Array.isArray(body.cities) ? body.cities.map(readCity) : [];
  if (cities.some((city) => city == null)) {
    return { rules: null, errors: ["有城市记录缺少名称或标识。"] };
  }
  const retro = body.retroMonths;
  const rules: Rules = {
    version: 1,
    activeCityId: typeof body.activeCityId === "string" ? body.activeCityId : "beijing",
    retroMonths: (retro === 0 || retro === 1 || retro === 2 || retro === 3 ? retro : -1) as RetroMonths,
    cities: cities.filter((city): city is CityParams => city != null),
  };
  const errors = validateRules(rules);
  return errors.length ? { rules: null, errors } : { rules, errors: [] };
}

/** 放弃未生效修改：草稿整份退回当前已生效规则，不退回内置默认，也不保留半截改动。 */
export function abandonUnappliedChanges(effective: Rules): Rules {
  return structuredClone(effective);
}

export function isRetroMonths(value: number): value is RetroMonths {
  return value === 0 || value === 1 || value === 2 || value === 3;
}
