import { describe, expect, it } from "vitest";
import { BATCH_FIELDS, mapAllRows, guessMapping, filterDrafts, parseLooseNumber, templateRows } from "./batch";
import { CITY_PRESETS, PROVINCE_PROXY_MARK } from "./cities";
import { PREFECTURES, PROVINCE_WAGES } from "./divisions";
import { DISCLAIMER, DISCLAIMER_SENTENCE, MEDICAL_AID_NOTE, PROTECTED_BAN_HEADLINE, PROTECTED_BAN_TEXT, settlementAdvice } from "./copy";
import { calculate } from "./calculate";
import { CASES, caseToInput } from "./cases";
import { calendarSpan, compensationMonths, completedMonths, parseISODate } from "./dates";
import { commitNumericDraft, roundYuan } from "./money";
import { defaultRules, revertUnapplied, sanitizeRules } from "./rules";
import { SCENARIO_MAP, blankEvidence } from "./scenarios";
import { tripleCap } from "./cities";
import { emptyExposure } from "./exposure";
import { emptyProtection } from "./types";
import type { CalcInput, ExposureFacts, ScenarioId } from "./types";

function spanOf(hire: string, leave: string) {
  const start = parseISODate(hire);
  const end = parseISODate(leave);
  if (!start || !end) throw new Error("日期无效");
  const span = calendarSpan(start, end);
  if (!span) throw new Error("离职早于入职");
  return span;
}

function baseInput(over: Partial<Omit<CalcInput, "exposure">> & { exposure?: Partial<ExposureFacts> } = {}): CalcInput {
  const rules = defaultRules();
  const preset = caseToInput(CASES.A, rules);
  return {
    ...preset,
    ...over,
    employee: { ...preset.employee, ...over.employee },
    evidence: { ...preset.evidence, ...over.evidence },
    protectedFlags: { ...preset.protectedFlags, ...over.protectedFlags },
    exposure: { ...emptyExposure(), ...over.exposure },
    city: over.city ?? preset.city,
  };
}

function must(input: CalcInput) {
  const result = calculate(input);
  if (!result.ok) throw new Error(result.message);
  return result;
}

describe("工龄与补偿月数", () => {
  it("同一天 N 为 0", () => {
    const span = spanOf("2024-03-01", "2024-03-01");
    expect(span).toEqual({ years: 0, months: 0, days: 0 });
    expect(compensationMonths(span)).toBe(0);
  });

  it("不满 6 个月算 0.5，正好 6 个月算 1", () => {
    expect(compensationMonths(spanOf("2024-01-01", "2024-06-30"))).toBe(0.5);
    expect(compensationMonths(spanOf("2024-01-15", "2024-07-14"))).toBe(0.5);
    expect(spanOf("2024-01-15", "2024-07-14")).toEqual({ years: 0, months: 5, days: 29 });
    expect(compensationMonths(spanOf("2024-01-01", "2024-07-01"))).toBe(1);
    expect(compensationMonths(spanOf("2024-01-15", "2024-07-15"))).toBe(1);
  });

  it("整年不加零头；8 年 3 个月是 8.5；8 年 6 个月是 9；15 天是 0.5", () => {
    expect(compensationMonths(spanOf("2016-01-01", "2024-01-01"))).toBe(8);
    expect(compensationMonths(spanOf("2018-01-01", "2026-04-01"))).toBe(8.5);
    expect(compensationMonths(spanOf("2016-01-01", "2024-07-01"))).toBe(9);
    expect(compensationMonths(spanOf("2024-01-01", "2024-01-16"))).toBe(0.5);
    expect(completedMonths(spanOf("2025-01-01", "2026-06-01"))).toBe(17);
  });
});

