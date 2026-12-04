import type { CityRule, WageScope } from "./types";
import { roundYuan } from "./money";
import { PREFECTURES, PROVINCE_WAGES } from "./divisions";

/**
 * 内置参考值，不是政务实时接口。
 * 三倍线一律按「月平均工资 × 3」现算，不单独写死封顶额。
 * 已有 8 座的年度、口径和金额保持原值。
 * 没有可靠市级公布数的地级行政区，暂用 2025 年度本省全口径月平均工资，并写明不是该市自己公布的数。
 */

export const PROVINCE_PROXY_MARK = "暂用本省社平，请在规则里改成当地人社局最新数字";

const LOCKED: Record<string, CityRule> = {
  北京: {
    id: "beijing",
    name: "北京",
    province: "北京",
    year: 2025,
    monthlyAverage: 12116,
    basis: "全口径城镇单位就业人员月平均工资",
    sourceNote:
      "参考值：2025 年度 12,116 元/月（2026 年公布，常用于社保缴费基数）。北京经济补偿封顶是否采用同一口径，请按当地裁审意见核对后再改数字。",
    wageScope: "city",
  },
  上海: {
    id: "shanghai",
    name: "上海",
    province: "上海",
    year: 2025,
    monthlyAverage: 12577,
    basis: "全口径城镇单位就业人员月平均工资",
    sourceNote:
      "参考值：上海市人力资源和社会保障局 2026 年社保缴费基数公告列明的 2025 年度全口径月平均工资 12,577 元。三倍按该数现算。",
    wageScope: "city",
  },
  深圳: {
    id: "shenzhen",
    name: "深圳",
    province: "广东",
    year: 2025,
    monthlyAverage: 15947.25,
    basis: "城镇非私营单位就业人员年平均工资 ÷ 12",
    sourceNote:
      "参考值：2025 年城镇非私营单位就业人员年平均工资 191,367 元，月平均按 ÷12 为 15,947.25 元。正式方案请改成当地裁审采用的月平均工资。",
    wageScope: "city",
  },
  广州: {
    id: "guangzhou",
    name: "广州",
    province: "广东",
    year: 2025,
    monthlyAverage: 13899.17,
    basis: "城镇非私营单位就业人员年平均工资 ÷ 12（四舍五入到分）",
    sourceNote:
      "参考值：2025 年城镇非私营单位就业人员年平均工资 166,790 元，÷12 四舍五入到分为 13,899.17 元。三倍随这个月平均工资现算。",
    wageScope: "city",
  },
  杭州: {
    id: "hangzhou",
    name: "杭州",
    province: "浙江",
    year: 2025,
    monthlyAverage: 14484.75,
    basis: "非私营单位在岗职工月平均工资",
    sourceNote: "参考值：2025 年非私营单位在岗职工月平均工资 14,484.75 元。请以杭州市统计局公报原文核对后使用。",
    wageScope: "city",
  },
  成都: {
    id: "chengdu",
    name: "成都",
    province: "四川",
    year: 2025,
    monthlyAverage: 10989.5,
    basis: "城镇非私营单位就业人员年平均工资 ÷ 12",
    sourceNote: "参考值：2025 年城镇非私营单位就业人员年平均工资 131,874 元，月平均按 ÷12 为 10,989.50 元。",
    wageScope: "city",
  },
  武汉: {
    id: "wuhan",
    name: "武汉",
    province: "湖北",
    year: 2025,
    monthlyAverage: 12024.08,
    basis: "城镇非私营单位就业人员年平均工资 ÷ 12（四舍五入到分）",
    sourceNote:
      "参考值：2025 年城镇非私营单位就业人员年平均工资 144,289 元，÷12 四舍五入到分为 12,024.08 元。在岗职工年平均工资另有公布，封顶用哪一个请按当地口径改。",
    wageScope: "city",
  },
  南京: {
    id: "nanjing",
    name: "南京",
    province: "江苏",
    year: 2024,
    monthlyAverage: 13364.5,
    basis: "城镇非私营单位从业人员年平均工资 ÷ 12",
    sourceNote:
      "参考值：2024 年城镇非私营单位从业人员年平均工资 160,374 元，月平均按 ÷12 为 13,364.50 元。2025 年度市级数字公布后，请直接改年和金额。本行明确不是 2025 年数字。",
    wageScope: "city",
  },
};

const MUNICIPALITIES: CityRule[] = [
  LOCKED.北京,
  {
    id: "tianjin",
    name: "天津",
    province: "天津",
    year: 2025,
    monthlyAverage: 8634,
    basis: "职工月平均工资",
    sourceNote:
      "参考值：2025 年度天津职工月平均工资 8,634 元，见于 2026 年社保缴费基数公开说明。三倍按该数现算。不是政务实时接口，出正式方案前请改成天津人社最新公布数。",
    wageScope: "city",
  },
  LOCKED.上海,
  {
    id: "chongqing",
    name: "重庆",
    province: "重庆",
    year: 2025,
    monthlyAverage: 7588.25,
    basis: "全口径城镇单位就业人员月平均工资",
    sourceNote:
      "参考值：2025 年度重庆全口径月平均工资 7,588.25 元，见于 2026 年社保缴费基数公开汇总（上限按约 22,765 元）。三倍按该数现算。不是该工具推算，出正式方案前请改成重庆人社最新公布数。",
    wageScope: "city",
  },
];

