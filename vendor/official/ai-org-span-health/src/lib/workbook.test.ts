import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { builtinPeople } from "../data/builtinRoster";
import { diagnose } from "./diagnose";
import { buildDiagnosisWorkbook } from "./excel";
import { defaultRules } from "./rules";
import { buildSummary } from "./summary";
import { buildPreview, guessMapping, readFirstTable, templateWorkbook } from "./workbook";

describe("花名册读写", () => {
  it("模板能映射，并保留示例月薪", () => {
    const bytes = new Uint8Array(XLSX.write(templateWorkbook(), { type: "array", bookType: "xlsx" }));
    const table = readFirstTable(bytes);
    expect(table.sheetName).toBe("花名册");
    expect(table.rows).toHaveLength(2);
    const built = buildPreview(table, guessMapping(table.headers));
    expect(built.people.map((person) => person.salary)).toEqual([30000, 8000]);
  });

  it("预览保留全部合法人数和月薪，不截断", () => {
    const header = ["员工姓名", "直属上级", "所属部门", "职级", "月度薪酬"];
    const rows: unknown[][] = [header];
    for (let index = 0; index < 120; index += 1) {
      rows.push([`员工${index}`, index === 0 ? "" : "员工0", "研发中心", index === 0 ? "M8" : "P3", 8000 + index * 100]);
    }
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["说明"], ["不要把这一页当人员"]]), "填写说明");
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "花名册");
    const table = readFirstTable(new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx" })));
    expect(table.rows).toHaveLength(120);
    const built = buildPreview(table, guessMapping(table.headers));
    expect(built.previews).toHaveLength(120);
    expect(built.people).toHaveLength(120);
    expect(built.people[119]?.salary).toBe(8000 + 119 * 100);
    expect(built.people[119]?.name).toBe("员工119");
  });

  it("空月薪仍保留人员，无法识别的月薪不当成 0", () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ["姓名", "汇报对象", "部门", "职级", "月薪"],
      ["甲", "", "总经办", "M8", ""],
      ["乙", "甲", "总经办", "P3", "面议"],
      ["丙", "甲", "总经办", "P3", 12300],
    ]);
    sheet["!ref"] = "A1:E6";
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "花名册");
    const table = readFirstTable(new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx" })));
    expect(table.blankSkipped).toBe(2);
    const built = buildPreview(table, guessMapping(table.headers));
    expect(built.people.map((person) => [person.name, person.salary])).toEqual([
      ["甲", null],
      ["乙", null],
      ["丙", 12300],
    ]);
    expect(built.previews.find((row) => row.name === "乙")?.note).toContain("月薪无法识别");
  });

  it("诊断明细表写出 85 人，以及客服主管的直管人数", () => {
    const people = builtinPeople();
    const rules = defaultRules();
    const diagnosis = diagnose(people, rules);
    const book = buildDiagnosisWorkbook(diagnosis, rules, buildSummary(diagnosis, rules));
    const detail = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets["人员诊断明细"]);
    expect(detail).toHaveLength(85);
    const supervisor = detail.find((row) => row["姓名"] === "马晓棠");
    expect(supervisor?.["直属人数"]).toBe(19);
    expect(supervisor?.["幅度判断"]).toBe("过宽");
    const chief = detail.find((row) => row["姓名"] === "陈远舟");
    expect(chief?.["月薪"]).toBe(120000);
    const overview = XLSX.utils.sheet_to_json<Record<string, string>>(book.Sheets["诊断总览"]);
    const text = overview.map((row) => row["结果"]).join("\n");
    expect(text).toContain("85人 ｜ 最深 6 层 🔴 超标");
    expect(text).toContain("发现 4 处管理过窄、1 处管理过宽！");
    const depts = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets["部门诊断"]);
    const service = depts.find((row) => row["部门"] === "客户服务部");
    expect(service?.["平均管理幅度"]).toBe("1:11.5");
  });
});
