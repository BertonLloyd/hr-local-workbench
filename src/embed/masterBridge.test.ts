import { describe, expect, it } from "vitest";
import { createDemoMaster } from "../demo/seed";
import { bootPayload, eventsFromSnapshot } from "./masterBridge";

describe("官方工具接入", () => {
  it("组织体检按工号载入，待入职不在名单里", () => {
    const master = createDemoMaster();
    const boot = bootPayload("org", master, "2026-12-03");
    const people = boot.people as Array<{ id: string; managerName: string; name: string }>;
    expect(people.some((person) => person.id === "E00013")).toBe(false);
    expect(people.some((person) => person.id === "E00012")).toBe(true);
    const child = people.find((person) => person.id === "E00005");
    expect(child?.managerName).toBe("E00001");
  });

  it("年终奖压降差额会生成待发项", () => {
    const master = createDemoMaster();
    const events = eventsFromSnapshot("bonus", master, {
      people: [{ id: "E00001", originBonus: 20000, bonus: 15000 }],
    }, "2026-12");
    expect(events[0]?.event_type).toBe("bonus_optimization");
    expect(events[0]?.payload?.pending_payout).toMatchObject({ amount: 5000, target_period: "2027-01" });
  });

  it("调基当年新入职按起薪，不改补偿金口径", () => {
    const master = createDemoMaster();
    const boot = bootPayload("sibase", master, "2026-12-03");
    const rows = boot.employees as Array<{ id: string; avgWage: number }>;
    const hired = rows.find((row) => row.id === "E00006");
    expect(hired?.avgWage).toBe(7800);
    expect(hired && "cityId" in hired && (hired as { cityId: string }).cityId).toBe("EX-CW");
  });

  it("薪酬设计和人力规划能载入在职且已填月薪的人员", () => {
    const master = createDemoMaster();
    const payroll = bootPayload("payrollSandbox", master, "2026-12-03").payroll as {
      employees: Array<{ empNo: string; status: string; overrides: Array<{ overrideConfig: { amount: number } }> }>;
    };
    expect(payroll.employees.some((person) => person.empNo === "E00013")).toBe(false);
    const su = payroll.employees.find((person) => person.empNo === "E00001");
    expect(su?.status).toBe("active");
    expect(su?.overrides[0]?.overrideConfig.amount).toBe(21600);
    const planning = bootPayload("planning", master, "2026-12-03").planning as { positions: Array<{ id: string; monthlyFixedSalary: number }> };
    expect(planning.positions.find((item) => item.id === "E00001")?.monthlyFixedSalary).toBe(21600);
    expect(bootPayload("scorecard", master, "2026-12-03")).toEqual({});
  });
});
