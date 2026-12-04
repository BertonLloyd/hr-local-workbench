import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { DEMO_HEADLINE, MANUAL_SECTIONS } from "../content/copy.ts";
import { datesOf } from "./calendar2027.ts";
import { buildHeadline, classifyDate, filterRows, summarize } from "./calculate.ts";
import { DEMO_CASES, demoEmployees } from "./demo.ts";
import {
  buildAnomalyWorkbook,
  buildDetailWorkbook,
  buildEmployees,
  previewLines,
  splitHeader,
  suggestMapping,
  TEMPLATE_HEADERS,
} from "./excel.ts";
import { roundMoney } from "./money.ts";
import {
  abandonDraft,
  applySpringPreset,
  commitDraft,
  defaultRules,
  editDraft,
  normalizeRules,
} from "./rules.ts";
import type { BaseMode, Employee } from "./types.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

function employee(partial: Partial<Employee>): Employee {
  return {
    id: "T01",
    name: "测*试",
    department: "测试组",
    period: "2027-03",
    baseSalary: 21750,
    grossSalary: 21750,
    netSalary: 21750,
    customBase: null,
    recognizedStatutoryHours: null,
    personalLeaveDays: 0,
    sickLeaveDays: 0,
    missingPunchCount: 0,
    daily: [],
    weekdayHours: 0,
    restHours: 0,
    statutoryHours: 0,
    ...partial,
  };
}

function expectHundreds(value: number) {
  expect(Number.isInteger(value)).toBe(true);
  expect(Math.abs(value) % 100).toBe(0);
}

describe("三薪与扣款", () => {
  const rules = defaultRules();

  it("按 21.75 和 8 小时核算 150%、200%、300%", () => {
    const row = summarize([employee({ weekdayHours: 8, restHours: 4, statutoryHours: 8, recognizedStatutoryHours: 0, period: "2027-02" })], rules, "cash").rows[0];
    expect(row?.hourly).toBe(125);
    expect(row?.pay150).toBe(1500);
    expect(row?.pay200).toBe(1000);
    expect(row?.pay300).toBe(3000);
    expect(row?.payable).toBe(5500);
    expect(row?.tags).toContain("missed-triple");
  });

  it("法定三薪在调休方式下仍然计发 3 倍", () => {
    const person = employee({ weekdayHours: 8, restHours: 4, statutoryHours: 8, recognizedStatutoryHours: 8 });
    const cash = summarize([person], rules, "cash");
    const comp = summarize([person], rules, "comp");
    expect(comp.pay300).toBe(cash.pay300);
    expect(comp.pay300).toBe(3000);
    expect(comp.payable).toBe(roundMoney(cash.payable - cash.pay200));
    expect(comp.savings).toBe(cash.pay200);
    expect(comp.rows[0]?.payable).toBe(4500);
  });

  it("事假按 21.75 扣，病假默认发 80% 并有最低工资保底", () => {
    const personal = summarize([employee({ personalLeaveDays: 1 })], rules, "cash").rows[0];
    expect(personal?.personalDeduct).toBe(1000);
    const sick = summarize([employee({ sickLeaveDays: 2 })], rules, "cash").rows[0];
    expect(sick?.sickFloorApplied).toBe(false);
    expect(sick?.sickDeduct).toBe(400);
    const low = summarize([employee({ baseSalary: 3000, grossSalary: 3000, netSalary: 3000, sickLeaveDays: 1 })], rules, "cash").rows[0];
    const daily = 3000 / 21.75;
    const minimumDaily = 2740 / 21.75;
    expect(minimumDaily).toBeGreaterThan(daily * 0.8);
    expect(low?.sickFloorApplied).toBe(true);
    expect(low?.sickDeduct).toBe(roundMoney((daily - minimumDaily) * 1));
    expect(low?.sickDeduct ?? 0).toBeLessThan(roundMoney(daily * 0.2));
  });

  it("刚好 36 小时不预警，超过才标", () => {
    expect(summarize([employee({ weekdayHours: 36 })], rules, "cash").overCount).toBe(0);
    expect(summarize([employee({ weekdayHours: 36.01 })], rules, "cash").overCount).toBe(1);
    const spring = summarize([employee({ weekdayHours: 40, period: "2027-02" })], rules, "cash");
    expect(spring.headline).toBe("发现 1 人异常｜含 0 人春节三薪漏算、1 人月加班超 36h！");
    const other = summarize([employee({ weekdayHours: 40, period: "2027-05" })], rules, "cash");
    expect(other.headline).toContain("法定三薪漏算");
  });
});

