import { describe, expect, it } from "vitest";
import { createDemoMaster } from "../demo/seed";
import { bootPayload, eventsFromSnapshot } from "../embed/masterBridge";
import { createDemoStore, createStore } from "../store/store";
import { createEmptyMaster } from "./defaults";
import { buildMigrationPack, readMigrationPack } from "./migrate";
import { annualLeave, medicalTerm, statutoryBaseDays } from "./phase3";
import { buildPayrollDraft } from "./payroll";
import { findByEmpId, listPayrollPopulation } from "./queries";

describe("假勤调薪与招聘对接", () => {
  it("年假按累计工龄和入职当年折算", () => {
    expect(statutoryBaseDays("2026-06-01", "2026-12-31")).toBe(0);
    expect(statutoryBaseDays("2014-03-01", "2026-12-31")).toBe(10);
    const master = createEmptyMaster();
    const hiredThisYear = {
      emp_id: "E1", candidate_id: null, name: "当年", legal_entity_id: "LE", legal_entity_name: "主体",
      dept_id: "D", position_id: "P", job_level: "P5", manager_emp_id: null, status: "active" as const,
      employment_type: "劳动合同制", hire_date: "2026-07-01", first_work_date: "2010-01-01",
      planned_onboard_date: null, probation_end_date: null, regular_date: null, leave_date: null,
      leave_type: null, leave_risk_case_id: null, social_city_code: "EX-CW", declared_si_base: null,
      declared_hf_base: null, monthly_salary: 10000, pay_months: 12, contract_written_signed: true,
      contract_sign_date: null, contract_type: "fixed" as const, contract_term_count: 1, contract_start: null,
      contract_end: null, seniority_start: null, hc_occupied: true,
      protection: { pregnancy: false, maternity: false, lactation: false, medical_period: false, work_injury: false, long_service_near_retire: false },
      performance_grade: null, performance_coef: null, nine_box: null, annual_bonus_planned: null,
      created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z",
    };
    const view = annualLeave(hiredThisYear, master, 2026);
    const remainingDays = 184;
    expect(view.base).toBe(10);
    expect(view.prorated).toBe(Math.floor((remainingDays / 365) * 10));
    expect(view.remaining).toBe(view.prorated);
    expect(medicalTerm(12, 4)).toEqual({ months: 6, cycleMonths: 12 });
    expect(medicalTerm(8, 3)).toEqual({ months: 3, cycleMonths: 6 });
    expect(medicalTerm(22, 20)).toEqual({ months: 24, cycleMonths: 30 });
  });

  it("批量调薪走花名册路径，生效日前仍用原月薪", async () => {
    const master = createEmptyMaster();
    master.employees = [{
      emp_id: "E10012", candidate_id: null, name: "批量", legal_entity_id: "LE-T", legal_entity_name: "测试主体",
      dept_id: "D01", position_id: "P1", job_level: "P4", manager_emp_id: null, status: "active",
      employment_type: "劳动合同制", hire_date: "2023-11-01", planned_onboard_date: null, probation_end_date: null,
      regular_date: null, leave_date: null, leave_type: null, leave_risk_case_id: null, social_city_code: "EX-CW",
      declared_si_base: 10500, declared_hf_base: 10500, monthly_salary: 10500, pay_months: 12,
      contract_written_signed: true, contract_sign_date: null, contract_type: "fixed", contract_term_count: 1,
      contract_start: null, contract_end: null, seniority_start: null, hc_occupied: true,
      protection: { pregnancy: false, maternity: false, lactation: false, medical_period: false, work_injury: false, long_service_near_retire: false },
      performance_grade: "甲", performance_coef: 1.2, nine_box: "中坚", annual_bonus_planned: null,
      created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z",
    }];
    const store = createStore({ mode: "demo", initial: master, persistence: null, now: () => new Date("2026-12-03T00:00:00.000Z") });
    await store.commitDraft({
      event_type: "merit_batch",
      status: "confirmed",
      source: "merit-plan",
      effective_date: "2026-12-01",
      payload: { effective_date: "2026-12-01", lines: [{ emp_id: "E10012", monthly_salary: 10000, suggested_ratio: 0, approved_ratio: 0 }] },
    });
    const after = await store.loadMaster();
    expect(findByEmpId(after, "E10012")?.nine_box).toBe("中坚");
    expect(after.salary_history.filter((row) => row.emp_id === "E10012").map((row) => row.monthly_salary)).toEqual([10500, 10000]);
    expect(buildPayrollDraft(after, "2026-01").lines[0].gross_pay).toBe(10500);
    expect(buildPayrollDraft(after, "2026-11", undefined, { E10012: { absence_days: 2 } }, { method: "reverse", scheduledDays: 22 }).lines[0].gross_pay).toBe(9545.45);
    expect(buildPayrollDraft(after, "2026-12", undefined, { E10012: { absence_days: 2 } }, { method: "reverse", scheduledDays: 22 }).lines[0].gross_pay).toBe(9090.91);
  });

  it("初筛前不能测评，盘点按工号且不拿绩效覆盖九宫格", async () => {
    const store = createDemoStore(() => new Date("2026-12-03T00:00:00.000Z"));
    const passed = await store.commitDraft({
      event_type: "ats_advance",
      status: "confirmed",
      source: "ats",
      payload: { ats_stage: "screening_pass", name: "测聘人", channel: "内推", dept_id: "D01", position_id: "POS-AS" },
    });
    const candidateId = (await store.loadMaster()).candidates.find((item) => item.name === "测聘人")?.candidate_id;
    expect(passed.message).toContain(candidateId ?? "");
    await expect(store.commitDraft({
      event_type: "assessment_save",
      status: "confirmed",
      source: "assessment",
      payload: { candidate_id: "C99999", status: "confirmed" },
    })).rejects.toThrow(/找不到/);
    await store.commitDraft({
      event_type: "assessment_save",
      status: "confirmed",
      source: "assessment",
      candidate_id: candidateId,
      payload: { candidate_id: candidateId, status: "confirmed", openness: 4, summary: "稳健" },
    });
    const saved = (await store.loadMaster()).assessments.find((item) => item.candidate_id === candidateId);
    expect(saved?.candidate_id).toBe(candidateId);
    expect(saved?.status).toBe("confirmed");
    await expect(store.commitDraft({
      event_type: "talent_sync",
      status: "confirmed",
      source: "talent-review",
      payload: { emp_id: "E00001", nine_box: "超级明星", overwrite_nine_box_from_grade: true },
    })).rejects.toThrow(/不得自动覆盖/);
    await store.commitDraft({
      event_type: "talent_sync",
      status: "confirmed",
      source: "talent-review",
      payload: { emp_id: "E00001", nine_box: "骨干", performance_ref: "甲", status: "confirmed" },
    });
    const person = findByEmpId(await store.loadMaster(), "E00001");
    expect(person?.nine_box).toBe("骨干");
    expect(person?.performance_grade).toBe("乙");
  });

  it("调休、保护期、迁移和人效供数不改已锁工资", async () => {
    const store = createDemoStore(() => new Date("2026-12-03T00:00:00.000Z"));
    const before = (await store.loadMaster()).monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-10");
    await store.commitDraft({
      event_type: "comp_time_grant",
      status: "confirmed",
      source: "leave-ledger",
      emp_id: "E00001",
      payload: { emp_id: "E00001", hours: 6, earned_on: "2026-12-01", expire_mode: "six_months" },
    });
    await store.commitDraft({
      event_type: "protection_period_save",
      status: "confirmed",
      source: "leave-ledger",
      emp_id: "E00001",
      payload: { emp_id: "E00001", kind: "pregnancy", start_date: "2026-06-01", end_date: "2027-03-01", days: 274, in_medical_period: true },
    });
    const master = await store.loadMaster();
    expect(master.comp_time.find((item) => item.emp_id === "E00001")?.hours).toBe(6);
    expect(master.comp_time.find((item) => item.emp_id === "E00001")?.expires_on).toBe("2027-06-01");
    expect(findByEmpId(master, "E00001")?.protection.pregnancy).toBe(true);
    expect(findByEmpId(master, "E00001")?.protection.medical_period).toBe(true);
    expect(findByEmpId(master, "E00001")?.status).toBe("active");
    expect(master.monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-10")?.gross_pay).toBe(before?.gross_pay);
    const holiday = eventsFromSnapshot("holiday", master, {
      payMode: "comp",
      rows: [{ id: "E00001", restHours: 4, payable: 0, absenceDeduct: 0, pay300: 0 }],
    }, "2026-12");
    expect(holiday.some((event) => event.event_type === "comp_time_grant" && event.emp_id === "E00001")).toBe(true);
    const pack = await buildMigrationPack(master, "2026-12-03T00:00:00.000Z");
    expect(pack.layers.leave_accounts).toBeDefined();
    expect(pack.layers.comp_time.length).toBeGreaterThan(0);
    const preview = readMigrationPack(pack);
    expect(preview.layers.assessments).toEqual([]);
    const demo = createDemoMaster();
    const efficiency = bootPayload("efficiency", demo, "2026-12-03").ledger as { recruitDemand: unknown[] };
    expect(efficiency.recruitDemand).toEqual([]);
    expect(listPayrollPopulation(demo).some((person) => person.status === "pending_onboard")).toBe(false);
    const su = findByEmpId(demo, "E00001");
    expect(su && annualLeave(su, demo, 2026).base).toBe(10);
    expect(su && annualLeave(su, demo, 2026).remaining).toBe(10);
  });
});