describe("封顶、代通知金、年假、双倍工资", () => {
  const rules = defaultRules();
  const shanghai = rules.cities.find((city) => city.id === "shanghai");
  if (!shanghai) throw new Error("缺少上海");

  it("上海 2025 参考月平均工资 12577，三倍线 37731", () => {
    expect(shanghai.monthlyAverage).toBe(12577);
    expect(shanghai.year).toBe(2025);
    expect(tripleCap(shanghai.monthlyAverage)).toBe(37731);
  });

  it("高于三倍才封顶；等于三倍不封顶，也不砍到 12 年", () => {
    const over = must(
      baseInput({
        employee: {
          ...CASES.B.employee,
          avgWage: 45000,
          hireDate: "2010-01-01",
          leaveDate: "2025-01-01",
        },
        scenarioId: "mutual",
        evidence: { agreement: true },
        city: shanghai,
      }),
    );
    expect(compensationMonths(spanOf("2010-01-01", "2025-01-01"))).toBe(15);
    expect(over.capped).toBe(true);
    expect(over.payableMonths).toBe(12);
    expect(over.wageBase).toBe(37731);
    expect(over.nAmount).toBe(452772);
    expect(over.formula).toContain("已触发三倍社平封顶");

    const equal = must(
      baseInput({
        employee: {
          ...CASES.A.employee,
          avgWage: 37731,
          lastMonthPay: 37731,
          monthlySalary: 37731,
          hireDate: "2010-01-01",
          leaveDate: "2025-01-01",
          contractSigned: true,
          unusedLeaveDays: 0,
        },
        scenarioId: "mutual",
        evidence: { agreement: true },
        city: shanghai,
      }),
    );
    expect(equal.capped).toBe(false);
    expect(equal.payableMonths).toBe(15);
    expect(equal.nAmount).toBe(565965);
    expect(equal.formula).not.toContain("已触发三倍社平封顶");
  });

  it("没超过三倍时，工龄 13 年不套 12 年上限", () => {
    const result = must(
      baseInput({
        employee: {
          ...CASES.A.employee,
          avgWage: 20000,
          lastMonthPay: 20000,
          monthlySalary: 20000,
          hireDate: "2013-01-01",
          leaveDate: "2026-01-01",
        },
        scenarioId: "non_renewal",
        evidence: { expiry: true, nonrenew_notice: true },
        city: shanghai,
      }),
    );
    expect(result.capped).toBe(false);
    expect(result.payableMonths).toBe(13);
    expect(result.nAmount).toBe(260000);
    expect(result.risk.total).toBe(260000);
  });

  it("代通知金用上月实发，不吃封顶；协商一致和第三十九条不加", () => {
    const art40 = must(
      baseInput({
        ...caseToInput(CASES.B, rules),
        evidence: {
          ...CASES.B.evidence,
          training: true,
          second_assessment: true,
          notice_30: false,
        },
        employee: { ...CASES.B.employee, avgWage: 50000, lastMonthPay: 50000, monthlySalary: 50000 },
      }),
    );
    expect(art40.illegal).toBe(false);
    expect(art40.capped).toBe(true);
    expect(art40.nAmount).toBe(roundYuan(37731 * 8.5));
    expect(art40.risk.plusOne).toBe(50000);
    expect(art40.risk.compensation).toBe(art40.nAmount);
    expect(art40.risk.total).toBe(roundYuan(art40.nAmount + 50000));

    const mutual = must(
      baseInput({
        scenarioId: "mutual",
        evidence: { agreement: true, notice_30: false },
        employee: { ...CASES.A.employee, avgWage: 18000, lastMonthPay: 18000 },
      }),
    );
    expect(mutual.risk.plusOne).toBe(0);
    expect(mutual.risk.compensation).toBe(9000);

    const probation = must(baseInput({ evidence: { ...CASES.A.evidence, offer_conditions: true } }));
    expect(probation.risk.plusOne).toBe(0);
    expect(probation.risk.compensation).toBe(0);
  });

  it("未休年假 = 月薪 ÷ 21.75 × 天数 × 200%，12000 不会被收成 1000 以内", () => {
    const result = must(
      baseInput({
        evidence: { ...CASES.A.evidence, offer_conditions: true },
        employee: {
          ...CASES.A.employee,
          monthlySalary: 18000,
          unusedLeaveDays: 5,
          avgWage: 12000,
          lastMonthPay: 12000,
        },
      }),
    );
    expect(result.risk.leave).toBe(8275.86);
    expect(result.risk.compensation).toBe(0);
    expect(result.capped).toBe(false);
    expect(result.nAmount).toBe(6000);

    const bonus = must(
      baseInput({
        employee: { ...CASES.A.employee, avgWage: 12000, lastMonthPay: 12000, monthlySalary: 12000 },
        evidence: { ...CASES.A.evidence, offer_conditions: true },
      }),
    );
    expect(bonus.wageBase).toBe(12000);
    expect(parseLooseNumber("12000")).toBe(12000);
    expect(parseLooseNumber("250000.5")).toBe(250000.5);
    expect(commitNumericDraft("12000", 1)).toBe(12000);
    expect(commitNumericDraft("12.", 88)).toBe(88);
    expect(commitNumericDraft("", 88)).toBe(88);
    expect(commitNumericDraft("1e5", 88)).toBe(88);
  });

  it("未签合同：满 1 个月才起算，差额最多 11 个月，且不封顶", () => {
    const short = must(
      baseInput({
        employee: { ...CASES.A.employee, contractSigned: false, hireDate: "2026-11-01", leaveDate: "2026-12-01" },
        evidence: { ...CASES.A.evidence, offer_conditions: true },
      }),
    );
    expect(short.tenure.completedMonths).toBe(1);
    expect(short.doubleWageMonths).toBe(0);
    expect(short.risk.doubleWage).toBe(0);

    const long = must(
      baseInput({
        employee: {
          ...CASES.A.employee,
          contractSigned: false,
          avgWage: 50000,
          hireDate: "2024-01-01",
          leaveDate: "2026-06-01",
          cityId: "shanghai",
        },
        evidence: { ...CASES.A.evidence, offer_conditions: true },
        city: shanghai,
      }),
    );
    expect(long.capped).toBe(true);
    expect(long.doubleWageMonths).toBe(11);
    expect(long.risk.doubleWage).toBe(550000);
    expect(long.riskLines.some((line) => line.label === "未签书面合同双倍工资差额风险")).toBe(true);
  });
});

