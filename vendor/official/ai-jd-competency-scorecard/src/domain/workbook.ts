import * as XLSX from "xlsx";
import type { AppConfig, Position } from "./types";

export type ScorecardFormulas = {
  firstDataRow: number;
  rowFormulas: string[];
  totalCell: string;
  totalFormula: string;
  conclusionCell: string;
  conclusionFormula: string;
};

export function scorecardFormulas(count: number): ScorecardFormulas {
  const firstDataRow = 4;
  const rowFormulas = Array.from({ length: count }, (_, index) => {
    const row = firstDataRow + index;
    return `IF(K${row}="","",ROUND(K${row}*D${row}/100,2))`;
  });
  const end = firstDataRow + count - 1;
  const totalRow = firstDataRow + count;
  const conclusionRow = totalRow + 1;
  return {
    firstDataRow,
    rowFormulas,
    totalCell: `L${totalRow}`,
    totalFormula: `ROUND(SUM(L${firstDataRow}:L${end}),2)`,
    conclusionCell: `B${conclusionRow}`,
    conclusionFormula: `IF(L${totalRow}="","",IF(L${totalRow}>=参数!B1,"匹配",IF(L${totalRow}>=参数!B2,"待观察","差距过大")))`,
  };
}

function textCell(value: string | number): XLSX.CellObject {
  return typeof value === "number" ? { t: "n", v: value } : { t: "s", v: value };
}

export function buildScorecardWorkbook(position: Position, config: AppConfig): XLSX.WorkBook {
  const formulas = scorecardFormulas(position.competencies.length);
  const rows: (string | number)[][] = [
    ["面试官/晋升答辩胜任力评分卡", "", "", "", "", "", "", "", "", "", "", ""],
    [
      "岗位名称",
      position.title,
      "序列",
      position.trackName,
      "职级",
      `${position.levelLadder} ${position.levelCode}`,
      "汇报对象",
      position.reportTo,
      "",
      "",
      "",
      "",
    ],
    ["序号", "胜任力", "类别", "权重", "目标分", "1分行为", "3分行为", "5分行为", "行为面试追问", "追问要点", "得分", "加权得分"],
  ];
  position.competencies.forEach((item, index) => {
    rows.push([
      index + 1,
      item.name,
      item.kind,
      item.weight,
      item.target,
      item.s1,
      item.s3,
      item.s5,
      item.question,
      item.probes,
      "",
      "",
    ]);
  });
  const totalRow = Array.from({ length: 12 }, () => "");
  totalRow[0] = "加权总分";
  rows.push(totalRow);
  const conclusionRow = Array.from({ length: 12 }, () => "");
  conclusionRow[0] = "录用或晋升结论";
  rows.push(conclusionRow);
  rows.push(["说明", "得分填 1 到 5 的整数。2 分、4 分介于 1/3/5 分锚点之间。加权得分 = 得分 × 权重 / 100。结论按参数表分数线自动计算：匹配 / 待观察 / 差距过大。"]);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 11 } }];
  formulas.rowFormulas.forEach((formula, index) => {
    const row = formulas.firstDataRow + index;
    sheet[`L${row}`] = { t: "n", f: formula };
  });
  sheet[formulas.totalCell] = { t: "n", f: formulas.totalFormula };
  sheet[formulas.conclusionCell] = { t: "s", f: formulas.conclusionFormula };
  sheet["!cols"] = [8, 22, 14, 10, 10, 36, 36, 36, 36, 36, 10, 12].map((wch) => ({ wch }));

  const params = XLSX.utils.aoa_to_sheet([
    ["建议通过分数线", config.thresholds.pass, "大于等于该分数，结论为匹配，建议通过"],
    ["待观察分数线", config.thresholds.watch, "大于等于该分数且低于通过线，结论为待观察，待复议；再低为差距过大，不匹配"],
    ["岗位", position.title],
    ["核心价值", position.value],
  ]);
  params["B1"] = textCell(config.thresholds.pass);
  params["B2"] = textCell(config.thresholds.watch);

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "评分卡");
  XLSX.utils.book_append_sheet(book, params, "参数");
  return book;
}

export function workbookToArray(book: XLSX.WorkBook): ArrayBuffer {
  return XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}
