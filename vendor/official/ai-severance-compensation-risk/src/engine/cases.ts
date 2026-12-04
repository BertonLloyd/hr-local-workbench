import { blankEvidence } from "./scenarios";
import { findCity } from "./rules";
import { emptyExposure } from "./exposure";
import { emptyProtection } from "./types";
import type { CalcInput, EmployeeInput, ProtectedFlags, Rules, ScenarioId } from "./types";

export type CaseId = "A" | "B" | "C";

export interface CasePreset {
  id: CaseId;
  title: string;
  subtitle: string;
  employee: EmployeeInput;
  scenarioId: ScenarioId;
  evidence: Record<string, boolean>;
  protectedFlags: ProtectedFlags;
}

function evidence(scenarioId: ScenarioId, checked: Record<string, boolean>): Record<string, boolean> {
  return { ...blankEvidence(scenarioId), ...checked };
}

export const CASES: Record<CaseId, CasePreset> = {
  A: {
    id: "A",
    title: "试用期辞退未签录用条件确认书（月薪 18,000）",
    subtitle: "案例甲 · 上海 · 打开即为 2N。勾上缺失的录用条件确认书后，违法解除金额归零。",
    employee: {
      name: "案例甲",
      cityId: "shanghai",
      hireDate: "2026-09-01",
      leaveDate: "2026-12-01",
      avgWage: 18000,
      lastMonthPay: 18000,
      monthlySalary: 18000,
      unusedLeaveDays: 0,
      contractSigned: true,
    },
    scenarioId: "probation",
    evidence: evidence("probation", {
      offer_conditions: false,
      probation_assessment: true,
      dismissal_notice: true,
      union_notice: true,
    }),
    protectedFlags: emptyProtection(),
  },
  B: {
    id: "B",
    title: "高薪老员工不胜任跳步辞退（工龄 8.5 年，月薪 45,000）",
    subtitle: "案例乙 · 上海 · 月薪高于 2025 年三倍参考线，培训和调岗都没做。",
    employee: {
      name: "案例乙",
      cityId: "shanghai",
      hireDate: "2018-01-01",
      leaveDate: "2026-04-01",
      avgWage: 45000,
      lastMonthPay: 45000,
      monthlySalary: 45000,
      unusedLeaveDays: 0,
      contractSigned: true,
    },
    scenarioId: "incompetent",
    evidence: evidence("incompetent", {
      job_standard: true,
      first_assessment: true,
      training: false,
      transfer: false,
      second_assessment: false,
      dismissal_notice: true,
      notice_30: false,
      union_notice: true,
    }),
    protectedFlags: emptyProtection(),
  },
  C: {
    id: "C",
    title: "未签合同且严重违纪缺少签收制度",
    subtitle: "案例丙 · 成都 · 证据不足的 2N 与最多 11 个月双倍工资差额叠在一起。",
    employee: {
      name: "案例丙",
      cityId: "chengdu",
      hireDate: "2025-01-01",
      leaveDate: "2026-06-01",
      avgWage: 12000,
      lastMonthPay: 12000,
      monthlySalary: 12000,
      unusedLeaveDays: 0,
      contractSigned: false,
    },
    scenarioId: "misconduct",
    evidence: evidence("misconduct", {
      rules_democratic: true,
      rules_receipt: false,
      misconduct_facts: false,
      dismissal_notice: true,
      union_notice: true,
    }),
    protectedFlags: emptyProtection(),
  },
};

export const CASE_LIST: CasePreset[] = [CASES.A, CASES.B, CASES.C];

export function caseToInput(preset: CasePreset, rules: Rules): CalcInput {
  return {
    employee: { ...preset.employee },
    scenarioId: preset.scenarioId,
    evidence: { ...preset.evidence },
    protectedFlags: { ...preset.protectedFlags },
    exposure: emptyExposure(),
    city: findCity(rules, preset.employee.cityId),
    payDays: rules.payDays,
    unionIsRedLine: rules.unionIsRedLine,
    negotiateLowExtra: rules.negotiateLowExtra,
    negotiateHighExtra: rules.negotiateHighExtra,
  };
}
