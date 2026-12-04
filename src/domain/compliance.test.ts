import { describe, expect, it } from "vitest";
import { complianceLights } from "./compliance";
import { springTripleDates } from "./defaults";
import { emptyProtection } from "./defaults";
import type { Employee } from "./types";

const AS_OF = "2026-12-03";

function person(partial: Partial<Employee>): Employee {
  return {
    emp_id: "E00999",
    candidate_id: null,
    name: "测例",
    legal_entity_id: "LE-CW",
    legal_entity_name: "澄湾咨询服务有限公司",
    dept_id: "D01",
    position_id: "POS-CON",
    job_level: "P5",
    manager_emp_id: null,
    status: "active",
    employment_type: "劳动合同制",
    hire_date: "2024-01-01",
    planned_onboard_date: null,
    probation_end_date: null,
    regular_date: "2024-04-01",
    leave_date: null,
    leave_type: null,
    leave_risk_case_id: null,
    social_city_code: "EX-CW",
    declared_si_base: null,
    declared_hf_base: null,
    monthly_salary: 10000,
    pay_months: 12,
    contract_written_signed: true,
    contract_sign_date: "2024-01-01",
    contract_type: "fixed",
    contract_term_count: 1,
    contract_start: "2024-01-01",
    contract_end: "2028-01-01",
    seniority_start: "2024-01-01",
    hc_occupied: true,
    protection: emptyProtection(),
    performance_grade: null,
    performance_coef: null,
    nine_box: null,
    annual_bonus_planned: null,
    created_at: AS_OF,
    updated_at: AS_OF,
    ...partial,
  };
}

describe("合规预警", () => {
  it("未签合同：满 15 天不亮，超过 15 天黄灯，满 30 天红灯", () => {
    const day15 = complianceLights(person({ contract_written_signed: false, contract_type: "none", hire_date: "2026-11-18" }), AS_OF);
    const day16 = complianceLights(person({ contract_written_signed: false, contract_type: "none", hire_date: "2026-11-17" }), AS_OF);
    const day29 = complianceLights(person({ contract_written_signed: false, contract_type: "none", hire_date: "2026-11-04" }), AS_OF);
    const day30 = complianceLights(person({ contract_written_signed: false, contract_type: "none", hire_date: "2026-11-03" }), AS_OF);
    expect(day15.some((light) => light.code === "contract_unsigned")).toBe(false);
    expect(day16.find((light) => light.code === "contract_unsigned")?.level).toBe("yellow");
    expect(day29.find((light) => light.code === "contract_unsigned")?.level).toBe("yellow");
    const red = day30.find((light) => light.code === "contract_unsigned");
    expect(red?.level).toBe("red");
    expect(red?.message).toContain("双倍工资差额风险");
  });

  it("到期前 45 天提醒，第 46 天不提醒", () => {
    const within = complianceLights(person({ contract_end: "2027-01-17" }), AS_OF);
    const edge = complianceLights(person({ contract_end: "2027-01-17" }), "2026-12-03");
    const day45 = complianceLights(person({ contract_end: "2027-01-17" }), "2026-12-03");
    const day46 = complianceLights(person({ contract_end: "2027-01-19" }), AS_OF);
    expect(daysNote(within)).toBe(true);
    expect(day45.some((light) => light.code === "contract_renewal")).toBe(true);
    expect(edge.some((light) => light.code === "contract_renewal")).toBe(true);
    expect(day46.some((light) => light.code === "contract_renewal")).toBe(false);
  });

  it("固定期限签满 2 次，或连续工龄满 10 年，提示须签无固定期限", () => {
    const twice = complianceLights(person({ contract_term_count: 2, contract_end: "2027-08-01" }), AS_OF);
    const once = complianceLights(person({ contract_term_count: 1, contract_end: "2027-08-01", seniority_start: "2017-12-04" }), AS_OF);
    const ten = complianceLights(person({ contract_term_count: 1, contract_end: "2027-08-01", seniority_start: "2016-12-03" }), AS_OF);
    const almost = complianceLights(person({ contract_term_count: 1, contract_end: "2027-08-01", seniority_start: "2016-12-04" }), AS_OF);
    expect(twice.find((light) => light.code === "open_ended_required")?.message).toContain("本次续签须签无固定期限合同");
    expect(once.some((light) => light.code === "open_ended_required")).toBe(false);
    expect(ten.some((light) => light.code === "open_ended_required")).toBe(true);
    expect(almost.some((light) => light.code === "open_ended_required")).toBe(false);
  });

  it("试用期距转正不超过 15 天才提醒", () => {
    const due = complianceLights(person({ status: "probation", probation_end_date: "2026-12-18", regular_date: null }), AS_OF);
    const later = complianceLights(person({ status: "probation", probation_end_date: "2026-12-19", regular_date: null }), AS_OF);
    expect(due.find((light) => light.code === "probation_due")?.message).toContain("不替代多账号评审");
    expect(later.some((light) => light.code === "probation_due")).toBe(false);
  });

  it("春节三薪默认不是 4 天，与已验收核对器同为除夕至初四", () => {
    expect(springTripleDates(2026)).toEqual(["2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20"]);
    expect(springTripleDates(2027)).toEqual(["2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"]);
    expect(springTripleDates(2027)).toHaveLength(5);
  });
});

function daysNote(lights: ReturnType<typeof complianceLights>): boolean {
  return lights.some((light) => light.code === "contract_renewal");
}
