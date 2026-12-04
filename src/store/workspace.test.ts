import { describe, expect, it, vi } from "vitest";
import { readMigrationWorkbook, migrationWorkbookBuffer, rosterTemplateBuffer, readRosterSheet } from "../domain/excel";
import { formatInShanghai } from "../domain/dates";
import { formatSalary, isSalaryFilled } from "../domain/salary";
import { createEmptyMaster } from "../domain/defaults";
import { checksumOf } from "../domain/migrate";
import { confirmMigration, discardMigrationOnSwitch, stageMigration } from "../domain/migrationGate";
import { mapRecords, suggestMapping } from "../domain/rosterImport";
import {
  countHeadcount,
  findByEmpId,
  listAttendancePopulation,
  listOnJob,
  listOrgHealthPopulation,
  listPayrollPopulation,
  severanceNBase,
} from "../domain/queries";
import { DUPLICATE_NAME, LOCKED_PAYROLL_EMP, LOCKED_PAYROLL_PERIOD } from "../demo/seed";
import { SCHEMA_VERSION } from "../domain/types";
import { createDemoStore, createStore } from "./store";

async function demo() {
  return createDemoStore(() => new Date("2026-12-03T08:00:00+08:00"));
}

describe("主数据与花名册", () => {
  it("改参保城市和调薪生效日，不改已锁定的月度工资", async () => {
    const store = await demo();
    const before = await store.loadMaster();
    const lockedBefore = before.monthly_payroll.filter((row) => row.emp_id === LOCKED_PAYROLL_EMP).map((row) => structuredClone(row));
    const historyBefore = before.salary_history.filter((row) => row.emp_id === LOCKED_PAYROLL_EMP);
    await store.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: LOCKED_PAYROLL_EMP,
      effective_date: "2026-12-01",
      payload: { social_city_code: "EX-LJ", reason: "参保城市变更" },
    });
    await store.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: LOCKED_PAYROLL_EMP,
      effective_date: "2026-12-20",
      payload: { monthly_salary: 16000, reason: "调薪" },
    });
    const after = await store.loadMaster();
    expect(after.monthly_payroll.filter((row) => row.emp_id === LOCKED_PAYROLL_EMP)).toEqual(lockedBefore);
    const november = after.monthly_payroll.find((row) => row.emp_id === LOCKED_PAYROLL_EMP && row.period === LOCKED_PAYROLL_PERIOD);
    expect(november?.status).toBe("locked");
    expect(november?.gross_pay).toBe(14880);
    expect(november?.social_city_code).toBe("EX-CW");
    const person = findByEmpId(after, LOCKED_PAYROLL_EMP);
    expect(person?.social_city_code).toBe("EX-LJ");
    expect(person?.monthly_salary).toBe(16000);
    const history = after.salary_history.filter((row) => row.emp_id === LOCKED_PAYROLL_EMP);
    expect(history.slice(0, historyBefore.length)).toEqual(historyBefore);
    expect(history.length).toBe(historyBefore.length + 2);
    expect(severanceNBase(after, LOCKED_PAYROLL_EMP, "2026-12-03").average).toBe(14540);
  });

  it("同名员工只按工号区分", async () => {
    const store = await demo();
    const master = await store.loadMaster();
    const twins = master.employees.filter((employee) => employee.name === DUPLICATE_NAME);
    expect(twins.map((employee) => employee.emp_id).sort()).toEqual(["E00004", "E00011"]);
    await store.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00004",
      effective_date: "2026-12-03",
      payload: { monthly_salary: 13000 },
    });
    const after = await store.loadMaster();
    expect(findByEmpId(after, "E00004")).toMatchObject({ name: DUPLICATE_NAME, monthly_salary: 13000, legal_entity_id: "LE-LJ" });
    expect(findByEmpId(after, "E00011")).toMatchObject({ name: DUPLICATE_NAME, monthly_salary: 9300, legal_entity_id: "LE-BA" });
  });

  it("待入职只占编制，不进在职、发薪、考勤和组织体检", async () => {
    const store = await demo();
    const master = await store.loadMaster();
    expect(listOnJob(master)).toHaveLength(11);
    expect(listPayrollPopulation(master)).toHaveLength(11);
    expect(listAttendancePopulation(master)).toHaveLength(11);
    expect(listOrgHealthPopulation(master)).toHaveLength(11);
    expect(countHeadcount(master)).toBe(13);
    const names = listOnJob(master).map((employee) => employee.name);
    expect(names).not.toContain("许南星");
    expect(names).not.toContain("梁候舟");
    expect(names).not.toContain("沈照野");
    expect(listOnJob(master, { legal_entity_id: "LE-BA" }).map((employee) => employee.emp_id).sort()).toEqual(["E00007", "E00011"]);
    expect(countHeadcount(master, { legal_entity_id: "LE-BA" })).toBe(2);
    const beforeHc = countHeadcount(master);
    await store.commitDraft({
      event_type: "confirm_offer",
      status: "confirmed",
      source: "roster-manual",
      payload: {
        name: "温见山",
        legal_entity_id: "LE-LJ",
        legal_entity_name: "临江澄湾顾问中心",
        dept_id: "D03",
        position_id: "POS-AN",
        planned_onboard_date: "2026-12-28",
      },
    });
    const offered = await store.loadMaster();
    expect(listOnJob(offered)).toHaveLength(11);
    expect(listPayrollPopulation(offered)).toHaveLength(11);
    expect(countHeadcount(offered)).toBe(beforeHc + 1);
    expect(offered.candidates.find((candidate) => candidate.name === "温见山")?.emp_id).toBeNull();
  });

  it("演示沙盒不打开本机数据库", async () => {
    const open = vi.fn(() => {
      throw new Error("不应打开");
    });
    vi.stubGlobal("indexedDB", { open });
    const store = createDemoStore(() => new Date("2026-12-03T00:00:00Z"));
    await store.loadMaster();
    await store.getGlobalRules();
    await store.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00001",
      effective_date: "2026-12-03",
      payload: { monthly_salary: 22000 },
    });
    expect(open).not.toHaveBeenCalled();
    expect(store.mode).toBe("demo");
    vi.unstubAllGlobals();
  });

  it("未确认不覆盖，校验和失败直接拒绝", async () => {
    const store = await demo();
    const original = await store.loadMaster();
    const pack = await store.exportMigration();
    const broken = { ...pack, checksum: "0".repeat(64) };
    await expect(store.previewMigration(broken)).rejects.toThrow(/校验和不一致/);
    await expect(store.applyMigration(broken, { confirm: true })).rejects.toThrow(/校验和不一致/);
    await expect(store.applyMigration(pack, { confirm: false })).rejects.toThrow(/尚未确认/);
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00004")?.monthly_salary).toBe(12100);

    const edited = structuredClone(pack);
    const target = edited.layers.employees.find((employee) => employee.emp_id === "E00004");
    if (!target) throw new Error("缺少样例");
    target.monthly_salary = 13300;
    edited.checksum = checksumOf(SCHEMA_VERSION, edited.layers);
    const preview = await store.previewMigration(edited);
    expect(preview.diffs.find((diff) => diff.layer === "employees")?.changed).toBe(1);
    await expect(store.applyMigration(edited, { confirm: false })).rejects.toThrow(/尚未确认/);
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00004")?.monthly_salary).toBe(12100);
    await store.applyMigration(edited, { confirm: true });
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00004")?.monthly_salary).toBe(13300);
    const snapshots = await store.listSnapshots();
    await store.rollback(snapshots[0].snapshot_id, { confirm: true });
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00004")?.monthly_salary).toBe(original.employees.find((employee) => employee.emp_id === "E00004")?.monthly_salary);

    const buffer = migrationWorkbookBuffer(pack);
    const fromSheet = readMigrationWorkbook(buffer);
    expect(fromSheet).toMatchObject({ checksum: pack.checksum, schema_version: SCHEMA_VERSION });
  });

  it("花名册导入未确认不覆盖，缺生效日不能导入", async () => {
    const store = await demo();
    const rows = [{
      emp_id: "E00011",
      name: "陈予安",
      status: "在职",
      legal_entity_id: "LE-BA",
      monthly_salary: 9800,
      effective_date: "2026-12-08",
      social_city_code: "EX-BA",
    }];
    const preview = await store.previewRoster(rows);
    expect(preview.changed).toHaveLength(1);
    await expect(store.applyRoster(rows, { confirm: false })).rejects.toThrow(/尚未确认/);
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00011")?.monthly_salary).toBe(9300);
    await store.applyRoster(rows, { confirm: true });
    const after = await store.loadMaster();
    expect(after.employees.find((employee) => employee.emp_id === "E00011")?.monthly_salary).toBe(9800);
    expect(after.employees.find((employee) => employee.emp_id === "E00004")?.monthly_salary).toBe(12100);
    await expect(store.applyRoster([{ ...rows[0], monthly_salary: 10000, effective_date: "" }], { confirm: true })).rejects.toThrow(/生效日期/);
  });

  it("六条写回红线都会拦住", async () => {
    const store = await demo();
    const before = await store.loadMaster();
    await expect(store.commitDraft({
      event_type: "si_base_adjust",
      status: "confirmed",
      source: "si-hf-calculator",
      emp_id: LOCKED_PAYROLL_EMP,
      payload: { si_base: 20000, severance_n_base: 999 },
    })).rejects.toThrow(/调基不能改写经济补偿金/);
    await store.commitDraft({
      event_type: "si_base_adjust",
      status: "confirmed",
      source: "si-hf-calculator",
      emp_id: LOCKED_PAYROLL_EMP,
      payload: { si_base: 20000, hf_base: 20000 },
    });
    const adjusted = await store.loadMaster();
    expect(severanceNBase(adjusted, LOCKED_PAYROLL_EMP, "2026-12-03").average).toBe(severanceNBase(before, LOCKED_PAYROLL_EMP, "2026-12-03").average);
    expect(adjusted.monthly_payroll).toEqual(before.monthly_payroll);

    await expect(store.commitDraft({
      event_type: "performance_calibration",
      status: "confirmed",
      source: "performance-calibration",
      emp_id: "E00001",
      payload: { grade: "甲", coef: 1.2, nine_box: "超级明星" },
    })).rejects.toThrow(/不能自动覆盖人才盘点九宫格/);
    await store.commitDraft({
      event_type: "performance_calibration",
      status: "confirmed",
      source: "performance-calibration",
      emp_id: "E00001",
      payload: { grade: "甲", coef: 1.2 },
    });
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00001")?.nine_box).toBe("中坚");

    await expect(store.commitDraft({
      event_type: "org_flatten_suggestion",
      status: "confirmed",
      source: "org-span",
      emp_id: "E00004",
      payload: { manager_emp_id: "E00001", apply_reporting_line: true },
    })).rejects.toThrow(/压平建议在人工确认前不能修改汇报关系/);
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00004")?.manager_emp_id).toBe("E00002");
    await expect(store.commitDraft({
      event_type: "reporting_line_change",
      status: "confirmed",
      source: "org-span",
      emp_id: "E00004",
      effective_date: "2026-12-03",
      payload: { manager_emp_id: "E00001", human_confirmed: false },
    })).rejects.toThrow(/尚未经人工确认/);

    await expect(store.commitDraft({
      event_type: "dismissal_writeback",
      status: "confirmed",
      source: "severance-risk",
      emp_id: "E00012",
      payload: { leave_date: "2026-12-03", leave_type: "过失解除", auto_execute: true },
    })).rejects.toThrow(/严禁自动执行解除写回/);
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00012")?.status).toBe("active");

    await expect(store.commitDraft({
      event_type: "payroll_sandbox_write",
      status: "confirmed",
      source: "payroll-sandbox",
      emp_id: LOCKED_PAYROLL_EMP,
      payload: { period: LOCKED_PAYROLL_PERIOD, gross_pay: 1, net_pay: 1, status: "draft" },
    })).rejects.toThrow(/已锁定的月度工资不能覆盖/);
    expect((await store.loadMaster()).monthly_payroll.find((row) => row.period === LOCKED_PAYROLL_PERIOD && row.emp_id === LOCKED_PAYROLL_EMP)?.gross_pay).toBe(14880);

    await expect(store.commitDraft({
      event_type: "bonus_optimization",
      status: "confirmed",
      source: "bonus-sandbox",
      emp_id: "E00001",
      payload: { original_bonus: 20000, suggested_bonus: 15000 },
    })).rejects.toThrow(/差额必须写入次月或季度待发项/);
    await store.commitDraft({
      event_type: "bonus_optimization",
      status: "confirmed",
      source: "bonus-sandbox",
      emp_id: "E00001",
      payload: { original_bonus: 20000, suggested_bonus: 15000, pending_payout: { amount: 5000, target_period: "2027-01" } },
    });
    const bonus = await store.loadMaster();
    expect(bonus.pending_payouts).toEqual([expect.objectContaining({ emp_id: "E00001", amount: 5000, target_period: "2027-01" })]);
    expect(bonus.monthly_payroll.find((row) => row.period === LOCKED_PAYROLL_PERIOD)?.gross_pay).toBe(14880);
  });

  it("状态机只接受合法转换，调薪必须带生效日", async () => {
    const store = await demo();
    await expect(store.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00001",
      payload: { monthly_salary: 23000 },
    })).rejects.toThrow(/必须填写生效日期/);
    await expect(store.commitDraft({
      event_type: "regularize",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00001",
      payload: { regular_date: "2026-12-03" },
    })).rejects.toThrow(/只有试用期/);
    await expect(store.commitDraft({
      event_type: "resign",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00013",
      payload: { leave_date: "2026-12-03", leave_type: "主动离职", manual_hr_confirmed: true },
    })).rejects.toThrow(/撤回录用/);
    await store.commitDraft({
      event_type: "regularize",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00005",
      payload: { regular_date: "2026-12-15" },
    });
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00005")?.status).toBe("active");
    const draftSalary = (await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00002")?.monthly_salary;
    await store.commitDraft({
      event_type: "change_assignment",
      status: "draft",
      source: "roster-manual",
      emp_id: "E00002",
      effective_date: "2026-12-03",
      payload: { monthly_salary: 40000 },
    });
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00002")?.monthly_salary).toBe(draftSalary);
    await expect(store.commitDraft({
      event_type: "change_assignment",
      status: "rejected",
      source: "roster-manual",
      emp_id: "E00002",
      payload: { monthly_salary: 1 },
    })).rejects.toThrow(/只有已确认的结论/);
  });

  it("全局规则默认计薪天数，正式库保存时四层一起落盘", async () => {
    const store = await demo();
    const rules = await store.getGlobalRules();
    expect(rules.pay_days).toBe(21.75);
    expect(rules.work_hours_per_day).toBe(8);
    expect(rules.overtime_warn_hours).toBe(36);
    expect(rules.city_configs.every((city) => city.example_only && city.disclaimer.includes("示例"))).toBe(true);
    const saves: unknown[] = [];
    const real = createStore({
      mode: "real",
      initial: await store.loadMaster(),
      persistence: {
        async save(master) {
          saves.push(master);
        },
        async saveSnapshot() {},
        async listSnapshots() { return []; },
        async loadSnapshot() { return null; },
      },
    });
    await real.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: LOCKED_PAYROLL_EMP,
      effective_date: "2026-12-01",
      payload: { social_city_code: "EX-BA" },
    });
    const saved = saves[0] as Awaited<ReturnType<typeof store.loadMaster>>;
    expect(saved.monthly_payroll.find((row) => row.period === LOCKED_PAYROLL_PERIOD)?.gross_pay).toBe(14880);
    expect(saved.rules_global.pay_days).toBe(21.75);
    expect(saved.candidates.length).toBeGreaterThan(0);
    expect(saved.employees.length).toBeGreaterThan(0);
  });

  it("标准模板能映射列", () => {
    const rows = readRosterSheet(rosterTemplateBuffer());
    const mapping = suggestMapping(Object.keys(rows[0] ?? {}));
    expect(mapping.emp_id).toBe("工号");
    expect(mapping.name).toBe("姓名");
    const parsed = mapRecords(rows, mapping);
    expect(parsed[0]?.name).toBe("示例姓名");
    expect(parsed[0]?.status).toBe("在职");
  });
});

