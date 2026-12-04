import { describe, expect, it } from "vitest";
import { createEmptyMaster } from "./defaults";
import { buildPayrollDraft, missingLockedMonths, proratedBase, rowsForExport, settlementGapNotes, taxOnAnnual } from "./payroll";
import { formatSalary } from "./salary";
import { createDemoStore, createStore } from "../store/store";
import { findByEmpId } from "./queries";

describe("月度算薪", () => {
  it("累计预扣与已录入扣除和税率一致，并标明汇算差异", () => {
    const master = createEmptyMaster();
    master.legal_entities = [{ legal_entity_id: "LE-T", legal_entity_name: "测试主体" }];
    master.departments = [{ dept_id: "D01", name: "测试部", parent_dept_id: null, manager_emp_id: null, hc_plan: 2, legal_entity_id: "LE-T" }];
    master.positions = [{ position_id: "P1", name: "专员", sequence: "专业", job_level: "P3", dept_id: "D01" }];
    master.employees = [{
      emp_id: "E10001",
      candidate_id: null,
      name: "测薪",
      legal_entity_id: "LE-T",
      legal_entity_name: "测试主体",
      dept_id: "D01",
      position_id: "P1",
      job_level: "P3",
      manager_emp_id: null,
      status: "active",
      employment_type: "劳动合同制",
      hire_date: "2020-01-01",
      planned_onboard_date: null,
      probation_end_date: null,
      regular_date: "2020-04-01",
      leave_date: null,
      leave_type: null,
      leave_risk_case_id: null,
      social_city_code: "EX-CW",
      declared_si_base: 10000,
      declared_hf_base: 10000,
      monthly_salary: 10000,
      pay_months: 12,
      contract_written_signed: true,
      contract_sign_date: "2020-01-01",
      contract_type: "fixed",
      contract_term_count: 1,
      contract_start: "2020-01-01",
      contract_end: "2028-01-01",
      seniority_start: "2020-01-01",
      hc_occupied: true,
      protection: { pregnancy: false, maternity: false, lactation: false, medical_period: false, work_injury: false, long_service_near_retire: false },
      performance_grade: null,
      performance_coef: null,
      nine_box: null,
      annual_bonus_planned: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    }];
    expect(taxOnAnnual(3250, master.rules_global.tax_brackets.comprehensive_annual)).toBe(97.5);
    const draft = buildPayrollDraft(master, "2026-01");
    expect(draft.lines).toHaveLength(1);
    const line = draft.lines[0];
    expect(line.base_pay).toBe(10000);
    expect(line.ee_si_hf).toBe(1750);
    expect(line.ytd_taxable_income).toBe(3250);
    expect(line.tax_withheld).toBe(97.5);
    expect(line.net_pay).toBe(8152.5);
    expect(settlementGapNotes().some((item) => item.includes("年终奖"))).toBe(true);
    expect(settlementGapNotes().some((item) => item.includes("个人养老金"))).toBe(true);
    const withParts = buildPayrollDraft(master, "2026-01", undefined, {
      E10001: { children: 1000, education: 400, personal_pension: 100 },
    });
    expect(withParts.lines[0].special_additional).toBe(1400);
    expect(withParts.lines[0].ytd_taxable_income).toBe(1750);
    expect(withParts.lines[0].tax_withheld).toBe(52.5);
    const reverse = buildPayrollDraft(master, "2026-01", undefined, { E10001: { absence_days: 2 } }, { method: "reverse", scheduledDays: 22 });
    expect(reverse.lines[0].pay_method).toBe("reverse");
    expect(reverse.lines[0].base_pay).toBe(9090.91);
  });

  it("月中入职按日历占比折算，待入职和未填月薪不进发薪", () => {
    const master = createEmptyMaster();
    master.employees = [{
      emp_id: "E10002",
      candidate_id: null,
      name: "月中",
      legal_entity_id: "LE-T",
      legal_entity_name: "测试主体",
      dept_id: "D01",
      position_id: "P1",
      job_level: "P3",
      manager_emp_id: null,
      status: "active",
      employment_type: "劳动合同制",
      hire_date: "2026-12-16",
      planned_onboard_date: null,
      probation_end_date: null,
      regular_date: null,
      leave_date: null,
      leave_type: null,
      leave_risk_case_id: null,
      social_city_code: "EX-CW",
      declared_si_base: null,
      declared_hf_base: null,
      monthly_salary: 31000,
      pay_months: 12,
      contract_written_signed: true,
      contract_sign_date: null,
      contract_type: "fixed",
      contract_term_count: 1,
      contract_start: null,
      contract_end: null,
      seniority_start: null,
      hc_occupied: true,
      protection: { pregnancy: false, maternity: false, lactation: false, medical_period: false, work_injury: false, long_service_near_retire: false },
      performance_grade: null,
      performance_coef: null,
      nine_box: null,
      annual_bonus_planned: null,
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
    }, {
      emp_id: "E10003",
      candidate_id: null,
      name: "待入职",
      legal_entity_id: "LE-T",
      legal_entity_name: "测试主体",
      dept_id: "D01",
      position_id: "P1",
      job_level: "P3",
      manager_emp_id: null,
      status: "pending_onboard",
      employment_type: "劳动合同制",
      hire_date: null,
      planned_onboard_date: "2026-12-20",
      probation_end_date: null,
      regular_date: null,
      leave_date: null,
      leave_type: null,
      leave_risk_case_id: null,
      social_city_code: "EX-CW",
      declared_si_base: null,
      declared_hf_base: null,
      monthly_salary: null,
      pay_months: 12,
      contract_written_signed: false,
      contract_sign_date: null,
      contract_type: "none",
      contract_term_count: 0,
      contract_start: null,
      contract_end: null,
      seniority_start: null,
      hc_occupied: true,
      protection: { pregnancy: false, maternity: false, lactation: false, medical_period: false, work_injury: false, long_service_near_retire: false },
      performance_grade: null,
      performance_coef: null,
      nine_box: null,
      annual_bonus_planned: null,
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
    }];
    expect(proratedBase(master, "E10002", "2026-12", 31000, "2026-12-16", null)).toBe(16000);
    const draft = buildPayrollDraft(master, "2026-12");
    expect(draft.lines.map((line) => line.emp_id)).toEqual(["E10002"]);
    expect(draft.lines[0].base_pay).toBe(16000);
    expect(draft.skipped.some((item) => item.emp_id === "E10003")).toBe(false);
    expect(draft.lines.some((line) => line.emp_id === "E10003")).toBe(false);
  });

  it("锁定后改花名册月薪不改已锁月份", async () => {
    const store = createDemoStore(() => new Date("2026-12-03T00:00:00.000Z"));
    const before = (await store.loadMaster()).monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11");
    await store.commitDraft({
      event_type: "payroll_batch_save",
      status: "confirmed",
      source: "payroll-desk",
      payload: {
        rows: [{ period: "2026-12", emp_id: "E00001", gross_pay: 21600, net_pay: 16000, legal_entity_id: "LE-CW", social_city_code: "EX-CW", employer_cost: 7000, si_base: 21600, hf_base: 21600, tax_withheld: 100, ee_si_hf: 3000 }],
      },
    });
    await store.commitDraft({
      event_type: "payroll_lock_period",
      status: "confirmed",
      source: "payroll-desk",
      payload: { period: "2026-12", legal_entity_id: "LE-CW" },
    });
    await store.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00001",
      effective_date: "2026-12-01",
      payload: { monthly_salary: 30000 },
    });
    await store.commitDraft({
      event_type: "payroll_batch_save",
      status: "confirmed",
      source: "payroll-sandbox",
      payload: { rows: [{ period: "2026-11", emp_id: "E00003", gross_pay: 1, net_pay: 1 }] },
    });
    const after = await store.loadMaster();
    expect(after.monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11")).toEqual(before);
    expect(after.monthly_payroll.find((row) => row.emp_id === "E00001" && row.period === "2026-12")?.gross_pay).toBe(21600);
    expect(after.monthly_payroll.find((row) => row.emp_id === "E00001" && row.period === "2026-12")?.status).toBe("locked");
    expect(findByEmpId(after, "E00001")?.monthly_salary).toBe(30000);
    expect(formatSalary(null)).toBe("—");
  });

  it("导入 1 到 12 个月历史工资后直接锁定，且不覆盖已锁定月份", async () => {
    const store = createDemoStore(() => new Date("2026-12-03T00:00:00.000Z"));
    const before = (await store.loadMaster()).monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11");
    const result = await store.commitDraft({
      event_type: "payroll_import_history",
      status: "confirmed",
      source: "payroll-desk",
      payload: {
        rows: [
          { period: "2026-08", emp_id: "E00001", gross_pay: 20000, net_pay: 15000, legal_entity_id: "LE-CW" },
          { period: "2026-11", emp_id: "E00003", gross_pay: 1, net_pay: 1 },
        ],
      },
    });
    const after = await store.loadMaster();
    expect(result.message).toContain("已锁定");
    expect(after.monthly_payroll.find((row) => row.emp_id === "E00001" && row.period === "2026-08")?.status).toBe("locked");
    expect(after.monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11")).toEqual(before);
  });

  it("生效日在账期之后的调薪，不得进入该账期未锁试算", () => {
    const master = createEmptyMaster();
    master.employees = [{
      emp_id: "E10004",
      candidate_id: null,
      name: "分段",
      legal_entity_id: "LE-T",
      legal_entity_name: "测试主体",
      dept_id: "D01",
      position_id: "P1",
      job_level: "P3",
      manager_emp_id: null,
      status: "active",
      employment_type: "劳动合同制",
      hire_date: "2020-01-01",
      planned_onboard_date: null,
      probation_end_date: null,
      regular_date: null,
      leave_date: null,
      leave_type: null,
      leave_risk_case_id: null,
      social_city_code: "EX-CW",
      declared_si_base: 10500,
      declared_hf_base: 10500,
      monthly_salary: 10000,
      pay_months: 12,
      contract_written_signed: true,
      contract_sign_date: null,
      contract_type: "fixed",
      contract_term_count: 1,
      contract_start: null,
      contract_end: null,
      seniority_start: null,
      hc_occupied: true,
      protection: { pregnancy: false, maternity: false, lactation: false, medical_period: false, work_injury: false, long_service_near_retire: false },
      performance_grade: null,
      performance_coef: null,
      nine_box: null,
      annual_bonus_planned: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
    }];
    master.salary_history = [
      {
        history_id: "H1", emp_id: "E10004", effective_date: "2020-01-01", change_type: "hire",
        dept_id: "D01", position_id: "P1", job_level: "P3", manager_emp_id: null,
        monthly_salary: 10500, legal_entity_id: "LE-T", social_city_code: "EX-CW", reason: "入职", created_at: "2020-01-01T00:00:00.000Z",
      },
      {
        history_id: "H2", emp_id: "E10004", effective_date: "2026-12-01", change_type: "salary",
        dept_id: "D01", position_id: "P1", job_level: "P3", manager_emp_id: null,
        monthly_salary: 10000, legal_entity_id: "LE-T", social_city_code: "EX-CW", reason: "调薪", created_at: "2026-12-01T00:00:00.000Z",
      },
    ];
    const january = buildPayrollDraft(master, "2026-01", undefined, undefined, { method: "reverse", scheduledDays: 22 });
    const november = buildPayrollDraft(master, "2026-11", undefined, { E10004: { absence_days: 2 } }, { method: "reverse", scheduledDays: 22 });
    const december = buildPayrollDraft(master, "2026-12", undefined, { E10004: { absence_days: 2 } }, { method: "reverse", scheduledDays: 22 });
    expect(january.lines[0].gross_pay).toBe(10500);
    expect(november.lines[0].base_pay).toBe(9545.45);
    expect(december.lines[0].base_pay).toBe(9090.91);
    expect(missingLockedMonths(master, "2026-12")).toHaveLength(11);
  });

  it("导出包含已锁定人员", () => {
    const master = createEmptyMaster();
    master.employees = [{
      emp_id: "E00003", candidate_id: null, name: "林知夏", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D02", position_id: "P1", job_level: "P5", manager_emp_id: null, status: "active", employment_type: "劳动合同制",
      hire_date: "2024-03-01", planned_onboard_date: null, probation_end_date: null, regular_date: null, leave_date: null,
      leave_type: null, leave_risk_case_id: null, social_city_code: "EX-CW", declared_si_base: 14880, declared_hf_base: 14880,
      monthly_salary: 14880, pay_months: 12, contract_written_signed: true, contract_sign_date: null, contract_type: "fixed",
      contract_term_count: 1, contract_start: null, contract_end: null, seniority_start: null, hc_occupied: true,
      protection: { pregnancy: false, maternity: false, lactation: false, medical_period: false, work_injury: false, long_service_near_retire: false },
      performance_grade: null, performance_coef: null, nine_box: null, annual_bonus_planned: null,
      created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z",
    }];
    master.monthly_payroll = [{
      period: "2026-11", emp_id: "E00003", legal_entity_id: "LE-CW", status: "locked", social_city_code: "EX-CW",
      gross_pay: 14880, net_pay: 11640, si_base: 14880, hf_base: 14880, employer_cost: 5000, locked_at: "2026-11-30T00:00:00.000Z",
    }];
    const draft = buildPayrollDraft(master, "2026-11");
    expect(draft.lines.some((line) => line.emp_id === "E00003")).toBe(false);
    const exported = rowsForExport(master, "2026-11", "", draft.lines);
    expect(exported.some((line) => line.emp_id === "E00003" && line.gross_pay === 14880)).toBe(true);
  });

  it("履历为空时从花名册保存调薪，生效日前仍用原来的月薪", async () => {
    const master = createEmptyMaster();
    master.employees = [{
      emp_id: "E10012",
      candidate_id: null,
      name: "冯见鹿",
      legal_entity_id: "LE-T",
      legal_entity_name: "测试主体",
      dept_id: "D01",
      position_id: "P1",
      job_level: "P4",
      manager_emp_id: null,
      status: "active",
      employment_type: "劳动合同制",
      hire_date: "2023-11-01",
      planned_onboard_date: null,
      probation_end_date: null,
      regular_date: "2024-05-01",
      leave_date: null,
      leave_type: null,
      leave_risk_case_id: null,
      social_city_code: "EX-CW",
      declared_si_base: 10500,
      declared_hf_base: 10500,
      monthly_salary: 10500,
      pay_months: 12,
      contract_written_signed: true,
      contract_sign_date: null,
      contract_type: "fixed",
      contract_term_count: 1,
      contract_start: null,
      contract_end: null,
      seniority_start: null,
      hc_occupied: true,
      protection: { pregnancy: false, maternity: false, lactation: false, medical_period: false, work_injury: false, long_service_near_retire: false },
      performance_grade: null,
      performance_coef: null,
      nine_box: null,
      annual_bonus_planned: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    }];
    expect(master.salary_history).toEqual([]);
    const store = createStore({ mode: "demo", initial: master, persistence: null, now: () => new Date("2026-12-03T00:00:00.000Z") });
    await store.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E10012",
      effective_date: "2026-12-01",
      payload: { monthly_salary: 10000 },
    });
    const after = await store.loadMaster();
    const history = after.salary_history.filter((row) => row.emp_id === "E10012");
    expect(history.map((row) => [row.effective_date, row.monthly_salary])).toEqual([
      ["2023-11-01", 10500],
      ["2026-12-01", 10000],
    ]);
    const january = buildPayrollDraft(after, "2026-01", undefined, undefined, { method: "reverse", scheduledDays: 22 });
    const november = buildPayrollDraft(after, "2026-11", undefined, { E10012: { absence_days: 2 } }, { method: "reverse", scheduledDays: 22 });
    const december = buildPayrollDraft(after, "2026-12", undefined, { E10012: { absence_days: 2 } }, { method: "reverse", scheduledDays: 22 });
    expect(january.lines[0].gross_pay).toBe(10500);
    expect(november.lines[0].gross_pay).toBe(9545.45);
    expect(december.lines[0].gross_pay).toBe(9090.91);
  });
});