describe("情形升级", () => {
  function scenario(id: ScenarioId, evidence: Record<string, boolean>, extra: Partial<CalcInput> = {}) {
    return must(
      baseInput({
        scenarioId: id,
        evidence: { ...blankEvidence(id), ...evidence },
        ...extra,
      }),
    );
  }

  it("不能胜任：培训和调岗都没有是 2N；有培训且二次考核通过路径则为 N 或 N+1", () => {
    const skipped = scenario("incompetent", {
      job_standard: true,
      first_assessment: true,
      training: false,
      transfer: false,
      second_assessment: true,
      dismissal_notice: true,
      notice_30: true,
      union_notice: true,
    });
    expect(skipped.illegal).toBe(true);
    expect(skipped.risk.compensation).toBe(18000);

    const done = scenario("incompetent", {
      job_standard: true,
      first_assessment: true,
      training: true,
      transfer: false,
      second_assessment: true,
      dismissal_notice: true,
      notice_30: true,
      union_notice: true,
    });
    expect(done.illegal).toBe(false);
    expect(done.risk.plusOne).toBe(0);
    expect(done.risk.compensation).toBe(9000);

    const plus = scenario("incompetent", {
      job_standard: true,
      first_assessment: true,
      transfer: true,
      second_assessment: true,
      dismissal_notice: true,
      notice_30: false,
      union_notice: true,
    });
    expect(plus.illegal).toBe(false);
    expect(plus.risk.plusOne).toBe(18000);
    expect(plus.risk.total).toBe(27000);
  });

  it("客观情况缺协商、裁员缺报告，都升为 2N", () => {
    const objective = scenario("objective", {
      objective_fact: true,
      consultation: false,
      consult_fail: true,
      dismissal_notice: true,
      notice_30: true,
      union_notice: true,
    });
    expect(objective.illegal).toBe(true);
    expect(objective.risk.plusOne).toBe(0);

    const layoff = scenario("layoff", {
      layoff_plan: true,
      explain_30: true,
      opinions: true,
      labor_report: false,
      priority: true,
      dismissal_notice: true,
      notice_30: false,
    });
    expect(layoff.illegal).toBe(true);
    expect(layoff.risk.compensation).toBe(18000);
  });

  it("主动辞职是 0，到期公司不续签是 N；缺证据则 2N", () => {
    const resign = scenario("resign", { resignation: true });
    expect(resign.illegal).toBe(false);
    expect(resign.risk.compensation).toBe(0);
    expect(resign.risk.total).toBe(0);

    const forced = scenario("resign", { resignation: false });
    expect(forced.illegal).toBe(true);
    expect(forced.risk.compensation).toBe(18000);

    const expiry = scenario("non_renewal", { expiry: true, nonrenew_notice: true });
    expect(expiry.illegal).toBe(false);
    expect(expiry.risk.plusOne).toBe(0);
    expect(expiry.risk.compensation).toBe(9000);
    expect(expiry.risk.total).toBe(9000);
  });

  it("通知工会：设为红线则缺了升 2N；关掉则只是琥珀色提醒", () => {
    const evidence = { ...CASES.A.evidence, offer_conditions: true, union_notice: false };
    const red = must(baseInput({ evidence, unionIsRedLine: true }));
    expect(red.illegal).toBe(true);
    const amber = must(baseInput({ evidence, unionIsRedLine: false }));
    expect(amber.illegal).toBe(false);
    expect(amber.tone).toBe("amber");
    expect(amber.risk.total).toBe(0);
  });

  it("特殊保护：除严重违纪外立即按触及禁令的 2N；严重违纪证据齐备仍为 0", () => {
    const blocked = must(
      baseInput({
        evidence: { ...CASES.A.evidence, offer_conditions: true },
        protectedFlags: { ...emptyProtection(), pregnancy: true },
      }),
    );
    expect(blocked.protectedBlocked).toBe(true);
    expect(blocked.illegal).toBe(true);
    expect(blocked.risk.compensation).toBe(18000);
    expect(blocked.compliant.compensation).toBe(9000);
    expect(blocked.warnings.some((item) => item.startsWith(PROTECTED_BAN_HEADLINE))).toBe(true);
    expect(blocked.warnings.some((item) => item.includes("继续履行劳动合同"))).toBe(true);

    const retired = must(
      baseInput({
        evidence: { ...CASES.A.evidence, offer_conditions: true },
        protectedFlags: { ...emptyProtection(), nearRetirement: true },
      }),
    );
    expect(retired.protectedBlocked).toBe(true);
    expect(retired.illegal).toBe(true);
    expect(retired.risk.compensation).toBe(18000);

    const observed = must(
      baseInput({
        evidence: { ...CASES.A.evidence, offer_conditions: true },
        protectedFlags: { ...emptyProtection(), occupational: true },
      }),
    );
    expect(observed.illegal).toBe(true);
    expect(observed.risk.compensation).toBe(18000);

    const misconduct = must(
      baseInput({
        scenarioId: "misconduct",
        evidence: {
          rules_democratic: true,
          rules_receipt: true,
          misconduct_facts: true,
          dismissal_notice: true,
          union_notice: true,
        },
        protectedFlags: { ...emptyProtection(), pregnancy: true },
      }),
    );
    expect(misconduct.protectedBlocked).toBe(false);
    expect(misconduct.illegal).toBe(false);
    expect(misconduct.risk.compensation).toBe(0);
  });
});

