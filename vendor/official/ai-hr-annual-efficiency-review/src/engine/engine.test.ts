import { describe, expect, it } from "vitest";
import { buildDashboard } from "./dashboard";
import { buildDemoLedger, withDemoLedger } from "./demo";
import { displayPersonName } from "./format";
import { autoMap, interpretCell, mapAllRows, replaceImportCell } from "./importing";
import { computeSnapshot, costLight, cycleLight, keptRows, setHireCycle, turnoverLight } from "./metrics";
import { narrativePlainText } from "./narrative";
import { commitCycleText, parseAmount, parseDays, parseHeadcount, parseRate } from "./parse";
import { defaultRules, formToRules, reloadDemoKeepsRules, rulesReducer, rulesToForm } from "./rules";
import { DEFAULT_VIEW, type ViewQuery } from "./types";

const yearView: ViewQuery = { department: "全公司", grain: "年", quarter: 3, month: 1 };
const deliveryQ3: ViewQuery = { department: "交付部", grain: "季", quarter: 3, month: 1 };

function employed(hireDate: string, leaveDate: string | null, day: string): boolean {
  if (hireDate > day) return false;
  if (leaveDate !== null && leaveDate < day) return false;
  return true;
}

describe("脱敏台账里的三个经营信号", () => {
  const ledger = buildDemoLedger();
  const rules = defaultRules();

  it("人数、部门和月份齐全", () => {
    expect(ledger.employees).toHaveLength(180);
    expect(new Set(ledger.employees.map((employee) => employee.department))).toEqual(
      new Set(["销售部", "研发部", "交付部", "市场部", "职能部"]),
    );
    expect(ledger.employees.every((employee) => employee.months.length > 0)).toBe(true);
  });

  it("第三季度交付部主动离职率可由原始入离职重算为 26.5%", () => {
    const delivery = ledger.employees.filter((employee) => employee.department === "交付部");
    const opening = delivery.filter((employee) => employed(employee.hireDate, employee.leaveDate, "2025-07-01"));
    const closing = delivery.filter((employee) => employed(employee.hireDate, employee.leaveDate, "2025-09-30"));
    const voluntary = delivery.filter(
      (employee) =>
        employee.leaveType === "主动" &&
        employee.leaveDate !== null &&
        employee.leaveDate >= "2025-07-01" &&
        employee.leaveDate <= "2025-09-30",
    );
    expect(opening).toHaveLength(43);
    expect(closing).toHaveLength(34);
    expect(voluntary).toHaveLength(9);
    expect(Math.round((9 / 34) * 1000) / 10).toBe(26.5);
    const snapshot = computeSnapshot(ledger, rules, deliveryQ3);
    expect(snapshot.opening).toBe(opening.length);
    expect(snapshot.closing).toBe(closing.length);
    expect(snapshot.voluntary).toBe(voluntary.length);
    expect(rules.turnoverBasis).toBe("期末在职人数法");
    expect(snapshot.voluntaryRate).toBe(9 / 34);
    const board = buildDashboard(ledger, rules, DEFAULT_VIEW);
    expect(board.kpis.turnoverSub).toContain("26.5%");
    expect(board.alerts.some((alert) => alert.text.includes("交付部") && alert.text.includes("26.5%"))).toBe(true);
    expect(narrativePlainText(board.narrative, "复盘")).toContain("26.5%");
  });

  it("全年人均产值提升可由 1 月和 12 月产值重算为 12.4%", () => {
    const perCapita = (month: number) => {
      let output = 0;
      let count = 0;
      for (const employee of ledger.employees) {
        const record = employee.months.find((item) => item.month === month);
        if (!record) continue;
        output += record.output;
        count += 1;
      }
      return output / count;
    };
    expect(perCapita(1)).toBe(100000);
    expect(perCapita(12)).toBe(112400);
    expect((112400 - 100000) / 100000).toBeCloseTo(0.124, 10);
    const snapshot = computeSnapshot(ledger, rules, yearView);
    expect(snapshot.perCapitaStart).toBe(100000);
    expect(snapshot.perCapitaEnd).toBe(112400);
    expect(snapshot.perCapitaLift).toBeCloseTo(0.124, 10);
    const board = buildDashboard(ledger, rules, DEFAULT_VIEW);
    expect(board.kpis.liftText).toBe("12.4%");
    expect(narrativePlainText(board.narrative, "复盘")).toContain("全年人均产值提升 12.4%");
  });

  it("人工成本率可由勾选项目和产值重算为 28.6%", () => {
    let output = 0;
    let labor = 0;
    for (const employee of ledger.employees) {
      for (const record of employee.months) {
        output += record.output;
        labor += record.base + record.social + record.bonus + record.welfare;
      }
    }
    expect(labor * 500).toBe(output * 143);
    expect(labor / output).toBeCloseTo(0.286, 10);
    const snapshot = computeSnapshot(ledger, rules, yearView);
    expect(snapshot.laborCost).toBe(labor);
    expect(snapshot.output).toBe(output);
    expect(snapshot.laborCostRate).toBeCloseTo(0.286, 10);
    const board = buildDashboard(ledger, rules, DEFAULT_VIEW);
    expect(board.kpis.costText).toBe("28.6%");
    expect(board.kpis.costLight).toBe("健康");
    expect(narrativePlainText(board.narrative, "复盘")).toContain("28.6%");
  });

  it("研发部招聘周期可由到岗天数求平均得到 58 天", () => {
    const cycles: number[] = [];
    for (const employee of ledger.employees) {
      if (employee.department !== "研发部") continue;
      for (const record of employee.months) {
        if (record.hired && record.cycleDays !== null) cycles.push(record.cycleDays);
      }
    }
    expect(cycles).toEqual([46, 52, 58, 64, 70]);
    expect(cycles.reduce((sum, days) => sum + days, 0) / cycles.length).toBe(58);
    const annual = computeSnapshot(ledger, rules, {
      department: "研发部",
      grain: "年",
      quarter: 1,
      month: 1,
    });
    expect(annual.avgCycleDays).toBe(58);
    const board = buildDashboard(ledger, rules, DEFAULT_VIEW);
    expect(board.kpis.cycleSub).toContain("研发部");
    expect(board.kpis.cycleSub).toContain("58天");
    expect(narrativePlainText(board.narrative, "复盘")).toContain("58天");
  });
});

