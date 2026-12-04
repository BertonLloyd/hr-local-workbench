import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { calculateAll } from "./calc.ts";
import { defaultRules } from "./cities.ts";
import { demoEmployees } from "./demo.ts";
import {
  applyMapping,
  buildDepartmentWorkbook,
  buildPersonalWorkbook,
  employeesFromRows,
  guessMapping,
  matrixFromWorkbook,
  readPayroll,
  workbookSheet,
} from "./excel.ts";

function workbookBytes(rows: unknown[][]): Uint8Array {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(book, sheet, "工资表");
  return XLSX.write(book, { type: "array", bookType: "xlsx" }) as Uint8Array;
}

describe("工资表导入", () => {
  it("智能列映射识别中文表头，并保留全部行和合法小数", () => {
    const header = ["姓名", "部门", "原缴费基数", "原公积金缴费基数", "上年度月均工资"];
    const body = Array.from({ length: 80 }, (_, index) => {
      const wage = index === 0 ? 10000.5 : 8000 + index * 100;
      return [`员${index}`, index % 2 === 0 ? "研发部" : "销售部", 9000, "", wage];
    });
    body[10] = ["员10", "研发部", 9000, "", 80001];
    body.push(["", "", "", "", ""]);
    body.push(["缺金额", "职能部", "不是数字", "", 12000]);
    const bytes = workbookBytes([header, ...body]);
    const parsed = readPayroll(bytes);
    expect(parsed.rows).toHaveLength(81);
    expect(parsed.blankRows).toBe(1);
    expect(parsed.rows[0]?.avgWage).toBe(10000.5);
    expect(parsed.rows[0]?.oldHfBase).toBeNull();
    const odd = parsed.rows.find((row) => row.avgWage === 80001);
    expect(odd?.avgWage).toBe(80001);
    const { employees, skipped } = employeesFromRows(parsed.rows);
    expect(employees).toHaveLength(80);
    expect(employees[0]?.oldHfBase).toBe(9000);
    expect(employees[0]?.avgWage).toBe(10000.5);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]?.issues.join("")).toContain("原缴费基数");
  });

  it("列顺序打乱后仍可手动重映射，不会截断后面的合法基数", () => {
    const matrix = [
      ["备注", "上年月均工资", "原基数", "科室", "职工姓名"],
      ["甲", "18888.75", "15000", "生产部", "甲*"],
      ["乙", "26000", "22000", "管理部", "乙*"],
    ];
    const mapping = guessMapping(matrix[0]!);
    expect(mapping.name).toBe(4);
    expect(mapping.avgWage).toBe(1);
    const applied = applyMapping(matrix, 0, mapping);
    expect(applied.rows).toHaveLength(2);
    expect(applied.rows[1]?.avgWage).toBe(26000);
    expect(applied.rows[0]?.oldSiBase).toBe(15000);
    expect(employeesFromRows(applied.rows).employees[0]?.avgWage).toBe(18888.75);
  });
});

describe("两份导出表", () => {
  const result = calculateAll(demoEmployees(), defaultRules());

  it("部门汇总含全部部门与合计，个人告知含 40 行且不改基数", () => {
    const dept = workbookSheet(buildDepartmentWorkbook(result, defaultRules()), "部门汇总");
    expect(dept[0]?.[0]).toBe("部门");
    expect(dept.some((row) => row[0] === "生产部")).toBe(true);
    expect(dept.some((row) => row[0] === "管理部")).toBe(true);
    expect(dept.at(-1)?.[0]).toBe("合计");
    expect(dept.at(-1)?.[1]).toBe(40);
    const personal = workbookSheet(buildPersonalWorkbook(result, defaultRules()), "告知明细");
    expect(personal).toHaveLength(41);
    const wei = personal.find((row) => row[0] === "卫*");
    expect(wei?.[5]).toBe(36348);
    expect(wei?.[7]).toBe("触顶封顶");
    const zhao = personal.find((row) => row[0] === "赵*");
    expect(zhao?.[2]).toBe(7162);
    expect(zhao?.[3]).toBe(4000);
    const bases = workbookSheet(buildDepartmentWorkbook(result, defaultRules()), "人员基数");
    expect(bases[0]?.[2]).toBe("原基数");
    expect(bases[0]?.[3]).toBe("原公积金基数");
    const zhaoDept = bases.find((row) => row[0] === "赵*");
    expect(zhaoDept?.[2]).toBe(7162);
    expect(zhaoDept?.[3]).toBe(4000);
  });

  it("能从导出的工作簿再读回矩阵", () => {
    const book = buildPersonalWorkbook(result, { ...defaultRules(), retroMonths: 3 });
    const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as Uint8Array;
    const { matrix } = matrixFromWorkbook(bytes);
    expect(matrix.length).toBeGreaterThan(40);
  });
});