describe("演示案例 A / B / C 可复核数字", () => {
  const rules = defaultRules();

  it("案例 A 打开是 2N = 18000，勾上录用条件确认书后归零", () => {
    const opened = must(caseToInput(CASES.A, rules));
    expect(opened.illegal).toBe(true);
    expect(opened.tone).toBe("crimson");
    expect(opened.tenure.n).toBe(0.5);
    expect(opened.capped).toBe(false);
    expect(opened.risk.compensation).toBe(18000);
    expect(opened.risk.total).toBe(18000);
    expect(opened.compliant.total).toBe(0);
    expect(opened.saved).toBe(18000);

    const fixed = must(
      baseInput({
        ...caseToInput(CASES.A, rules),
        evidence: { ...CASES.A.evidence, offer_conditions: true },
      }),
    );
    expect(fixed.illegal).toBe(false);
    expect(fixed.tone).toBe("emerald");
    expect(fixed.risk.compensation).toBe(0);
    expect(fixed.risk.total).toBe(0);
    expect(fixed.compliant.total).toBe(0);
    expect(fixed.saved).toBe(0);
  });

  it("案例 B：上海三倍线低于 45000，2N 与合规 N+1 拉开差距", () => {
    const result = must(caseToInput(CASES.B, rules));
    expect(result.tenure.n).toBe(8.5);
    expect(result.capLine).toBe(37731);
    expect(result.capped).toBe(true);
    expect(result.wageBase).toBe(37731);
    expect(result.payableMonths).toBe(8.5);
    expect(result.nAmount).toBe(320713.5);
    expect(result.illegal).toBe(true);
    expect(result.risk.compensation).toBe(641427);
    expect(result.risk.plusOne).toBe(0);
    expect(result.risk.total).toBe(641427);
    expect(result.compliant.compensation).toBe(320713.5);
    expect(result.compliant.plusOne).toBe(45000);
    expect(result.compliant.total).toBe(365713.5);
    expect(result.saved).toBe(275713.5);
    expect(result.negotiation.label).toBe("N ~ N+1");
    expect(result.negotiation.low).toBe(320713.5);
    expect(result.negotiation.high).toBe(365713.5);
    expect(result.risk.total - result.compliant.total).toBe(275713.5);
  });

  it("案例 C：2N 36000 与 11 个月双倍工资 132000 叠加", () => {
    const result = must(caseToInput(CASES.C, rules));
    expect(result.capped).toBe(false);
    expect(result.tenure.n).toBe(1.5);
    expect(result.doubleWageMonths).toBe(11);
    expect(result.illegal).toBe(true);
    expect(result.risk.compensation).toBe(36000);
    expect(result.risk.doubleWage).toBe(132000);
    expect(result.risk.total).toBe(168000);
    expect(result.compliant.compensation).toBe(0);
    expect(result.compliant.doubleWage).toBe(132000);
    expect(result.compliant.total).toBe(132000);
    expect(result.saved).toBe(36000);
    expect(result.riskLines.map((line) => line.amount).reduce((a, b) => roundYuan(a + b), 0)).toBe(result.risk.total);
  });
});

