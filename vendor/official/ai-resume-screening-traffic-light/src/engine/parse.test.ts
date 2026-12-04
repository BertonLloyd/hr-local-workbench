import { describe, expect, it } from "vitest";
import { utils, write } from "xlsx";
import {
  applyMapping,
  parseExperience,
  parseResumeText,
  parseSalaryYuan,
  readSpreadsheet,
  rowsForPreview,
  suggestMapping,
} from "./parse";
import { monthsBetween } from "./dates";

describe("数字按各自口径解析", () => {
  it("期望月薪保留合法大数，不截成 1000", () => {
    expect(parseSalaryYuan(180000)).toBe(180000);
    expect(parseSalaryYuan("100000")).toBe(100000);
    expect(parseSalaryYuan("35000")).toBe(35000);
    expect(parseSalaryYuan("35,000")).toBe(35000);
    expect(parseSalaryYuan("2.5万")).toBe(25000);
    expect(parseSalaryYuan("22000元")).toBe(22000);
  });

  it("空窗月数按起止月计算，8 个月不会变成 1", () => {
    expect(monthsBetween("2022-01", "2022-09")).toBe(8);
    const parsed = parseExperience("甲公司|薪酬专员|2020-01|2022-01|制造|否；乙公司|薪酬主管|2022-09|至今|互联网|否");
    expect(parsed.unparsed).toBe(false);
    expect(parsed.stints).toHaveLength(2);
    expect(monthsBetween(parsed.stints[0]?.end ?? "", parsed.stints[1]?.start ?? "")).toBe(8);
  });
});

describe("智能列映射与整表导入", () => {
  const headers = ["人员姓名", "学历层次", "希望月收入", "过往履历", "技能关键字", "现居城市"];
  const names = ["沈澄*", "韩露*", "冯启*", "蒋宁*", "蔡琳*", "潘哲*", "魏清*", "董凯*"];
  const salaries = [18000, 25300, 80000, 12000, 300000, 22000, 16500, 45000];

  function table() {
    return names.map((name, index) => ({
      人员姓名: name,
      学历层次: index % 2 === 0 ? "本科" : "硕士",
      希望月收入: String(salaries[index]),
      过往履历: "星澜精密|薪酬专员|2019-03|2022-08|制造|否；云栖网络|薪酬主管|2022-09|至今|互联网|否",
      技能关键字: "薪酬体系、绩效考核",
      现居城市: "杭州",
    }));
  }

  it("表头不一致时给出可改的映射，并保留全部行", () => {
    const mapping = suggestMapping(headers);
    expect(mapping.name).toBe("人员姓名");
    expect(mapping.education).toBe("学历层次");
    expect(mapping.expectedSalary).toBe("希望月收入");
    expect(mapping.experience).toBe("过往履历");
    const rows = table();
    expect(rowsForPreview(rows)).toHaveLength(8);
    expect(rowsForPreview(rows).map((row) => row["人员姓名"])).toEqual(names);
    const imported = applyMapping(rows, mapping);
    expect(imported.errors).toEqual([]);
    expect(imported.resumes).toHaveLength(8);
    expect(imported.resumes.map((item) => item.name)).toEqual(names);
    expect(imported.resumes.map((item) => item.expectedSalary)).toEqual(salaries);
    expect(new Set(imported.resumes.map((item) => item.name[0])).size).toBe(8);
  });

  it("从表格读回时，十万月薪仍是十万", () => {
    const sheet = utils.aoa_to_sheet([
      ["姓名", "学历", "期望月薪（元）", "工作经历"],
      ["范例甲*", "本科", 100000, "甲公司|薪酬专员|2018-01|至今|互联网|否"],
      ["范例乙*", "硕士", 180000, "乙公司|绩效主管|2016-04|2021-04|金融|否；丙公司|薪酬经理|2021-05|至今|制造|否"],
    ]);
    const book = utils.book_new();
    utils.book_append_sheet(book, sheet, "候选人汇总");
    const buffer = write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const readBack = readSpreadsheet(buffer);
    expect(rowsForPreview(readBack.rows)).toHaveLength(2);
    const mapping = suggestMapping(readBack.headers);
    const imported = applyMapping(readBack.rows, mapping);
    expect(imported.resumes.map((item) => item.expectedSalary)).toEqual([100000, 180000]);
  });

  it("缺姓名的行会报错，其余行仍全部导入", () => {
    const rows = table();
    rows.splice(3, 0, { ...rows[0]!, 人员姓名: "" });
    const imported = applyMapping(rows, suggestMapping(headers));
    expect(imported.resumes).toHaveLength(8);
    expect(imported.errors).toHaveLength(1);
  });
});

describe("纯文本简历", () => {
  it("解析脱敏姓名、月薪和两段经历", () => {
    const text = [
      "姓名：魏清*",
      "学历：硕士",
      "专业：人力资源管理",
      "毕业院校：清澜大学",
      "期望月薪：28000",
      "技能关键词：薪酬体系、绩效考核、激励方案",
      "城市：苏州",
      "工作经历：",
      "星澜精密|薪酬专员|2018-07|2021-06|制造|否",
      "云栖网络|薪酬主管|2021-07|至今|互联网|否",
    ].join("\n");
    const parsed = parseResumeText(text, "魏清.txt");
    expect(parsed.error).toBeNull();
    expect(parsed.resume?.name).toBe("魏清*");
    expect(parsed.resume?.education).toBe("硕士");
    expect(parsed.resume?.expectedSalary).toBe(28000);
    expect(parsed.resume?.stints).toHaveLength(2);
    expect(parsed.resume?.stints[1]?.end).toBeNull();
  });
});
