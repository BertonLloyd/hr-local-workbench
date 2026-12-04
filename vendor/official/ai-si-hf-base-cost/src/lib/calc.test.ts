import { describe, expect, it } from "vitest";
import { abandonUnappliedChanges, activeCity, defaultRules, parseRulesJson, validateRules } from "./cities.ts";
import { adjustmentSentence, calculateAll, clampBase, evaluateEmployee, passesDropFilter, sideKind } from "./calc.ts";
import { demoEmployees } from "./demo.ts";
import { formatMonthlyDelta, formatSignedYuan } from "./format.ts";
import type { CityParams, Employee } from "../types.ts";

function person(partial: Partial<Employee>): Employee {
  return {
    id: "t",
    name: "测*",
    department: "测试部",
    oldSiBase: 10000,
    oldHfBase: 10000,
    avgWage: 10000,
    ...partial,
  };
}

describe("调基落位", () => {
  const city = activeCity(defaultRules());

  it("月均工资高于上限时触顶封顶，新基数等于新上限", () => {
    expect(clampBase(80000, city.siNewLower, city.siNewUpper)).toBe(36348);
    expect(sideKind(80000, 35811, city.siNewLower, city.siNewUpper)).toBe("cap");
    const row = evaluateEmployee(person({ oldSiBase: 35811, oldHfBase: 35811, avgWage: 80000 }), city, 0);
    expect(row.newSiBase).toBe(36348);
    expect(row.newHfBase).toBe(36348);
    expect(row.badge).toBe("触顶");
    expect(row.chartKind).toBe("cap");
    const pension = row.lines[0]!;
    expect(pension.oldErCents).toBe(Math.round(35811 * 16));
    expect(pension.newErCents).toBe(Math.round(36348 * 16));
    const expectedEr =
      Math.round(36348 * 16) -
      Math.round(35811 * 16) +
      (Math.round(36348 * 9.8) - Math.round(35811 * 9.8)) +
      (Math.round(36348 * 0.5) - Math.round(35811 * 0.5)) +
      (Math.round(36348 * 0.4) - Math.round(35811 * 0.4)) +
      (Math.round(36348 * 12) - Math.round(35811 * 12));
    expect(row.erDeltaCents).toBe(expectedEr);
    expect(row.lines[1]!.oldEeCents - Math.round(35811 * 2)).toBe(300);
    expect(row.lines[1]!.newEeCents - Math.round(36348 * 2)).toBe(300);
    expect(row.eeDeltaCents).toBe(
      Math.round(36348 * 8) -
        Math.round(35811 * 8) +
        (Math.round(36348 * 2) - Math.round(35811 * 2)) +
        (Math.round(36348 * 0.5) - Math.round(35811 * 0.5)) +
        (Math.round(36348 * 12) - Math.round(35811 * 12)),
    );
  });

  it("月均工资低于下限时托底上调，并按新下限强制增本", () => {
    const row = evaluateEmployee(person({ oldSiBase: 7162, oldHfBase: 5000, avgWage: 5000 }), city, 0);
    expect(row.newSiBase).toBe(7270);
    expect(row.newHfBase).toBe(5000);
    expect(row.siKind).toBe("floor");
    expect(row.hfKind).toBe("unchanged");
    expect(row.badge).toBe("托底");
    expect(row.erDeltaCents).toBeGreaterThan(0);
    expect(row.baseChanged).toBe(true);
  });

  it("介于上下限之间时按月均工资据实上调或据实下调", () => {
    const up = evaluateEmployee(person({ oldSiBase: 10000, oldHfBase: 10000, avgWage: 15000 }), city, 0);
    expect(up.newSiBase).toBe(15000);
    expect(up.newHfBase).toBe(15000);
    expect(up.chartKind).toBe("actual-up");
    expect(up.badge).toBe("据实");
    const down = evaluateEmployee(person({ oldSiBase: 18000, oldHfBase: 18000, avgWage: 12000 }), city, 0);
    expect(down.newSiBase).toBe(12000);
    expect(down.chartKind).toBe("actual-down");
    expect(down.erDeltaCents).toBeLessThan(0);
    expect(down.netPayDeltaCents).toBeGreaterThan(0);
  });

  it("刚好等于上下限不算触顶或托底", () => {
    expect(sideKind(city.siNewUpper, 30000, city.siNewLower, city.siNewUpper)).toBe("actual-up");
    expect(sideKind(city.siNewLower, city.siNewLower, city.siNewLower, city.siNewUpper)).toBe("unchanged");
  });

  it("社保与公积金上下限不同时分别核定", () => {
    const custom: CityParams = {
      ...city,
      siNewLower: 7000,
      siNewUpper: 20000,
      hfNewLower: 3000,
      hfNewUpper: 15000,
    };
    const row = evaluateEmployee(person({ oldSiBase: 8000, oldHfBase: 8000, avgWage: 18000 }), custom, 0);
    expect(row.newSiBase).toBe(18000);
    expect(row.newHfBase).toBe(15000);
    expect(row.siKind).toBe("actual-up");
    expect(row.hfKind).toBe("cap");
    expect(row.badge).toBe("触顶");
  });
});