describe("缴费加班与谈判情形", () => {
  it("未缴社保且有辞职信时，主动辞职从 0 改为 N，但不臆造补缴额", () => {
    const result = must(
      baseInput({
        scenarioId: "resign",
        evidence: { resignation: true },
        exposure: { socialMode: "unpaid" },
      }),
    );
    expect(result.illegal).toBe(false);
    expect(result.risk.compensation).toBe(9000);
    expect(result.backPay).toBe(0);
    expect(result.risk.total).toBe(9000);
    expect(result.verdictTitle).toContain("被迫解除");
  });

  it("没有辞职信时，未缴社保不把 2N 降成 N", () => {
    const result = must(
      baseInput({
        scenarioId: "resign",
        evidence: { resignation: false },
        exposure: { socialMode: "unpaid" },
      }),
    );
    expect(result.illegal).toBe(true);
    expect(result.risk.compensation).toBe(18000);
    expect(result.backPay).toBe(0);
  });

  it("只选未缴、不填差额时不增加补缴额", () => {
    const plain = must(baseInput({ scenarioId: "mutual", evidence: { agreement: true } }));
    const flagged = must(
      baseInput({
        scenarioId: "mutual",
        evidence: { agreement: true },
        exposure: { socialMode: "minimum" },
      }),
    );
    expect(flagged.backPay).toBe(0);
    expect(flagged.risk.compensation).toBe(plain.risk.compensation);
    expect(flagged.risk.total).toBe(plain.risk.total);
    expect(flagged.tone).toBe("amber");
  });

  it("填写差额后总额增加", () => {
    const result = must(
      baseInput({
        scenarioId: "mutual",
        evidence: { agreement: true },
        exposure: { socialGap: 3000, housingGap: 500 },
      }),
    );
    expect(result.backPay).toBe(3500);
    expect(result.risk.total).toBe(12500);
  });

  it("不定时工时不按标准工时直接计加班费", () => {
    const standard = must(
      baseInput({
        scenarioId: "mutual",
        evidence: { agreement: true },
        exposure: { weekdayHours: 8 },
      }),
    );
    const irregular = must(
      baseInput({
        scenarioId: "mutual",
        evidence: { agreement: true },
        exposure: { workTime: "irregular", weekdayHours: 8, weekdayAmount: 5000 },
      }),
    );
    expect(standard.backPay).toBeGreaterThan(0);
    expect(irregular.backPay).toBe(0);
    expect(irregular.strategyNotes.some((note) => note.includes("不定时"))).toBe(true);
  });
});