describe("口径、成本包含项和复盘周期", () => {
  const ledger = buildDemoLedger();
  const rules = defaultRules();

  it("离职率两种口径结果不同，且都按人数重算", () => {
    const endingBasis = computeSnapshot(ledger, rules, deliveryQ3);
    const averageRules = { ...rules, turnoverBasis: "期初期末平均人数法" as const };
    const averageBasis = computeSnapshot(ledger, averageRules, deliveryQ3);
    expect(endingBasis.voluntaryRate).toBe(9 / 34);
    expect(averageBasis.voluntaryRate).toBe(9 / ((43 + 34) / 2));
    expect(averageBasis.voluntaryRate).not.toBe(endingBasis.voluntaryRate);
  });

  it("勾上招聘费后，人工成本按该项原值增加", () => {
    const base = computeSnapshot(ledger, rules, yearView);
    const withRecruit = computeSnapshot(
      ledger,
      { ...rules, costItems: { ...rules.costItems, recruit: true, training: true } },
      yearView,
    );
    let extra = 0;
    for (const employee of ledger.employees) {
      for (const record of employee.months) extra += record.recruit + record.training;
    }
    expect(extra).toBeGreaterThan(0);
    expect(withRecruit.laborCost).toBe(base.laborCost + extra);
    expect(withRecruit.laborCostRate).not.toBe(base.laborCostRate);
  });

  it("换成第一季度后，研发招聘周期不再是全年的 58 天", () => {
    const annual = computeSnapshot(ledger, rules, {
      department: "研发部",
      grain: "年",
      quarter: 1,
      month: 1,
    });
    const firstQuarter = computeSnapshot(ledger, rules, {
      department: "研发部",
      grain: "季",
      quarter: 1,
      month: 1,
    });
    const thirdQuarter = computeSnapshot(ledger, rules, {
      department: "全公司",
      grain: "季",
      quarter: 3,
      month: 1,
    });
    const fullYear = computeSnapshot(ledger, rules, yearView);
    expect(annual.avgCycleDays).toBe(58);
    expect(firstQuarter.avgCycleDays).toBe(46);
    expect(thirdQuarter.laborCostRate).not.toBe(fullYear.laborCostRate);
    const firstHalf = computeSnapshot(ledger, rules, {
      department: "研发部",
      grain: "半年",
      half: 1,
      quarter: 1,
      month: 1,
    });
    const secondHalf = computeSnapshot(ledger, rules, {
      department: "研发部",
      grain: "半年",
      half: 2,
      quarter: 3,
      month: 1,
    });
    expect(firstHalf.label).toContain("上半年");
    expect(firstHalf.avgCycleDays).toBe(52);
    expect(secondHalf.avgCycleDays).toBe(67);
    expect(firstHalf.avgCycleDays).not.toBe(annual.avgCycleDays);
  });
});