describe("补缴月数", () => {
  const city = activeCity(defaultRules());
  const sample = person({ oldSiBase: 10000, oldHfBase: 10000, avgWage: 15000 });

  it("0 个月时企业与个人补缴都是 0", () => {
    const row = evaluateEmployee(sample, city, 0);
    expect(row.retroErCents).toBe(0);
    expect(row.retroEeCents).toBe(0);
    const all = calculateAll([sample], defaultRules());
    expect(all.summary.retroTotalCents).toBe(0);
  });

  it("1、2、3 个月按月差额线性放大", () => {
    const base = evaluateEmployee(sample, city, 0);
    for (const months of [1, 2, 3] as const) {
      const row = evaluateEmployee(sample, city, months);
      expect(row.retroErCents).toBe(base.erDeltaCents * months);
      expect(row.retroEeCents).toBe(base.eeDeltaCents * months);
    }
  });

  it("到手降幅刚好 200 元不算超过 200 元", () => {
    expect(passesDropFilter(-20000)).toBe(false);
    expect(passesDropFilter(-20001)).toBe(true);
    expect(passesDropFilter(-19999)).toBe(false);
  });
});

describe("40 人调基演示", () => {
  const rules = defaultRules();
  const people = demoEmployees();
  const result = calculateAll(people, rules);

  it("默认城市是北京，且正好 40 人", () => {
    expect(rules.activeCityId).toBe("beijing");
    expect(activeCity(rules).name).toBe("北京");
    expect(people).toHaveLength(40);
    expect(new Set(people.map((item) => item.id)).size).toBe(40);
  });

  it("同时包含托底、触顶、据实上调、据实下调，姓名脱敏且金额不带 01 尾数", () => {
    expect(result.summary.floor).toBe(11);
    expect(result.summary.cap).toBe(8);
    expect(result.summary.actualUp).toBe(12);
    expect(result.summary.actualDown).toBe(6);
    expect(result.summary.unchanged).toBe(3);
    expect(result.summary.changed).toBe(37);
    expect(result.summary.total).toBe(40);
    expect(adjustmentSentence(result.summary)).toBe("40 人中 37 人基数变动｜8 人触顶、11 人被迫托底");
    for (const item of people) {
      expect(item.name).toMatch(/^[\u4e00-\u9fa5]\*$/);
      for (const amount of [item.oldSiBase, item.oldHfBase, item.avgWage]) {
        expect(String(Math.trunc(amount)).endsWith("01")).toBe(false);
        const official = amount === 7162 || amount === 35811;
        expect(official || amount % 100 === 0).toBe(true);
      }
    }
  });

  it("埋点人员的落位与默认城市上下限一致", () => {
    const byName = new Map(result.rows.map((row) => [row.employee.name, row]));
    const floor = byName.get("孙*")!;
    expect(floor.newSiBase).toBe(7270);
    expect(floor.badge).toBe("托底");
    const cap = byName.get("卫*")!;
    expect(cap.newSiBase).toBe(36348);
    expect(cap.newHfBase).toBe(36348);
    expect(cap.badge).toBe("触顶");
    const up = byName.get("许*")!;
    expect(up.newSiBase).toBe(12000);
    expect(up.chartKind).toBe("actual-up");
    const down = byName.get("姜*")!;
    expect(down.newSiBase).toBe(12000);
    expect(down.chartKind).toBe("actual-down");
    const same = byName.get("水*")!;
    expect(same.baseChanged).toBe(false);
    expect(same.badge).toBe("未变");
  });

  it("锁定默认演示的月增本、年增本，以及追溯 0 个月和 3 个月的补缴总额", () => {
    expect(result.summary.retroMonths).toBe(0);
    expect(result.summary.retroErCents).toBe(0);
    expect(result.summary.retroEeCents).toBe(0);
    expect(result.summary.retroTotalCents).toBe(0);
    expect(result.summary.erDeltaCents).toBe(1987605);
    expect(result.summary.annualErDeltaCents).toBe(23851260);
    expect(result.summary.eeDeltaCents).toBe(1149622);
    expect(formatMonthlyDelta(result.summary.erDeltaCents)).toBe("+¥19,876.05 / 月");
    expect(formatSignedYuan(result.summary.annualErDeltaCents)).toBe("+¥238,512.60");
    expect(formatSignedYuan(-31500)).toBe("-¥315.00");
    expect(formatSignedYuan(19605900)).toBe("+¥196,059.00");
    const retro3 = calculateAll(people, { ...rules, retroMonths: 3 }).summary;
    expect(retro3.retroErCents).toBe(5962815);
    expect(retro3.retroEeCents).toBe(3448866);
    expect(retro3.retroTotalCents).toBe(9411681);
    expect(retro3.retroTotalCents).toBe(result.summary.erDeltaCents * 3 + result.summary.eeDeltaCents * 3);
  });

  it("换到上海后，同一名触顶员工按上海新上限重算", () => {
    const shanghai = calculateAll(people, { ...rules, activeCityId: "shanghai" });
    const row = shanghai.rows.find((item) => item.employee.name === "卫*")!;
    expect(row.newSiBase).toBe(37731);
    expect(row.badge).toBe("触顶");
    expect(shanghai.summary.erDeltaCents).not.toBe(result.summary.erDeltaCents);
  });
});