describe("规则与批量行", () => {
  it("放弃未生效修改回到已生效规则，而不是出厂 21.75", () => {
    const factory = defaultRules();
    const committed = { ...factory, payDays: 20.83, cities: factory.cities.map((city) => ({ ...city })) };
    const reverted = revertUnapplied(committed);
    expect(reverted.payDays).toBe(20.83);
    expect(reverted.payDays).not.toBe(factory.payDays);
    reverted.payDays = 99;
    expect(committed.payDays).toBe(20.83);
  });

  it("导入规则保留 12000 元月平均工资，不按分数上限裁掉", () => {
    const rules = sanitizeRules({
      payDays: 21.75,
      unionIsRedLine: false,
      negotiateLowExtra: 0.5,
      negotiateHighExtra: 1,
      cities: [{ id: "shanghai", monthlyAverage: 12000, year: 2024, basis: "手工", sourceNote: "测试" }],
    });
    const shanghai = rules.cities.find((city) => city.id === "shanghai");
    expect(shanghai?.monthlyAverage).toBe(12000);
    expect(rules.unionIsRedLine).toBe(false);
    expect(rules.negotiateLowExtra).toBe(0.5);
    expect(rules.cities.length).toBeGreaterThan(8);
    expect(rules.cities.find((city) => city.id === "beijing")?.monthlyAverage).toBe(12116);
  });

  it("内置城市覆盖大陆省级行政区与地级市，旧名单升级后保留用户改过的数字", () => {
    const mainland = CITY_PRESETS.filter((city) => city.wageScope !== "inapplicable");
    const provinces = new Set(mainland.map((city) => city.province));
    expect(mainland.length).toBe(337);
    expect(new Set(CITY_PRESETS.map((city) => city.id)).size).toBe(CITY_PRESETS.length);
    expect(provinces.size).toBe(31);
    expect(PREFECTURES.reduce((sum, group) => sum + group.names.length, 0)).toBe(333);
    expect(PROVINCE_WAGES).toHaveLength(27);
    expect(CITY_PRESETS.filter((city) => city.wageScope === "inapplicable").map((city) => city.name).sort()).toEqual(["台湾", "澳门", "香港"]);
    const locked: Record<string, number> = {
      beijing: 12116,
      shanghai: 12577,
      shenzhen: 15947.25,
      guangzhou: 13899.17,
      hangzhou: 14484.75,
      chengdu: 10989.5,
      wuhan: 12024.08,
      nanjing: 13364.5,
    };
    for (const [id, wage] of Object.entries(locked)) {
      expect(CITY_PRESETS.find((city) => city.id === id)?.monthlyAverage).toBe(wage);
    }
    expect(CITY_PRESETS.find((city) => city.id === "nanjing")?.year).toBe(2024);
    expect(CITY_PRESETS.find((city) => city.name === "石家庄")?.sourceNote.startsWith(PROVINCE_PROXY_MARK)).toBe(true);
    expect(CITY_PRESETS.find((city) => city.id === "shenzhen")?.sourceNote.includes(PROVINCE_PROXY_MARK)).toBe(false);
    const upgraded = sanitizeRules({
      payDays: 21.75,
      unionIsRedLine: true,
      negotiateLowExtra: 0,
      negotiateHighExtra: 1,
      cities: [{ id: "shanghai", name: "上海", year: 2024, monthlyAverage: 12000, basis: "手工", sourceNote: "用户改过" }],
    });
    expect(upgraded.cities.length).toBe(CITY_PRESETS.length);
    expect(upgraded.cities.find((city) => city.id === "shanghai")?.monthlyAverage).toBe(12000);
    expect(upgraded.cities.find((city) => city.id === "shenzhen")?.monthlyAverage).toBe(15947.25);
    expect(upgraded.cities.some((city) => city.name === "拉萨")).toBe(true);
  });

  it("免责声明和禁令原文在最前，批量列含四项法定保护", () => {
    expect(DISCLAIMER.startsWith(DISCLAIMER_SENTENCE)).toBe(true);
    expect(PROTECTED_BAN_TEXT.startsWith(PROTECTED_BAN_HEADLINE)).toBe(true);
    expect(PROTECTED_BAN_HEADLINE).toBe("🚫 触碰法定禁止解除红线！强行辞退不仅面临 2N 违法赔偿，员工还可主张继续履行合同并补发仲裁期间工资！");
    const labels = BATCH_FIELDS.map((field) => field.label);
    expect(labels).toContain("孕期 / 产期 / 哺乳期（三期女职工）");
    expect(labels).toContain("法定医疗期内");
    expect(labels).toContain("工伤停工留薪期或 1–4 级伤残");
    expect(labels).toContain("在本单位连续工作满 15 年且距法定退休年龄不足 5 年");
    const retirement = labels.indexOf("在本单位连续工作满 15 年且距法定退休年龄不足 5 年");
    const observed = labels.indexOf("疑似职业病诊断或医学观察期（附加开关）");
    expect(SCENARIO_MAP.medical.summary).toContain(MEDICAL_AID_NOTE);
    expect(settlementAdvice("N ~ N+1")).toBe("建议以 N ~ N+1 协商一致并签署《解除协议与结算确认书》");
    expect(retirement).toBeGreaterThan(labels.indexOf("工伤停工留薪期或 1–4 级伤残"));
    expect(observed).toBeGreaterThan(retirement);
    const [header, ...body] = templateRows();
    expect(header).toHaveLength(BATCH_FIELDS.length);
    expect(body.every((row) => row.length === header.length)).toBe(true);
  });

  it("列映射预览列出每一行，不截成样本", () => {
    const [header, ...body] = templateRows();
    const extra = Array.from({ length: 40 }, (_, index) => {
      const row = [...body[0]];
      row[0] = `案例${index + 10}`;
      row[4] = String(12000 + index);
      return row;
    });
    const rows = [...body, ...extra];
    const mapping = guessMapping(header);
    const preview = mapAllRows(rows, header, mapping, defaultRules());
    expect(preview).toHaveLength(rows.length);
    expect(preview[0].draft?.avgWage).toBe(18000);
    expect(preview[preview.length - 1].draft?.avgWage).toBe(12000 + 39);
    expect(preview.every((row) => row.rowNumber > 1)).toBe(true);
  });

  it("筛选不删除原表", () => {
    const rows = [
      { ...caseDraft("甲"), name: "案例甲" },
      { ...caseDraft("乙"), name: "案例乙" },
    ];
    const filtered = filterDrafts(rows, "甲");
    expect(filtered).toHaveLength(1);
    expect(rows).toHaveLength(2);
    expect(filterDrafts(rows, "没有这个人")).toHaveLength(0);
    expect(filterDrafts(rows, "案例")).toHaveLength(2);
    expect(rows[0].name).toBe("案例甲");
    expect(rows[1].avgWage).toBe(18000);
  });
});

function caseDraft(name: string) {
  return {
    id: name,
    name,
    cityId: "shanghai",
    hireDate: "2026-09-01",
    leaveDate: "2026-12-01",
    avgWage: 18000,
    lastMonthPay: 18000,
    monthlySalary: 18000,
    unusedLeaveDays: 0,
    scenarioId: "probation" as const,
    contractSigned: true,
    notice30: false,
    evidenceComplete: false,
    protectedFlags: emptyProtection(),
  };
}