describe("2027 年日历", () => {
  const rules = defaultRules();

  it("默认勾选春节初一至初四，并保留除夕", () => {
    expect(rules.tripleDates).toEqual(expect.arrayContaining(["2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"]));
    expect(rules.tripleDates).not.toContain("2027-02-10");
    expect(rules.tripleDates).toHaveLength(14);
    expect(rules.publicRestDates).toEqual(expect.arrayContaining(["2027-02-10", "2027-05-03", "2027-10-04"]));
    expect(rules.makeupWorkDates).toEqual(expect.arrayContaining(["2027-01-31", "2027-02-14", "2027-05-08", "2027-09-26", "2027-10-09"]));
    expect(datesOf("triple")).toHaveLength(14);
  });

  it("三薪优先于周末，调休上班把周日当成工作日", () => {
    expect(classifyDate("2027-02-06", rules)).toBe("statutory");
    expect(classifyDate("2027-02-09", rules)).toBe("statutory");
    expect(classifyDate("2027-02-10", rules)).toBe("rest");
    expect(classifyDate("2027-02-14", rules)).toBe("work");
    expect(classifyDate("2027-02-16", rules)).toBe("work");
    expect(classifyDate("2027-02-21", rules)).toBe("rest");
    expect(classifyDate("2027-05-01", rules)).toBe("statutory");
    expect(classifyDate("2027-10-01", rules)).toBe("statutory");
  });

  it("可以改成只计初一至初四，或改回法定除夕至初三", () => {
    const onlyFour = applySpringPreset(rules, "chuyi-to-chusi");
    expect(onlyFour.tripleDates).not.toContain("2027-02-05");
    expect(onlyFour.tripleDates).toEqual(expect.arrayContaining(["2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"]));
    expect(onlyFour.publicRestDates).toContain("2027-02-05");
    const legal = applySpringPreset(rules, "legal-chuxi-to-chusan");
    expect(legal.tripleDates).not.toContain("2027-02-09");
    expect(legal.publicRestDates).toContain("2027-02-09");
    expect(legal.makeupWorkDates).toContain("2027-02-14");
    const before = summarize(demoEmployees(), rules, "cash");
    const after = summarize(demoEmployees(), legal, "cash");
    expect(after.pay300).toBeLessThan(before.pay300);
    expect(after.pay200).toBeGreaterThan(before.pay200);
  });
});

describe("规则草稿", () => {
  it("放弃未生效修改会立刻回到已生效规则，而不是出厂默认", () => {
    let session = { effective: defaultRules(), draft: defaultRules() };
    session = editDraft(session, { payDays: 22 });
    session = commitDraft(session);
    expect(session.effective.payDays).toBe(22);
    session = editDraft(session, { payDays: 18, overtimeWarnHours: 20 });
    expect(session.draft.payDays).toBe(18);
    expect(session.effective.payDays).toBe(22);
    session = abandonDraft(session);
    expect(session.draft.payDays).toBe(22);
    expect(session.draft.overtimeWarnHours).toBe(36);
    expect(session.draft.payDays).not.toBe(21.75);
  });

  it("导入的发放比例写成 80 时按 80% 理解", () => {
    const rules = normalizeRules({ sickPayRatio: 80, payDays: 21.75 });
    expect(rules.sickPayRatio).toBe(0.8);
    expect(rules.tripleDates).toHaveLength(14);
  });
});