describe("放弃未生效修改", () => {
  it("改了草稿但未生效时，立刻恢复已生效规则，不是系统默认，也不是半改半留", () => {
    const effective = defaultRules();
    const beijing = effective.cities[0]!;
    const shanghai = effective.cities[1]!;
    beijing.hfEr = 5;
    beijing.siNewLower = 8000;
    effective.retroMonths = 2;
    const draft = structuredClone(effective);
    draft.activeCityId = "shanghai";
    draft.retroMonths = 3;
    draft.cities[0]!.hfEr = 12;
    draft.cities[0]!.injuryEr = 1.9;
    draft.cities[1]!.siNewUpper = 10000;
    const restored = abandonUnappliedChanges(effective);
    expect(restored).toEqual(effective);
    expect(restored).not.toBe(effective);
    expect(restored).not.toEqual(defaultRules());
    expect(restored).not.toEqual(draft);
    expect(restored.activeCityId).toBe("beijing");
    expect(restored.retroMonths).toBe(2);
    expect(restored.cities[0]?.hfEr).toBe(5);
    expect(restored.cities[0]?.siNewLower).toBe(8000);
    expect(restored.cities[0]?.injuryEr).toBe(0.4);
    expect(restored.cities[1]?.siNewUpper).toBe(shanghai.siNewUpper);
    expect(restored.cities[1]?.siNewUpper).not.toBe(10000);
    restored.cities[0]!.hfEr = 8;
    expect(effective.cities[0]?.hfEr).toBe(5);
  });
});

describe("公积金企业比例 5% 的金额展示", () => {
  it("年增本固定显示两位小数，默认演示数字不变", () => {
    const rules = defaultRules();
    rules.cities[0]!.hfEr = 5;
    const changed = calculateAll(demoEmployees(), rules).summary;
    expect(changed.erDeltaCents).toBe(1633825);
    expect(changed.annualErDeltaCents).toBe(19605900);
    expect(formatSignedYuan(changed.annualErDeltaCents)).toBe("+¥196,059.00");
    const baseline = calculateAll(demoEmployees(), defaultRules()).summary;
    expect(formatMonthlyDelta(baseline.erDeltaCents)).toBe("+¥19,876.05 / 月");
    expect(formatSignedYuan(baseline.annualErDeltaCents)).toBe("+¥238,512.60");
  });
});

describe("城市配置校验", () => {
  it("工伤超出 0.2%–1.9% 或公积金超出 5%–12% 会被拒绝，且不改原值", () => {
    const rules = defaultRules();
    const beijing = rules.cities[0]!;
    beijing.injuryEr = 0.1;
    expect(validateRules(rules).some((item) => item.includes("工伤企业比例"))).toBe(true);
    beijing.injuryEr = 0.4;
    beijing.hfEr = 13;
    expect(validateRules(rules).some((item) => item.includes("公积金企业比例"))).toBe(true);
    const exported = JSON.stringify(defaultRules());
    const parsed = parseRulesJson(exported);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rules?.cities[0]?.siNewUpper).toBe(36348);
    const broken = parseRulesJson(exported.replace('"injuryEr":0.4', '"injuryEr":3'));
    expect(broken.rules).toBeNull();
    expect(broken.errors.join("")).toContain("工伤企业比例");
  });
});