describe("红线改变后预警跟着变", () => {
  const ledger = buildDemoLedger();
  const delivery = computeSnapshot(ledger, defaultRules(), deliveryQ3);
  const annual = computeSnapshot(ledger, defaultRules(), yearView);

  it("离职率和人工成本率的灯色随红线变化", () => {
    expect(turnoverLight(delivery.voluntaryRate, defaultRules())).toBe("预警");
    const loose = defaultRules();
    loose.thresholds.turnoverWarning = 30;
    loose.thresholds.turnoverRed = 40;
    expect(turnoverLight(delivery.voluntaryRate, loose)).toBe("健康");
    const watch = defaultRules();
    watch.thresholds.turnoverRed = 30;
    expect(turnoverLight(delivery.voluntaryRate, watch)).toBe("关注");
    expect(costLight(annual.laborCostRate, defaultRules())).toBe("健康");
    const tight = defaultRules();
    tight.thresholds.laborCostRed = 28;
    expect(costLight(annual.laborCostRate, tight)).toBe("预警");
    expect(cycleLight(58, defaultRules())).toBe("预警");
    const slowLine = defaultRules();
    slowLine.thresholds.cycleWarning = 70;
    slowLine.thresholds.cycleRed = 80;
    expect(cycleLight(58, slowLine)).toBe("健康");
  });
});

describe("导入解析不静默改掉合法数字", () => {
  it("金额、人数、天数、比率各自用自己的范围", () => {
    expect(parseAmount(123456789.25)).toEqual({ ok: true, value: 123456789.25 });
    expect(parseAmount("98,765,432.5")).toEqual({ ok: true, value: 98765432.5 });
    expect(parseAmount(400)).toEqual({ ok: true, value: 400 });
    expect(parseHeadcount(10000)).toEqual({ ok: true, value: 10000 });
    expect(parseHeadcount(400)).toEqual({ ok: true, value: 400 });
    expect(parseHeadcount(500000)).toEqual({ ok: true, value: 500000 });
    expect(parseHeadcount(26.5).ok).toBe(false);
    expect(parseDays(400)).toEqual({ ok: true, value: 400 });
    expect(parseDays(800)).toEqual({ ok: true, value: 800 });
    expect(parseDays(500000).ok).toBe(false);
    expect(parseRate(28.6)).toEqual({ ok: true, value: 28.6 });
    expect(parseRate(400).ok).toBe(false);
    for (const parsed of [parseAmount(""), parseHeadcount(""), parseDays(""), parseRate("")]) {
      expect(parsed.ok).toBe(false);
      expect(parsed).not.toEqual({ ok: true, value: 1 });
    }
    expect(parseAmount("abc").ok).toBe(false);
    expect(parseAmount(-5).ok).toBe(false);
    expect(interpretCell("output", "").value).toBeNull();
    expect(interpretCell("output", "abc").value).toBeNull();
    expect(interpretCell("headcount", 10000).value).toBe(10000);
    expect(commitCycleText(58, "")).toEqual({ cycle: null, error: null });
    expect(commitCycleText(58, "1.").cycle).toBe(58);
    expect(commitCycleText(58, "400")).toEqual({ cycle: 400, error: null });
  });

  it("预览列出全部数据行，合法金额和人数保持原值", () => {
    const headers = ["姓名", "部门", "入职日期", "人数", "产值", "招聘周期天数"];
    const matrix: unknown[][] = [headers];
    for (let index = 0; index < 17; index += 1) {
      matrix.push([
        `员${index}`,
        "销售部",
        "2024-01-01",
        index === 0 ? 10000 : 400,
        index === 1 ? 123456789.25 : 500000,
        index === 2 ? 400 : 10,
      ]);
    }
    matrix.push(["", "", "", "", "", ""]);
    const mapped = mapAllRows(matrix, autoMap(headers));
    expect(mapped.rows).toHaveLength(17);
    expect(mapped.trailingBlank).toBe(1);
    expect(mapped.rows[0]?.cells.headcount?.value).toBe(10000);
    expect(mapped.rows[1]?.cells.output?.value).toBe(123456789.25);
    expect(mapped.rows[2]?.cells.cycleDays?.value).toBe(400);
    expect(mapped.rows[3]?.cells.headcount?.value).toBe(400);
    const withGap = mapAllRows(
      [headers, ["甲", "销售部", "2024-01-01", 1, 10, ""], ["", "", "", "", "", ""], ["乙", "研发部", "2024-02-02", 2, 20, ""]],
      autoMap(headers),
    );
    expect(withGap.rows).toHaveLength(3);
    expect(withGap.rows[1]?.cells._blank?.error).toBeTruthy();
    const edited = replaceImportCell(mapped.rows, mapped.rows[0]!.sourceIndex, "output", "1.");
    expect(edited).toHaveLength(mapped.rows.length);
    expect(edited[0]?.cells.output?.value).toBeNull();
    expect(edited[0]?.cells.output?.error).toBeTruthy();
    expect(edited[1]?.cells.output?.value).toBe(123456789.25);
  });
});