describe("30 人春节演示", () => {
  const summary = summarize(demoEmployees(), defaultRules(), "cash");

  it("人数、三类异常和首屏句子对得上", () => {
    expect(DEMO_CASES).toHaveLength(30);
    expect(summary.headcount).toBe(30);
    expect(summary.missedNames).toEqual(["周*宁", "吴*婷", "郑*凯", "孙*悦"]);
    expect(summary.overNames).toEqual(["冯*博", "陈*磊"]);
    expect(summary.punchNames).toEqual(["钱*芳", "褚*强", "卫*兰"]);
    expect(summary.anomalyCount).toBe(6);
    expect(summary.punchCount).toBe(3);
    expect(summary.headline).toBe(DEMO_HEADLINE);
    expect(buildHeadline(6, 4, 2, 36, true)).toBe(DEMO_HEADLINE);
    const punchRows = summary.rows.filter((row) => ["钱*芳", "褚*强", "卫*兰"].includes(row.name));
    expect(punchRows.every((row) => row.employee.sickLeaveDays > 0 && row.tags.includes("missing-punch"))).toBe(true);
    expect(punchRows.some((row) => row.tags.includes("missed-triple") || row.tags.includes("over-cap"))).toBe(false);
  });

  it("按日明细在默认规则下回到预定的三类小时", () => {
    for (const spec of DEMO_CASES) {
      const row = summary.rows.find((item) => item.employee.id === spec.id);
      expect(row?.workHours).toBe(spec.weekdayHours);
      expect(row?.restHours).toBe(spec.restHours);
      expect(row?.statutoryHours).toBe(spec.statutoryHours);
    }
  });

  it("默认基数的金额是整百，切换口径后也不出现角分", () => {
    const strictModes: BaseMode[] = ["base", "custom"];
    for (const mode of strictModes) {
      const result = summarize(demoEmployees(), { ...defaultRules(), baseMode: mode }, "cash");
      for (const row of result.rows) {
        expectHundreds(row.pay150);
        expectHundreds(row.pay200);
        expectHundreds(row.pay300);
        expectHundreds(row.payable);
        expectHundreds(row.absenceDeduct);
        expectHundreds(row.net);
      }
    }
    const modes: BaseMode[] = ["base", "gross", "net", "custom"];
    for (const mode of modes) {
      const result = summarize(demoEmployees(), { ...defaultRules(), baseMode: mode }, "cash");
      for (const row of result.rows) {
        for (const value of [row.pay150, row.pay200, row.pay300, row.payable, row.absenceDeduct, row.net]) {
          expect(Number.isInteger(value)).toBe(true);
        }
      }
      expect(result.payable).toBe(roundMoney(result.pay150 + result.pay200 + result.pay300));
      expect(result.savings).toBe(result.pay200);
    }
    const summary = summarize(demoEmployees(), defaultRules(), "cash");
    const comp = summarize(demoEmployees(), defaultRules(), "comp");
    expect(summary.payable).toBe(116000);
    expect(summary.pay150).toBe(34500);
    expect(summary.pay200).toBe(32000);
    expect(summary.pay300).toBe(49500);
    expect(summary.savings).toBe(32000);
    expect(summary.absenceDeduct).toBe(3400);
    expect(summary.net).toBe(112600);
    expect(comp.payable).toBe(84000);
    expect(comp.pay300).toBe(49500);
    expect(comp.net).toBe(80600);
  });

  it("筛选能看到缺卡的 3 人，但不改 6 人摘要", () => {
    const anomaly = filterRows(summary.rows, "anomaly", "");
    expect(anomaly.map((row) => row.name)).toEqual(expect.arrayContaining(["钱*芳", "褚*强", "卫*兰", "周*宁", "冯*博"]));
    expect(anomaly).toHaveLength(9);
    const triple = filterRows(summary.rows, "triple", "");
    expect(triple.find((row) => row.name === "钱*芳")).toBeUndefined();
    expect(triple.length).toBeGreaterThan(9);
  });
});

describe("导入不截断", () => {
  it("预览和导入保留全部行以及原有小时、天数、金额", () => {
    const headers = [...TEMPLATE_HEADERS];
    const mapping = suggestMapping(headers);
    expect(mapping.name).toBe(1);
    expect(mapping.weekdayHours).not.toBeNull();
    const body = Array.from({ length: 120 }, (_, index) => [
      `GH${index + 1}`,
      `测${index + 1}`,
      "仓储物流",
      123456.78,
      130000,
      120000,
      "",
      "40.5",
      0,
      48,
      0,
      15,
      2.5,
      1,
    ]);
    const { rows } = splitHeader([headers, ...body]);
    expect(rows).toHaveLength(120);
    const lines = previewLines(rows, mapping);
    expect(lines).toHaveLength(120);
    expect(lines[119]?.weekdayHours).toBe(40.5);
    expect(lines[119]?.statutoryHours).toBe(48);
    expect(lines[119]?.personalLeaveDays).toBe(15);
    expect(lines[119]?.sickLeaveDays).toBe(2.5);
    expect(lines[0]?.baseSalary).toBeCloseTo(123456.78, 2);
    const built = buildEmployees(lines);
    expect(built.employees).toHaveLength(120);
    expect(built.employees[50]?.weekdayHours).toBe(40.5);
    expect(built.employees[50]?.statutoryHours).toBe(48);
    expect(built.employees[50]?.personalLeaveDays).toBe(15);
    const checked = summarize([built.employees[50]!], defaultRules(), "cash").rows[0];
    expect(checked?.workHours).toBe(40.5);
    expect(checked?.statutoryHours).toBe(48);
  });
});