describe("验收回改", () => {
  it("梁候舟沿用 E00013 办理入职，不另造工号", async () => {
    const store = await demo();
    const before = await store.loadMaster();
    expect(listOnJob(before)).toHaveLength(11);
    expect(countHeadcount(before)).toBe(13);
    await store.commitDraft({
      event_type: "onboard",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00013",
      payload: {
        emp_id: "E00013",
        name: "梁候舟",
        as_status: "probation",
        hire_date: "2026-12-18",
        monthly_salary: 9000,
      },
    });
    const after = await store.loadMaster();
    const rows = after.employees.filter((employee) => employee.emp_id === "E00013");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "梁候舟", status: "probation", monthly_salary: 9000 });
    expect(after.employees.filter((employee) => employee.name === "梁候舟")).toHaveLength(1);
    expect(listOnJob(after)).toHaveLength(12);
    expect(listPayrollPopulation(after).some((employee) => employee.emp_id === "E00013")).toBe(true);
    expect(listAttendancePopulation(after).some((employee) => employee.emp_id === "E00013")).toBe(true);
    expect(listOrgHealthPopulation(after).some((employee) => employee.emp_id === "E00013")).toBe(true);
    expect(after.employees.some((employee) => employee.emp_id === "E00013" && employee.status === "pending_onboard")).toBe(false);
    expect(after.candidates.some((candidate) => candidate.name === "许南星" && candidate.status === "pending_onboard" && !candidate.emp_id)).toBe(true);
    expect(countHeadcount(after)).toBe(13);
  });

  it("撤回已有工号的待入职会释放编制，且不留下重复人员，也不算离职", async () => {
    const store = await demo();
    expect(countHeadcount(await store.loadMaster())).toBe(13);
    await store.commitDraft({
      event_type: "withdraw_offer",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00013",
      payload: { emp_id: "E00013" },
    });
    const after = await store.loadMaster();
    expect(countHeadcount(after)).toBe(12);
    expect(after.employees.filter((employee) => employee.emp_id === "E00013" || employee.name === "梁候舟")).toHaveLength(0);
    expect(after.employees.some((employee) => employee.status === "resigned" && employee.name === "梁候舟")).toBe(false);
    expect(listOnJob(after)).toHaveLength(11);
  });

  it("导入待入职加工号后，办理入职或撤回都沿用该工号", async () => {
    const store = await demo();
    await store.applyRoster([{
      emp_id: "E00020",
      name: "乔晚来",
      status: "待入职",
      legal_entity_id: "LE-CW",
      legal_entity_name: "澄湾咨询服务有限公司",
      dept_id: "D01",
      position_id: "POS-AS",
      job_level: "P3",
    }], { confirm: true });
    let master = await store.loadMaster();
    expect(master.employees.filter((employee) => employee.emp_id === "E00020" && employee.status === "pending_onboard")).toHaveLength(1);
    await store.commitDraft({
      event_type: "onboard",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00020",
      payload: { emp_id: "E00020", name: "乔晚来", as_status: "active", hire_date: "2026-12-20", monthly_salary: 8800 },
    });
    master = await store.loadMaster();
    expect(master.employees.filter((employee) => employee.emp_id === "E00020")).toHaveLength(1);
    expect(master.employees.find((employee) => employee.emp_id === "E00020")?.status).toBe("active");
    expect(master.employees.filter((employee) => employee.name === "乔晚来")).toHaveLength(1);

    await store.applyRoster([{
      emp_id: "E00021",
      name: "温见山",
      status: "待入职",
      legal_entity_id: "LE-LJ",
      dept_id: "D03",
    }], { confirm: true });
    const occupied = countHeadcount(await store.loadMaster());
    await store.commitDraft({
      event_type: "withdraw_offer",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00021",
      payload: { emp_id: "E00021" },
    });
    const after = await store.loadMaster();
    expect(countHeadcount(after)).toBe(occupied - 1);
    expect(after.employees.filter((employee) => employee.emp_id === "E00021" || employee.name === "温见山")).toHaveLength(0);
  });

  it("未确认的迁移预览不能在切换后写进另一套库", async () => {
    const demoStore = await demo();
    const real = createStore({
      mode: "real",
      initial: createEmptyMaster(),
      persistence: {
        async save() {},
        async saveSnapshot() {},
        async listSnapshots() { return []; },
        async loadSnapshot() { return null; },
      },
    });
    const demoPack = await demoStore.exportMigration();
    await confirmMigration(demoStore, stageMigration("demo", demoPack));
    expect((await demoStore.loadMaster()).employees.find((employee) => employee.emp_id === "E00001")?.name).toBe("苏晚晴");
    const stagedDemo = stageMigration("demo", demoPack);
    expect(stageMigration("demo", demoPack).mode).toBe("demo");
    expect(discardMigrationOnSwitch(stagedDemo, "real")).toBeNull();
    await expect(confirmMigration(real, stagedDemo)).rejects.toThrow(/当前正在查看的那一套库/);
    expect((await real.loadMaster()).employees).toEqual([]);
    expect((await demoStore.loadMaster()).employees.find((employee) => employee.emp_id === "E00001")?.name).toBe("苏晚晴");

    const realPack = await real.exportMigration();
    const stagedReal = stageMigration("real", realPack);
    await expect(confirmMigration(demoStore, stagedReal)).rejects.toThrow(/当前正在查看的那一套库/);
    expect((await demoStore.loadMaster()).employees.find((employee) => employee.emp_id === "E00003")?.monthly_salary).toBe(14880);
    expect((await real.loadMaster()).legal_entities).toEqual([]);
  });

  it("回滚时间按上海时区显示，只改职级时履历写调整职级", async () => {
    expect(formatInShanghai("2026-12-03T00:30:00.000Z")).toBe("2026-12-03 08:30");
    const store = await demo();
    await store.commitDraft({
      event_type: "change_assignment",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00004",
      effective_date: "2026-12-03",
      payload: { job_level: "P5", reason: "调岗、调薪或改汇报对象" },
    });
    const history = (await store.loadMaster()).salary_history.filter((row) => row.emp_id === "E00004");
    expect(history.at(-1)).toMatchObject({ change_type: "level", reason: "调整职级", job_level: "P5" });
    expect((await store.loadMaster()).employees.find((employee) => employee.emp_id === "E00011")?.job_level).toBe("P3");
  });

  it("已有工号的待入职不填月薪，入职后仍是未填而不是 0 元", async () => {
    const store = await demo();
    const before = findByEmpId(await store.loadMaster(), "E00013");
    expect(before?.status).toBe("pending_onboard");
    expect(isSalaryFilled(before?.monthly_salary, before?.status)).toBe(false);
    expect(formatSalary(before?.monthly_salary, before?.status)).toBe("—");
    await store.commitDraft({
      event_type: "onboard",
      status: "confirmed",
      source: "roster-manual",
      emp_id: "E00013",
      payload: {
        emp_id: "E00013",
        name: "梁候舟",
        as_status: "probation",
        hire_date: "2026-12-20",
      },
    });
    const after = await store.loadMaster();
    const person = findByEmpId(after, "E00013");
    expect(person?.status).toBe("probation");
    expect(person?.monthly_salary).toBeNull();
    expect(isSalaryFilled(person?.monthly_salary, person?.status)).toBe(false);
    expect(formatSalary(person?.monthly_salary, person?.status)).toBe("—");
    expect(formatSalary(person?.monthly_salary, person?.status)).not.toContain("0.00");
    const history = after.salary_history.filter((row) => row.emp_id === "E00013");
    expect(history.at(-1)?.monthly_salary).toBeNull();
    expect(formatSalary(history.at(-1)?.monthly_salary)).toBe("—");
    const pack = await store.exportMigration();
    expect(pack.layers.employees.find((employee) => employee.emp_id === "E00013")?.monthly_salary).toBeNull();
    expect(JSON.stringify(pack.layers.employees.find((employee) => employee.emp_id === "E00013"))).not.toContain('"monthly_salary":0');
    expect(findByEmpId(after, "E00005")?.monthly_salary).toBe(8600);
  });

  it("无工号且无期望月薪的候选人，办理入职不填月薪也不会写成 0", async () => {
    const store = await demo();
    await store.commitDraft({
      event_type: "confirm_offer",
      status: "confirmed",
      source: "roster-manual",
      payload: {
        name: "空薪候选",
        legal_entity_id: "LE-CW",
        legal_entity_name: "澄湾咨询服务有限公司",
        dept_id: "D01",
        position_id: "POS-AS",
        planned_onboard_date: "2026-12-28",
      },
    });
    const pending = (await store.loadMaster()).candidates.find((candidate) => candidate.name === "空薪候选");
    expect(pending?.emp_id).toBeNull();
    expect(pending?.expected_monthly_salary ?? null).toBeNull();
    await store.commitDraft({
      event_type: "onboard",
      status: "confirmed",
      source: "roster-manual",
      candidate_id: pending?.candidate_id,
      payload: {
        candidate_id: pending?.candidate_id,
        name: "空薪候选",
        as_status: "probation",
        hire_date: "2026-12-28",
      },
    });
    const hired = (await store.loadMaster()).employees.find((employee) => employee.name === "空薪候选");
    expect(hired?.status).toBe("probation");
    expect(hired?.monthly_salary).toBeNull();
    expect(formatSalary(hired?.monthly_salary, hired?.status)).toBe("—");
    expect(formatSalary(hired?.monthly_salary, hired?.status)).not.toContain("0.00");
    expect((await store.loadMaster()).candidates.find((candidate) => candidate.name === "许南星")?.expected_monthly_salary).toBe(8000);
  });
});