describe("放弃未生效修改", () => {
  it("草稿回到当前已生效规则，而不是出厂默认", () => {
    const applied = defaultRules();
    applied.thresholds.turnoverRed = 16;
    applied.thresholds.laborCostRed = 33;
    let state = { applied, draft: rulesToForm(applied) };
    const dirty = rulesToForm(applied);
    dirty.thresholds.turnoverRed = "99";
    dirty.thresholds.laborCostRed = "10";
    state = rulesReducer(state, { type: "replace-draft", draft: dirty });
    expect(state.applied.thresholds.turnoverRed).toBe(16);
    state = rulesReducer(state, { type: "discard" });
    expect(state.draft.thresholds.turnoverRed).toBe("16");
    expect(state.draft.thresholds.laborCostRed).toBe("33");
    expect(defaultRules().thresholds.turnoverRed).toBe(18);
    expect(defaultRules().thresholds.laborCostRed).toBe(30);
    expect(defaultRules().thresholds.cycleRed).toBe(45);
    const reset = rulesReducer(state, { type: "reset-draft-to-factory" });
    expect(reset.draft.thresholds.turnoverRed).toBe("18");
    expect(reset.applied.thresholds.turnoverRed).toBe(16);
    expect(rulesReducer(reset, { type: "discard" }).draft.thresholds.turnoverRed).toBe("16");
  });

  it("无效规则不会生效，招聘周期红线也不会被比率上限改掉", () => {
    const applied = defaultRules();
    applied.thresholds.turnoverRed = 16;
    const state = { applied, draft: rulesToForm(applied) };
    const invalid = rulesToForm(applied);
    invalid.thresholds.turnoverRed = "-5";
    const saved = rulesReducer(
      rulesReducer(state, { type: "replace-draft", draft: invalid }),
      { type: "save" },
    );
    expect(saved.applied.thresholds.turnoverRed).toBe(16);
    expect(saved.draft.thresholds.turnoverRed).toBe("-5");
    const form = rulesToForm(defaultRules());
    form.thresholds.cycleWarning = "120";
    form.thresholds.cycleRed = "400";
    const parsed = formToRules(form);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.rules.thresholds.cycleRed).toBe(400);
      expect(parsed.rules.thresholds.cycleWarning).toBe(120);
    }
    form.thresholds.turnoverRed = "400";
    expect(formToRules(form).ok).toBe(false);
  });
});

describe("页面姓名和重新载入", () => {
  it("演示姓名可区分，导入后仍是表内原名", () => {
    const ledger = buildDemoLedger();
    const masked = ledger.employees.map((employee) => displayPersonName(employee, "demo"));
    expect(new Set(masked).size).toBe(180);
    expect(masked.some((name) => name === "某*" || name.startsWith("某*"))).toBe(false);
    expect(displayPersonName(ledger.employees[0]!, "import")).toBe(ledger.employees[0]!.name);
  });

  it("重新载入脱敏台账时保留已经改过的规则对象", () => {
    const rules = defaultRules();
    rules.thresholds.laborCostRed = 33;
    const loaded = withDemoLedger(rules);
    expect(loaded.rules).toBe(rules);
    expect(loaded.ledger.employees).toHaveLength(180);
    expect(reloadDemoKeepsRules(rules).thresholds.laborCostRed).toBe(33);
    expect(defaultRules().thresholds.laborCostRed).toBe(30);
  });

  it("筛选和修改不会丢掉其他人", () => {
    const ledger = buildDemoLedger();
    const filtered = keptRows(ledger.employees, (employee) => employee.department === "交付部");
    expect(filtered.all).toHaveLength(180);
    expect(filtered.visible.length).toBeGreaterThan(0);
    expect(filtered.visible.length).toBeLessThan(180);
    const target = ledger.employees.find(
      (employee) => employee.department === "研发部" && employee.months.some((month) => month.hired),
    );
    expect(target).toBeTruthy();
    const next = setHireCycle(ledger.employees, target!.id, 400);
    expect(next).toHaveLength(180);
    expect(next.find((employee) => employee.id === target!.id)?.months.find((month) => month.hired)?.cycleDays).toBe(400);
    expect(next.filter((employee) => employee.id !== target!.id)).toHaveLength(179);
  });

  it("编制达成率按年末在职和编制人数重算", () => {
    const ledger = buildDemoLedger();
    const snapshot = computeSnapshot(ledger, defaultRules(), yearView);
    const quota = Object.values(ledger.staffing).reduce((sum, value) => sum + value, 0);
    expect(quota).toBe(46 + 44 + 42 + 26 + 28);
    expect(snapshot.staffingQuota).toBe(quota);
    expect(snapshot.staffingRate).toBe(snapshot.closing / quota);
    expect(snapshot.closing).toBeGreaterThan(0);
  });
});