describe("导出 Excel", () => {
  function readSheet(book: XLSX.WorkBook): Record<string, string | number>[] {
    const sheet = book.Sheets[book.SheetNames[0] ?? ""];
    if (!sheet) return [];
    return XLSX.utils.sheet_to_json<Record<string, string | number>>(sheet);
  }

  function sumColumn(rows: Record<string, string | number>[], key: string): number {
    return rows.reduce((total, row) => total + Number(row[key] ?? 0), 0);
  }

  it("核算明细和异常名单与界面的人数、三类加班费一致", () => {
    const rules = defaultRules();
    const summary = summarize(demoEmployees(), rules, "cash");
    const detail = readSheet(buildDetailWorkbook(summary.rows, rules, "cash"));
    expect(detail).toHaveLength(summary.headcount);
    expect(detail).toHaveLength(30);
    expect(sumColumn(detail, "工作日加班费150%")).toBe(summary.pay150);
    expect(sumColumn(detail, "休息日加班费200%")).toBe(summary.pay200);
    expect(sumColumn(detail, "法定三薪加班费300%")).toBe(summary.pay300);
    expect(sumColumn(detail, "应付加班费")).toBe(summary.payable);
    expect(summary.pay150).toBe(34500);
    expect(summary.pay200).toBe(32000);
    expect(summary.pay300).toBe(49500);
    expect(summary.payable).toBe(116000);
    expect(summary.savings).toBe(32000);

    const anomaly = readSheet(buildAnomalyWorkbook(summary.rows, rules));
    const tagged = summary.rows.filter((row) => row.tags.length > 0);
    expect(anomaly.map((row) => String(row["脱敏姓名"]))).toEqual(tagged.map((row) => row.name));
    expect(anomaly.filter((row) => String(row["异常标签"]).includes("漏算三薪")).map((row) => String(row["脱敏姓名"]))).toEqual(["周*宁", "吴*婷", "郑*凯", "孙*悦"]);
    expect(anomaly.filter((row) => String(row["异常标签"]).includes("超时>36h")).map((row) => String(row["脱敏姓名"]))).toEqual(["冯*博", "陈*磊"]);
    expect(anomaly.filter((row) => String(row["异常标签"]).includes("缺卡未补")).map((row) => String(row["脱敏姓名"]))).toEqual(["钱*芳", "褚*强", "卫*兰"]);
    expect(sumColumn(anomaly, "应付加班费")).toBe(tagged.reduce((total, row) => total + row.payable, 0));
  });
});

describe("文案", () => {
  it("手册四个部分和按钮原文都在", () => {
    expect(MANUAL_SECTIONS.map((section) => section.title)).toEqual([
      "3 步上手",
      "21.75 与三薪算法说明",
      "字段说明",
      "常见问题",
    ]);
    const joined = MANUAL_SECTIONS.flatMap((section) => section.blocks.map((block) => `${block.heading ?? ""} ${block.text}`)).join("\n");
    expect(joined).toContain("加载春节30人演示考勤");
    expect(joined).toContain("导入考勤与薪资表");
    expect(joined).toContain("📖 使用手册");
    expect(joined).toContain("⚙️ 考勤规则配置");
    expect(joined).toContain("📥 下载标准考勤模板");
    expect(joined).toContain("智能列映射");
    expect(joined).toContain("默认已载入");
    expect(joined).toContain("30 人");
    expect(joined).not.toContain("简历");
    expect(joined).not.toContain("谈薪");
  });

  it("界面源码不出现仓库用户名和外链，文档里才写用户名", () => {
    const files = walk(join(root, "src")).filter((file) => /\.(ts|tsx|css)$/.test(file) && !file.endsWith(".test.ts"));
    files.push(join(root, "index.html"));
    const banned = [/BertonLloyd/, /https?:\/\//, /\bDemo\b/, /\bWorkflow\b/, /\bPrompt\b/, /\bLLM\b/, /\bAgent\b/, /二维码/];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const pattern of banned) {
        expect(text, file).not.toMatch(pattern);
      }
    }
    const readme = readFileSync(join(root, "README.md"), "utf8");
    const guide = readFileSync(join(root, "USER_GUIDE.md"), "utf8");
    expect(readme).toContain("BertonLloyd");
    expect(guide).toContain("BertonLloyd");
    expect(readme).toContain("李维天");
    expect(readme).toContain("Chrome");
    expect(readme).toContain("Edge");
    expect(readme).toContain("双击");
    expect(readme).not.toContain("localhost");
    expect(guide).not.toContain("简历");
    expect(guide).not.toContain("谈薪");
    expect(guide).toContain("常见问题");
    expect(guide).not.toMatch(/^## FAQ$/m);
    expect(guide).toContain(DEMO_HEADLINE);
  });
});

function walk(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full));
    else found.push(full);
  }
  return found;
}
