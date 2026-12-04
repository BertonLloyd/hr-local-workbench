import { utils, writeFile, type WorkBook } from "xlsx";
import type { JobProfile, Resume, ScoreResult, ScoringRules } from "../engine/types";
import { LIGHT_LABEL } from "../engine/types";

export const TEMPLATE_HEADERS = [
  "姓名",
  "学历",
  "专业",
  "毕业院校",
  "期望月薪（元）",
  "技能关键词",
  "工作经历",
  "城市",
  "手机",
  "邮箱",
  "备注",
] as const;

export function buildTemplateRows(): (string | number)[][] {
  return [
    [...TEMPLATE_HEADERS],
    [
      "示例甲*",
      "本科",
      "人力资源管理",
      "清澜大学",
      18000,
      "薪酬体系、绩效考核、激励方案、人力成本、薪酬调研",
      "星澜精密|薪酬专员|2018-07|2021-06|制造|否；云栖网络|薪酬主管|2021-07|至今|互联网|否",
      "杭州",
      "138****0001",
      "jia**@mail.local",
      "示例可删",
    ],
    [
      "示例乙*",
      "硕士",
      "劳动经济学",
      "启明学院",
      25300,
      "薪酬体系、绩效考核、激励方案、人力成本、薪酬调研、宽带薪酬",
      "衡石科技|薪酬专员|2016-03|2020-04|互联网|否；青禾医疗|薪酬绩效主管|2020-05|至今|医疗|否",
      "上海",
      "139****0002",
      "yi**@mail.local",
      "示例可删",
    ],
  ];
}

export function buildInstructionRows(): (string | number)[][] {
  return [
    ["填写说明"],
    ["1. 请删除示例甲*、示例乙* 两行后再导入本公司数据。"],
    ["2. 日期写成 2018-07，不要写成 2018年7月。在职结束时间写「至今」。"],
    ["3. 期望月薪只填数字，单位是元/月，不要写「元」「万」。"],
    ["4. 工作经历多段之间用中文分号；每段用竖线分成：公司|职位|开始|结束|行业|是否实习。"],
    ["5. 是否实习填「是」或「否」。应届管培可在最后一格写「应届」。"],
    ["6. 表头如果和模板不同，上传后用「智能列映射」对应，不要改软件。"],
  ];
}

export interface ExportRow {
  resume: Resume;
  result: ScoreResult;
}

export function buildInterviewRows(rows: ExportRow[], job: JobProfile, rules: ScoringRules): (string | number)[][] {
  const header = [
    "姓名",
    "应聘岗位",
    "综合匹配分",
    "信号灯",
    "专业技能",
    "行业经验",
    "岗位稳定性",
    "薪资匹配度",
    "成长潜力",
    "核心优势",
    "风险点",
    "专属追问1",
    "考察要点1",
    "专属追问2",
    "考察要点2",
    "专属追问3",
    "考察要点3",
    "价值观与文化匹配题",
    "业务深挖题",
  ];
  const body = rows.map(({ resume, result }) => {
    const questions = [0, 1, 2].flatMap((index) => {
      const item = result.questions[index];
      return [item?.question ?? "", item?.focus ?? ""];
    });
    return [
      resume.name,
      job.name,
      result.score,
      LIGHT_LABEL[result.light],
      result.dimensions.skill,
      result.dimensions.industry,
      result.dimensions.stability,
      result.dimensions.salary,
      result.dimensions.potential,
      result.advantage,
      result.riskTags.map((tag) => tag.text).join("；"),
      ...questions,
      rules.valueQuestions.filter((item) => item.trim()).join("\n"),
      rules.businessQuestions.filter((item) => item.trim()).join("\n"),
    ];
  });
  return [header, ...body];
}

function workbookFrom(sheets: Array<{ name: string; rows: (string | number)[][] }>): WorkBook {
  const book = utils.book_new();
  sheets.forEach((sheet) => {
    const worksheet = utils.aoa_to_sheet(sheet.rows);
    worksheet["!cols"] = sheet.rows[0]?.map((cell) => ({ wch: Math.min(40, Math.max(12, String(cell).length + 2)) }));
    utils.book_append_sheet(book, worksheet, sheet.name);
  });
  return book;
}

export function downloadTemplate(): void {
  const book = workbookFrom([
    { name: "候选人汇总", rows: buildTemplateRows() },
    { name: "填写说明", rows: buildInstructionRows() },
  ]);
  writeFile(book, "标准候选人汇总模板.xlsx");
}

export function downloadInterview(rows: ExportRow[], job: JobProfile, rules: ScoringRules): void {
  const book = workbookFrom([{ name: "面试评估表", rows: buildInterviewRows(rows, job, rules) }]);
  writeFile(book, `面试评估表-${job.name}.xlsx`);
}
