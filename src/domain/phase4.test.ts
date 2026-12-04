import { describe, expect, it } from "vitest";
import { createDemoMaster } from "../demo/seed";
import { bootPayload, eventsFromSnapshot } from "../embed/masterBridge";
import { createDemoStore } from "../store/store";
import { bonusTaxableEstimate, unusedLeavePay } from "./chains";
import { annualLeave } from "./phase3";
import { buildPayrollDraft } from "./payroll";
import { countHeadcount, findByEmpId, listOrgHealthPopulation, severanceNBase } from "./queries";

describe("四条链路", () => {
  it("招录入职按候选人编号流转，空月薪不进发薪，有预期月薪则进入", async () => {
    const store = createDemoStore(() => new Date("2026-12-03T00:00:00.000Z"));
    const beforeHc = countHeadcount(await store.loadMaster());
    const passed = await store.commitDraft({
      event_type: "ats_advance",
      status: "confirmed",
      source: "chain-a",
      payload: { ats_stage: "screening_pass", name: "乔南枝", channel: "内推", dept_id: "D01", position_id: "POS-AS", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司" },
    });
    const candidate = (await store.loadMaster()).candidates.find((item) => item.name === "乔南枝");
    expect(passed.message).toContain(candidate?.candidate_id ?? "缺失");
    await expect(store.commitDraft({
      event_type: "assessment_save",
      status: "confirmed",
      source: "chain-a",
      payload: { candidate_id: "C00000", status: "confirmed" },
    })).rejects.toThrow(/找不到/);
    await store.commitDraft({
      event_type: "screening_conclusion",
      status: "confirmed",
      source: "resume-screening",
      candidate_id: candidate?.candidate_id,
      payload: { candidate_id: candidate?.candidate_id, light: "green", score: 90 },
    });
    await store.commitDraft({
      event_type: "assessment_save",
      status: "confirmed",
      source: "chain-a",
      candidate_id: candidate?.candidate_id,
      payload: { candidate_id: candidate?.candidate_id, status: "confirmed", summary: "通过后测评" },
    });
    await store.commitDraft({
      event_type: "confirm_offer",
      status: "confirmed",
      source: "chain-a",
      candidate_id: candidate?.candidate_id,
      payload: {
        candidate_id: candidate?.candidate_id,
        expected_monthly_salary: null,
        legal_entity_id: "LE-CW",
        dept_id: "D01",
        position_id: "POS-AS",
      },
    });
    const pending = await store.loadMaster();
    expect(countHeadcount(pending)).toBe(beforeHc + 1);
    expect(pending.employees.some((item) => item.candidate_id === candidate?.candidate_id)).toBe(false);
    expect(listOrgHealthPopulation(pending).some((item) => item.candidate_id === candidate?.candidate_id)).toBe(false);
    await store.commitDraft({
      event_type: "onboard",
      status: "confirmed",
      source: "chain-a",
      candidate_id: candidate?.candidate_id,
      payload: { candidate_id: candidate?.candidate_id, hire_date: "2026-12-03", as_status: "probation" },
    });
    const hired = (await store.loadMaster()).employees.find((item) => item.candidate_id === candidate?.candidate_id);
    expect(hired?.monthly_salary).toBeNull();
    const skippedDraft = buildPayrollDraft(await store.loadMaster(), "2026-12");
    expect(skippedDraft.lines.some((line) => line.emp_id === hired?.emp_id)).toBe(false);
    expect(skippedDraft.skipped.some((item) => item.emp_id === hired?.emp_id && item.reason.includes("不按 0"))).toBe(true);

    const paid = await store.commitDraft({
      event_type: "ats_advance",
      status: "confirmed",
      source: "chain-a",
      payload: { ats_stage: "screening_pass", name: "闵昭", dept_id: "D01", position_id: "POS-AS", legal_entity_id: "LE-CW", legal_entity_name: "澄湾咨询服务有限公司" },
    });
    const second = (await store.loadMaster()).candidates.find((item) => item.name === "闵昭");
    expect(paid.message).toContain(second?.candidate_id ?? "缺失");
    await store.commitDraft({
      event_type: "confirm_offer",
      status: "confirmed",
      source: "chain-a",
      candidate_id: second?.candidate_id,
      payload: { candidate_id: second?.candidate_id, expected_monthly_salary: 9000, legal_entity_id: "LE-CW", dept_id: "D01", position_id: "POS-AS" },
    });
    await store.commitDraft({
      event_type: "onboard",
      status: "confirmed",
      source: "chain-a",
      candidate_id: second?.candidate_id,
      payload: { candidate_id: second?.candidate_id, hire_date: "2026-12-03", as_status: "probation", monthly_salary: 9000 },
    });
    const employed = (await store.loadMaster()).employees.find((item) => item.candidate_id === second?.candidate_id);
    expect(employed?.monthly_salary).toBe(9000);
    expect(buildPayrollDraft(await store.loadMaster(), "2026-12").lines.some((line) => line.emp_id === employed?.emp_id)).toBe(true);
    expect(listOrgHealthPopulation(await store.loadMaster()).some((item) => item.emp_id === employed?.emp_id)).toBe(true);
    expect(findByEmpId(await store.loadMaster(), "E00003")?.monthly_salary).toBe(14880);
  });

  it("调基不改补偿月均，加班自动进应发，避坑差额进待发，保护人员带出年假折算", async () => {
    const master = createDemoMaster();
    expect(annualLeave(findByEmpId(master, "E00001")!, master, 2026).remaining).toBe(10);
    expect(findByEmpId(master, "E00012")?.protection.pregnancy).toBe(true);
    expect(annualLeave(findByEmpId(master, "E00012")!, master, 2026).remaining).toBe(5);
    expect(unusedLeavePay(10500, 5)).toBe(4827.59);
    expect(unusedLeavePay(21600, 10)).toBe(19862.07);
    const store = createDemoStore(() => new Date("2026-12-03T00:00:00.000Z"));
    const before = severanceNBase(await store.loadMaster(), "E00005", "2026-12-03").average;
    await store.commitDraft({
      event_type: "si_base_adjust",
      status: "confirmed",
      source: "chain-b",
      emp_id: "E00005",
      payload: { emp_id: "E00005", si_base: 8000, hf_base: 8000 },
    });
    expect(severanceNBase(await store.loadMaster(), "E00005", "2026-12-03").average).toBe(before);
    await store.commitDraft({
      event_type: "attendance_upsert",
      status: "confirmed",
      source: "chain-b",
      emp_id: "E00005",
      payload: { emp_id: "E00005", period: "2026-09", overtime_pay: 800, deduction_pay: 0 },
    });
    const september = buildPayrollDraft(await store.loadMaster(), "2026-09");
    expect(september.lines.find((line) => line.emp_id === "E00005")?.overtime_pay).toBe(800);
    expect(september.lines.find((line) => line.emp_id === "E00005")?.gross_pay).toBe(9400);
    const box = findByEmpId(await store.loadMaster(), "E00005")?.nine_box;
    await store.commitDraft({
      event_type: "performance_calibration",
      status: "confirmed",
      source: "chain-c",
      emp_id: "E00005",
      payload: { emp_id: "E00005", grade: "甲" },
    });
    expect(findByEmpId(await store.loadMaster(), "E00005")?.nine_box).toBe(box ?? null);
    await expect(store.commitDraft({
      event_type: "talent_sync",
      status: "confirmed",
      source: "talent-review",
      payload: { emp_id: "E00005", nine_box: "骨干", overwrite_nine_box_from_grade: true },
    })).rejects.toThrow(/不得自动覆盖/);
    await store.commitDraft({
      event_type: "bonus_optimization",
      status: "confirmed",
      source: "chain-c",
      emp_id: "E00005",
      payload: {
        emp_id: "E00005",
        original_bonus: 12000,
        suggested_bonus: 8000,
        pending_payout: { amount: 4000, target_period: "2027-01", reason: "年终奖避坑差额" },
      },
    });
    const saved = await store.loadMaster();
    expect(saved.pending_payouts.some((item) => item.emp_id === "E00005" && item.amount === 4000 && item.target_period === "2027-01")).toBe(true);
    expect(saved.monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11")?.gross_pay).toBe(14880);
    expect(saved.monthly_payroll.find((row) => row.emp_id === "E00003" && row.period === "2026-11")?.net_pay).toBe(11640);
    const focused = bootPayload("severance", saved, "2026-12-03", "E00012").employee as { name: string; unusedLeaveDays: number };
    const flags = bootPayload("severance", saved, "2026-12-03", "E00012").protectedFlags as { pregnancy: boolean };
    expect(focused.name).toBe("冯见鹿");
    expect(focused.unusedLeaveDays).toBe(5);
    expect(flags.pregnancy).toBe(true);
    const untouched = bootPayload("severance", createDemoMaster(), "2026-12-03").employee as { name: string; unusedLeaveDays: number };
    const untouchedFlags = bootPayload("severance", createDemoMaster(), "2026-12-03").protectedFlags as { pregnancy: boolean };
    expect(untouched.name).toBe("苏晚晴");
    expect(untouched.unusedLeaveDays).toBe(10);
    expect(untouchedFlags.pregnancy).toBe(false);
    expect(bonusTaxableEstimate(createDemoMaster(), "E00001", "2026").source).toContain("不是汇算");
    const efficiency = bootPayload("efficiency", createDemoMaster(), "2026-12-03").ledger as { employees: Array<{ id: string; months: Array<{ training: number }> }> };
    const ma = efficiency.employees.find((item) => item.id === "E00008");
    expect(ma?.months[0]?.training).toBe(24000);
    const offerEvents = eventsFromSnapshot("offer", saved, { candidateId: saved.candidates.find((item) => item.name === "许南星")?.candidate_id, monthly: 0 }, "2026-12");
    expect(offerEvents.some((event) => event.event_type === "confirm_offer")).toBe(true);
    expect((offerEvents.find((event) => event.event_type === "confirm_offer")?.payload as { expected_monthly_salary: number | null }).expected_monthly_salary).toBeNull();
    await store.commitDraft(offerEvents.find((event) => event.event_type === "confirm_offer")!);
    expect((await store.loadMaster()).candidates.find((item) => item.name === "许南星")?.expected_monthly_salary).toBe(8000);
  });
});
