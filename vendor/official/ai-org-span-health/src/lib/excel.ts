import * as XLSX from "xlsx";
import type { Diagnosis } from "../types";
import type { Rules } from "./rules";
import type { Summary } from "./summary";
import { anomalySentence, formatPct, formatSpan, headcountSentence, potentialSentence, salarySentence, spanSentence } from "./sentences";

function spanLabel(kind: Diagnosis["nodes"][number]["spanKind"]): string {
  if (kind === "narrow") return "过窄";
  if (kind === "wide") return "过宽";
  if (kind === "healthy") return "健康";
  return "无下属";
}

export function buildDiagnosisWorkbook(diagnosis: Diagnosis, rules: Rules, summary: Summary): XLSX.WorkBook {
  const book = XLSX.utils.book_new();
  const overview = XLSX.utils.aoa_to_sheet([
    ["项目", "结果"],
    ["组织总人数与汇报层级", headcountSentence(diagnosis.total, diagnosis.maxDepth, rules.maxDepth)],
    ["平均管理幅度与官兵比", diagnosis.total ? spanSentence(diagnosis.avgSpan, diagnosis.officerRatio, rules.officerRatioLimit) : ""],
    ["异常管理节点", anomalySentence(diagnosis.narrow.length, diagnosis.wide.length)],
    ["组织精简潜力", potentialSentence(diagnosis.microCount, rules.minSpan, diagnosis.flattenedDepth, diagnosis.maxDepth)],
    ["管理层薪酬", salarySentence(diagnosis.salaryRatio)],
    ["管理者人数", diagnosis.managerByRankCount],
    ["平均管理幅度", diagnosis.avgSpan == null ? "" : `1:${formatSpan(diagnosis.avgSpan)}`],
    ["官兵比", diagnosis.total ? formatPct(diagnosis.officerRatio) : ""],
    ["健康下限", rules.minSpan],
    ["健康上限", rules.maxSpan],
    ["最大健康层级", rules.maxDepth],
    ["官兵比红线", rules.officerRatioLimit],
    ["识别词", rules.managerPrefixes.join("/")],
  ]);
  XLSX.utils.book_append_sheet(book, overview, "诊断总览");

  const peopleRows: (string | number)[][] = [
    ["姓名", "岗位", "部门", "职级", "汇报对象", "月薪", "层级", "直属人数", "全部下属人数", "是否管理者", "幅度判断", "是否位于超层路径", "诊断说明", "数据行号"],
  ];
  for (const node of diagnosis.nodes) {
    peopleRows.push([
      node.person.name,
      node.person.title,
      node.person.dept,
      node.person.rank,
      node.person.managerName,
      node.person.salary ?? "",
      node.depth,
      node.direct,
      node.descendantCount,
      node.managerByRank ? "是" : "否",
      spanLabel(node.spanKind),
      node.onDeepPath ? "是" : "否",
      node.warning || (node.onDeepPath ? "位于超过健康层级的汇报路径" : ""),
      node.person.rowNumber,
    ]);
  }
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(peopleRows), "人员诊断明细");

  const deptRows: (string | number)[][] = [["部门", "人数", "管理者人数", "官兵比", "平均管理幅度", "过窄人数", "过宽人数", "管理层薪酬占比"]];
  for (const dept of diagnosis.depts) {
    deptRows.push([
      dept.dept,
      dept.headcount,
      dept.managerCount,
      formatPct(dept.officerRatio),
      dept.avgSpan == null ? "" : `1:${formatSpan(dept.avgSpan)}`,
      dept.narrow,
      dept.wide,
      dept.salaryRatio == null ? "" : formatPct(dept.salaryRatio),
    ]);
  }
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(deptRows), "部门诊断");

  const summaryRows: string[][] = [["板块", "内容"]];
  for (const block of [summary.bloat, summary.officers, summary.overload, summary.advice]) {
    summaryRows.push([block.title, block.lines.join("\n")]);
  }
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(summaryRows), "老板摘要");
  book.Props = { Title: "组织架构诊断明细", Author: "李维天" };
  return book;
}

export function downloadDiagnosis(diagnosis: Diagnosis, rules: Rules, summary: Summary) {
  XLSX.writeFile(buildDiagnosisWorkbook(diagnosis, rules, summary), "组织架构诊断明细.xlsx");
}
