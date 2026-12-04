import * as XLSX from "xlsx";
import { templateRows, knownScenarioLabels, cityNames } from "../engine/batch";
import { DISCLAIMER_SENTENCE, DISCLAIMER_SUPPLEMENT, settlementAdvice } from "../engine/copy";
import { formatYuan } from "../engine/money";
import type { CalcSuccess } from "../engine/types";
import type { EmployeeInput, Rules } from "../engine/types";
function safeText(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

function sheet(rows: (string | number)[][]): XLSX.WorkSheet {
  return XLSX.utils.aoa_to_sheet(rows.map((row) => row.map((cell) => (typeof cell === "number" ? cell : safeText(cell)))));
}

export function downloadBook(book: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(book, filename);
}

export function downloadTemplate(rules: Rules) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet(templateRows()), "测算表");
  const notes: (string | number)[][] = [
    ["填写说明"],
    ["城市只能填规则里已有的名称", cityNames(rules).join("、")],
    ["解除或终止情形请从下面原文里选一项", knownScenarioLabels().join("、")],
    ["是否类栏目填「是」或「否」", "已签书面劳动合同、已提前30日书面通知、关键证据齐全、孕期 / 产期 / 哺乳期（三期女职工）、法定医疗期内、工伤停工留薪期或 1–4 级伤残、在本单位连续工作满 15 年且距法定退休年龄不足 5 年、疑似职业病诊断或医学观察期（附加开关）"],
    ["工资和天数按元、按天填写", "不要写单位，不要把工资填进天数列"],
    ["日期", "用 2026-04-01 这种写法"],
    ["关键证据齐全填否", "按该情形的必备材料缺失处理，可能升为违法解除"],
    ["本表只在您的电脑里打开", "导入后不会上传"],
  ];
  XLSX.utils.book_append_sheet(book, sheet(notes), "填写说明");
  downloadBook(book, "离职补偿批量测算模板.xlsx");
}

export async function readMatrix(file: File): Promise<{ headers: string[]; rows: unknown[][] }> {
  const data = await file.arrayBuffer();
  const book = XLSX.read(data, { type: "array", cellDates: true });
  const name = book.SheetNames[0];
  if (!name) throw new Error("这个表格里没有工作表。");
  const matrix = XLSX.utils.sheet_to_json<(string | number | Date | null)[]>(book.Sheets[name], {
    header: 1,
    raw: true,
    defval: "",
    blankrows: false,
  });
  if (matrix.length === 0) throw new Error("表格是空的。");
  const seen = new Map<string, number>();
  const headers = (matrix[0] ?? []).map((cell, index) => {
    const base = String(cell ?? "").trim() || `第${index + 1}列`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}（${count + 1}）`;
  });
  return { headers, rows: matrix.slice(1) };
}

export function downloadReport(result: CalcSuccess, employee: EmployeeInput, rules: Rules, scenarioLabel: string) {
  const city = rules.cities.find((item) => item.id === employee.cityId);
  const book = XLSX.utils.book_new();
  const summary: (string | number)[][] = [
    ["内部风控测算报告"],
    ["员工代号", employee.name || "未填写"],
    ["城市", city ? `${city.name}（${city.year}年参考值）` : employee.cityId],
    ["统计口径", city?.basis ?? ""],
    ["职工月平均工资参考值", city?.monthlyAverage ?? ""],
    ["三倍参考线", result.capLine],
    ["入职日期", employee.hireDate],
    ["计划离职日期", employee.leaveDate],
    ["工龄折算", result.tenure.text],
    ["近12个月平均工资", employee.avgWage],
    ["上月实发工资", employee.lastMonthPay],
    ["月薪", employee.monthlySalary],
    ["解除或终止情形", scenarioLabel],
    ["未休年假天数", employee.unusedLeaveDays],
    ["计薪天数", rules.payDays],
    ["已签书面劳动合同", employee.contractSigned ? "是" : "否"],
    ["风险判定", result.verdictTitle],
    ["判定说明", result.verdictDetail],
    ["仲裁敞口", result.risk.total],
    ["合规补救成本", result.compliant.total],
    ["可止损省下", result.saved],
    ["建议协商区间", `${result.negotiation.label}：${formatYuan(result.negotiation.low)} ~ ${formatYuan(result.negotiation.high)}`],
    ["协商操作建议", settlementAdvice(result.negotiation.label)],
    ["计算过程", result.formula],
  ];
  XLSX.utils.book_append_sheet(book, sheet(summary), "测算结论");

  const lines: (string | number)[][] = [["口径", "项目", "金额（元）", "说明"]];
  for (const line of result.riskLines) lines.push(["当前解除风险成本", line.label, line.amount, line.note]);
  lines.push(["当前解除风险成本", "合计", result.risk.total, "与页面仲裁敞口一致"]);
  for (const line of result.compliantLines) lines.push(["合规补救成本", line.label, line.amount, line.note]);
  lines.push(["合规补救成本", "合计", result.compliant.total, "与页面合规补救成本一致"]);
  XLSX.utils.book_append_sheet(book, sheet(lines), "费用明细");

  const actions: (string | number)[][] = [["类型", "内容"]];
  if (result.missing.length === 0) actions.push(["材料", "当前没有未勾选的必备或提醒事项"]);
  for (const item of result.missing) actions.push([item.level === "red" ? "必备材料缺失" : "程序提醒", item.label]);
  for (const remedy of result.remedies) actions.push(["补救", remedy]);
  for (const warning of result.warnings) actions.push(["提示", warning]);
  XLSX.utils.book_append_sheet(book, sheet(actions), "缺失与补救");
  XLSX.utils.book_append_sheet(book, sheet([["免责声明"], [DISCLAIMER_SENTENCE], [DISCLAIMER_SUPPLEMENT]]), "免责声明");
  downloadBook(book, "内部风控测算报告.xlsx");
}