function provinceById(id: string) {
  return PROVINCE_WAGES.find((item) => item.id === id);
}

function proxyCity(provinceId: string, provinceName: string, cityName: string): CityRule {
  const province = provinceById(provinceId);
  if (!province) throw new Error(`缺少省份社平：${provinceId}`);
  return {
    id: `${provinceId}-${cityName}`,
    name: cityName,
    province: provinceName,
    year: 2025,
    monthlyAverage: province.monthlyAverage,
    basis: "暂用本省全口径城镇单位就业人员月平均工资",
    sourceNote: `${PROVINCE_PROXY_MARK}。2025 年度${provinceName}全口径月平均工资参考值为 ${province.monthlyAverage} 元，来自 2026 年社保缴费基数公告所用口径，不是${cityName}单独公布的数字，也不是政务实时接口。`,
    wageScope: "province",
  };
}

function buildPrefectures(): CityRule[] {
  const cities: CityRule[] = [];
  for (const group of PREFECTURES) {
    const province = provinceById(group.provinceId);
    if (!province) throw new Error(`缺少省份社平：${group.provinceId}`);
    for (const name of group.names) {
      const locked = LOCKED[name];
      if (locked) {
        cities.push({ ...locked, province: province.name });
      } else {
        cities.push(proxyCity(group.provinceId, province.name, name));
      }
    }
  }
  return cities;
}

const OUTSIDE_MAINLAND: CityRule[] = [
  {
    id: "hongkong",
    name: "香港",
    province: "香港",
    year: 2025,
    monthlyAverage: 0,
    basis: "不适用内地经济补偿封顶口径",
    sourceNote: "香港劳动法律与内地《劳动合同法》的经济补偿三倍社平不是同一套规则。本工具不提供香港封顶数，也不把它混进内地口径。",
    wageScope: "inapplicable",
  },
  {
    id: "macau",
    name: "澳门",
    province: "澳门",
    year: 2025,
    monthlyAverage: 0,
    basis: "不适用内地经济补偿封顶口径",
    sourceNote: "澳门劳动法律与内地《劳动合同法》的经济补偿三倍社平不是同一套规则。本工具不提供澳门封顶数，也不把它混进内地口径。",
    wageScope: "inapplicable",
  },
  {
    id: "taiwan",
    name: "台湾",
    province: "台湾",
    year: 2025,
    monthlyAverage: 0,
    basis: "不适用内地经济补偿封顶口径",
    sourceNote: "台湾劳动法律与内地《劳动合同法》的经济补偿三倍社平不是同一套规则。本工具不提供台湾封顶数，也不把它混进内地口径。",
    wageScope: "inapplicable",
  },
];

export const CITY_PRESETS: CityRule[] = [...MUNICIPALITIES, ...buildPrefectures(), ...OUTSIDE_MAINLAND];

export function tripleCap(monthlyAverage: number): number {
  return roundYuan(monthlyAverage * 3);
}

export function cloneCities(cities: CityRule[] = CITY_PRESETS): CityRule[] {
  return cities.map((city) => ({ ...city }));
}

export function cityOptionLabel(city: CityRule): string {
  if (city.wageScope === "inapplicable") return `${city.name}（不适用内地口径）`;
  if (city.wageScope === "province") return `${city.name}（${PROVINCE_PROXY_MARK}）`;
  return city.name;
}

export function matchCityByName(cities: CityRule[], raw: string): CityRule | undefined {
  const text = raw.trim();
  if (!text) return undefined;
  const exact = cities.find((city) => city.name === text);
  if (exact) return exact;
  if (text.endsWith("市")) {
    const stripped = text.slice(0, -1);
    return cities.find((city) => city.name === stripped);
  }
  return undefined;
}

export function filterCities(cities: CityRule[], query: string): CityRule[] {
  const text = query.trim();
  if (!text) return cities;
  return cities.filter((city) => city.name.includes(text) || city.province.includes(text));
}

export function groupCities(cities: CityRule[]): { province: string; cities: CityRule[] }[] {
  const groups = new Map<string, CityRule[]>();
  for (const city of cities) {
    const list = groups.get(city.province) ?? [];
    list.push(city);
    groups.set(city.province, list);
  }
  return [...groups.entries()].map(([province, list]) => ({ province, cities: list }));
}

export function isApplicableCity(city: CityRule): boolean {
  return city.wageScope !== "inapplicable";
}

export function wageScopeOf(value: unknown, fallback: WageScope): WageScope {
  return value === "city" || value === "province" || value === "inapplicable" ? value : fallback;
}
