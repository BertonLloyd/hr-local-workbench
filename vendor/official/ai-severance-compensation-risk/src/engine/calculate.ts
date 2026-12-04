import { calendarSpan, compensationMonths, completedMonths, compareYMD, parseISODate } from "./dates";
import { nPlusLabel, roundYuan, sumYuan } from "./money";
import { tripleCap } from "./cities";
import { SCENARIO_MAP } from "./scenarios";
import {
  CAP_LABEL,
  DOUBLE_WAGE_LABEL,
  MISCONDUCT_PROTECTED_NOTE,
  PRE_2008_WARNING,
  PROTECTED_BAN_TEXT,
} from "./copy";
import { assessExposure } from "./exposure";
import { anyProtection } from "./types";
import type { EvidenceDef, EvidenceRole } from "./scenarios";
import type {
  CalcInput,
  CalcResult,
  CalcSuccess,
  CostLine,
  CostParts,
  MissingItem,
  NegotiationRange,
  Tone,
} from "./types";

interface EvidenceEval {
  red: MissingItem[];
  amber: MissingItem[];
  noticeGiven: boolean;
}

function pushUnique(items: MissingItem[], item: MissingItem) {
  if (!items.some((existing) => existing.id === item.id)) items.push(item);
}

function evaluateEvidence(input: CalcInput): EvidenceEval {
  const scenario = SCENARIO_MAP[input.scenarioId];
  const red: MissingItem[] = [];
  const amber: MissingItem[] = [];
  const groups = new Map<string, EvidenceDef[]>();
  let noticeGiven = false;

  for (const item of scenario.evidence) {
    const checked = input.evidence[item.id] === true;
    if (item.role === "plus") {
      if (item.id === "notice_30") noticeGiven = checked;
      continue;
    }
    if (item.role === "one_of" && item.group) {
      const list = groups.get(item.group) ?? [];
      list.push(item);
      groups.set(item.group, list);
      continue;
    }
    if (item.role === "union") {
      if (!scenario.union || checked) continue;
      const level = input.unionIsRedLine ? "red" : "amber";
      const target = level === "red" ? red : amber;
      pushUnique(target, {
        id: item.id,
        label: item.label,
        level,
        remedy: item.remedy,
      });
      continue;
    }
    if (item.role === "required" && !checked) {
      pushUnique(red, { id: item.id, label: item.label, level: "red", remedy: item.remedy });
    }
  }

  for (const [group, items] of groups) {
    if (items.some((item) => input.evidence[item.id] === true)) continue;
    const head = items[0];
    pushUnique(red, {
      id: `group:${group}`,
      label: head.groupLabel ?? items.map((item) => item.label).join("或"),
      level: "red",
      remedy: head.remedy,
    });
  }

  return { red, amber, noticeGiven };
}

function tenureText(years: number, months: number, days: number, n: number): string {
  const bits = [`${years} 年`];
  if (months) bits.push(`${months} 个月`);
  if (days) bits.push(`${days} 天`);
  return `${bits.join(" ")}，补偿月数 N = ${n}`;
}

function buildParts(
  compensation: number,
  compensationLabel: string,
  plusOne: number,
  leave: number,
  doubleWage: number,
): CostParts {
  return {
    compensation,
    compensationLabel,
    plusOne,
    leave,
    doubleWage,
    backPay: 0,
    total: sumYuan([compensation, plusOne, leave, doubleWage]),
  };
}

function linesFor(parts: CostParts, notes: { compensation: string; plus: string; leave: string; doubleWage: string }, tones: { compensation: Tone }): CostLine[] {
  const lines: CostLine[] = [
    {
      id: "compensation",
      label: parts.compensationLabel,
      amount: parts.compensation,
      tone: tones.compensation,
      note: notes.compensation,
    },
  ];
  if (parts.plusOne !== 0) {
    lines.push({
      id: "plus",
      label: "代通知金（+1）",
      amount: parts.plusOne,
      tone: "amber",
      note: notes.plus,
    });
  }
  if (parts.leave !== 0) {
    lines.push({
      id: "leave",
      label: "未休年假工资",
      amount: parts.leave,
      tone: "navy",
      note: notes.leave,
    });
  }
  if (parts.doubleWage !== 0) {
    lines.push({
      id: "double",
      label: DOUBLE_WAGE_LABEL,
      amount: parts.doubleWage,
      tone: "crimson",
      note: notes.doubleWage,
    });
  }
  return lines;
}

export function calculate(input: CalcInput): CalcResult {
  const hire = parseISODate(input.employee.hireDate);
  const leave = parseISODate(input.employee.leaveDate);
  if (!hire || !leave) {
    return { ok: false, message: "入职日期或计划离职日期不是有效的公历日期。" };
  }
  if (compareYMD(leave, hire) < 0) {
    return { ok: false, message: "计划离职日期早于入职日期，请先改正这两个日期。" };
  }
  const span = calendarSpan(hire, leave);
  if (!span) return { ok: false, message: "计划离职日期早于入职日期，请先改正这两个日期。" };

  const wages = [input.employee.avgWage, input.employee.lastMonthPay, input.employee.monthlySalary];
  if (wages.some((value) => !Number.isFinite(value) || value < 0)) {
    return { ok: false, message: "工资不能为负数。请按元填写近 12 个月平均工资、上月实发和月薪。" };
  }
  if (!Number.isFinite(input.employee.unusedLeaveDays) || input.employee.unusedLeaveDays < 0) {
    return { ok: false, message: "未休年假天数不能为负数。" };
  }
  if (input.city.wageScope === "inapplicable") {
    return {
      ok: false,
      message: `${input.city.name}不适用本工具的内地经济补偿三倍社平口径。请不要用这里的封顶规则出方案。`,
    };
  }
  if (!Number.isFinite(input.city.monthlyAverage) || input.city.monthlyAverage <= 0) {
    return { ok: false, message: "所选城市的职工月平均工资参考值必须是大于 0 的数字。" };
  }

  const n = compensationMonths(span);
  const fullMonths = completedMonths(span);
  const scenario = SCENARIO_MAP[input.scenarioId];
  const evidenceEval = evaluateEvidence(input);
  const protectedBlocked = anyProtection(input.protectedFlags) && input.scenarioId !== "misconduct";
  const illegal = evidenceEval.red.length > 0 || protectedBlocked;
  const exposure = assessExposure(input.exposure, {
    monthlySalary: input.employee.monthlySalary,
    payDays: input.payDays,
    scenarioId: input.scenarioId,
    resignationLetter: input.evidence.resignation === true,
    illegal,
  });
  const capLine = tripleCap(input.city.monthlyAverage);
  const statedAvg = roundYuan(input.employee.avgWage);
  const avg = roundYuan(statedAvg + exposure.avgAdd);
  const capped = avg > capLine;
  const wageBase = capped ? capLine : avg;
  const payableMonths = capped ? Math.min(n, 12) : n;
  const nAmount = roundYuan(wageBase * payableMonths);
  const lastMonth = roundYuan(input.employee.lastMonthPay);
  const plusOneApplies = scenario.lawful === "art40" && !evidenceEval.noticeGiven;
  const forcedResign = exposure.forcedResign;

  const leavePay =
    input.payDays > 0 ? roundYuan((input.employee.monthlySalary / input.payDays) * input.employee.unusedLeaveDays * 2) : 0;
  const doubleWageMonths =
    !input.employee.contractSigned && fullMonths >= 1 ? Math.min(11, fullMonths - 1) : 0;
  const doubleWage = roundYuan(avg * doubleWageMonths);

  const riskCompensation = illegal ? roundYuan(nAmount * 2) : forcedResign ? nAmount : scenario.lawful === "zero" ? 0 : nAmount;
  const riskPlus = !illegal && plusOneApplies ? lastMonth : 0;
  const riskLabel = illegal
    ? "违法解除赔偿金（2N）"
    : forcedResign
      ? "被迫解除经济补偿（N）"
      : riskCompensation === 0 && scenario.lawful === "zero"
        ? "经济补偿（无需支付）"
        : "经济补偿（N）";

  let compliantCompensation = 0;
  let compliantPlus = 0;
  let compliantLabel = "经济补偿（无需支付）";
  if (protectedBlocked) {
    compliantCompensation = nAmount;
    compliantPlus = 0;
    compliantLabel = "协商解除经济补偿（N）";
  } else if (forcedResign) {
    compliantCompensation = nAmount;
    compliantLabel = "被迫解除经济补偿（N）";
  } else if (scenario.lawful === "art40") {
    compliantCompensation = nAmount;
    compliantPlus = plusOneApplies ? lastMonth : 0;
    compliantLabel = "经济补偿（N）";
  } else if (scenario.lawful === "n") {
    compliantCompensation = nAmount;
    compliantLabel = "经济补偿（N）";
  }

  const leaveNote =
    input.payDays > 0
      ? `月薪 ${roundYuan(input.employee.monthlySalary).toLocaleString("zh-CN")} ÷ ${input.payDays} × ${input.employee.unusedLeaveDays} 天 × 200%`
      : "计薪天数不是正数，未休年假未计入。";
  const doubleNote = `${DOUBLE_WAGE_LABEL}：自用工满一个月的次月起算，最多 11 个月。本次 ${doubleWageMonths} 个月 × 近 12 个月平均工资 ${avg.toLocaleString("zh-CN")} 元，不按三倍社平封顶。`;
  const plusNote = "代通知金按上月实发工资，不按三倍社平封顶，也不并入 2N。";
  const yearNote =
    payableMonths === n
      ? `本次补偿月数 ${n}，年限没有被 12 年上限再砍。`
      : `本次折算 ${n}，因 12 年上限计入 ${payableMonths}。`;
  const capSentence = capped
    ? `${CAP_LABEL}：近 12 个月平均工资 ${avg.toLocaleString("zh-CN")} 元高于 ${input.city.name} ${input.city.year} 年参考月平均工资 ${input.city.monthlyAverage.toLocaleString("zh-CN")} 元的三倍 ${capLine.toLocaleString("zh-CN")} 元，经济补偿基数改按 ${capLine.toLocaleString("zh-CN")} 元，支付年限最高 12 年。${yearNote}`
    : `未超过三倍社平：近 12 个月平均工资 ${avg.toLocaleString("zh-CN")} 元，不超过 ${input.city.name} ${input.city.year} 年三倍参考线 ${capLine.toLocaleString("zh-CN")} 元，按实际平均工资计算，不套用 12 年上限。`;

  const riskBase = buildParts(riskCompensation, riskLabel, riskPlus, leavePay, doubleWage);
  const compliantBase = buildParts(compliantCompensation, compliantLabel, compliantPlus, leavePay, doubleWage);
  const extraAmount = exposure.backPay;
  const risk = { ...riskBase, backPay: extraAmount, total: sumYuan([riskBase.total, extraAmount]) };
  const compliant = { ...compliantBase, backPay: extraAmount, total: sumYuan([compliantBase.total, extraAmount]) };
  const gap = sumYuan([risk.total, -compliant.total]);
  const saved = gap > 0 ? gap : 0;

  const warnings: string[] = [];
  if (capped) warnings.push(capSentence);
  if (compareYMD(hire, { y: 2008, m: 1, d: 1 }) < 0) warnings.push(PRE_2008_WARNING);
  if (protectedBlocked) warnings.push(PROTECTED_BAN_TEXT);
  if (anyProtection(input.protectedFlags) && input.scenarioId === "misconduct") warnings.push(MISCONDUCT_PROTECTED_NOTE);
  if (input.payDays <= 0) warnings.push("计薪天数不是正数，未休年假工资未计入。请在城市与规则配置里填写大于 0 的天数，默认 21.75。");
  if (!input.employee.contractSigned && fullMonths >= 1) warnings.push(doubleNote);
  else if (!input.employee.contractSigned && fullMonths < 1) {
    warnings.push("尚未订立书面劳动合同，但用工未满 1 个月，双倍工资差额尚未起算。");
  }
  for (const item of evidenceEval.amber) warnings.push(`程序提醒：${item.label}未勾选。当前设置下，这项不单独把方案升为 2N。`);
  if (gap < 0) {
    warnings.push("把程序补齐后的法定成本高于当前 2N 敞口。这在工龄短、代通知金不封顶时会出现。金额仍按法定路径单列，不要为了省钱选择违法解除。");
  }
  for (const note of exposure.notes) warnings.push(note);

  let tone: Tone = "emerald";
  let verdictTitle = "可以依法处理 · 经济补偿 N";
  let verdictDetail = "按当前勾选，解除或终止的法定成本就是右侧合规金额。";
  if (protectedBlocked) {
    tone = "crimson";
    verdictTitle = "触及法定解除禁令 · 违法解除（2N）";
    verdictDetail = "特殊保护人员不能走当前这种单方解除。赔偿金按 2N 估算，员工还可能主张继续履行和仲裁期间工资。";
  } else if (illegal) {
    tone = "crimson";
    verdictTitle = "证据或程序不足 · 违法解除（2N）";
    verdictDetail = "必备材料或法定程序没补齐。按现在这套事实做单方解除，仲裁敞口按赔偿金 2N 估算，不再另加代通知金。";
  } else if (evidenceEval.amber.length > 0) {
    tone = "amber";
    verdictTitle = plusOneApplies ? "可以依法解除 · 经济补偿 N+1，仍有程序瑕疵" : "可以依法处理 · 仍有程序瑕疵";
    verdictDetail = "主路径可以按法定标准估算，但琥珀色事项建议在发出通知前补上。";
  } else if (forcedResign) {
    tone = exposure.notes.length > 0 ? "amber" : "navy";
    verdictTitle = "员工被迫解除 · 经济补偿 N";
    verdictDetail = "辞职信齐备，同时有未依法缴社保、欠薪或未经协商降薪。按第三十八条、第四十六条支付 N。补缴和加班只有填写了差额或时长才计入金额。";
  } else if (scenario.lawful === "zero") {
    tone = "emerald";
    verdictTitle = "可以依法处理 · 无需支付经济补偿";
    verdictDetail =
      input.scenarioId === "resign"
        ? "员工主动辞职且辞职信齐备，不支付经济补偿。未休年假和未签合同差额另计。"
        : "当前情形在证据齐备时不支付经济补偿，也不自动加代通知金。";
  } else if (plusOneApplies) {
    tone = "emerald";
    verdictTitle = "可以依法解除 · 经济补偿 N+1";
    verdictDetail = "属于第四十条情形且未提前 30 日书面通知，在 N 之外加一个月上月实发工资。";
  } else if (scenario.lawful === "n" || scenario.lawful === "art40") {
    tone = "emerald";
    verdictTitle = "可以依法处理 · 经济补偿 N";
    verdictDetail = evidenceEval.noticeGiven
      ? "已提前 30 日书面通知，不再支付代通知金。"
      : "按法定经济补偿 N 估算，本情形不自动加代通知金。";
  }
  if (tone === "emerald" && exposure.notes.length > 0) {
    tone = "amber";
    verdictDetail = `${verdictDetail} 另有缴费、加班或私发事项，见谈判提示；没填差额的不计金额。`;
  }

  const lowExtra = Math.min(input.negotiateLowExtra, input.negotiateHighExtra);
  const highExtra = Math.max(input.negotiateLowExtra, input.negotiateHighExtra);
  const negotiation: NegotiationRange = {
    lowExtra,
    highExtra,
    low: roundYuan(nAmount + lowExtra * lastMonth),
    high: roundYuan(nAmount + highExtra * lastMonth),
    label: `${nPlusLabel(lowExtra)} ~ ${nPlusLabel(highExtra)}`,
  };

  const remedies: string[] = [];
  for (const item of evidenceEval.red) remedies.push(item.remedy);
  for (const item of evidenceEval.amber) remedies.push(item.remedy);
  if (protectedBlocked) remedies.push("停止单方解除。确需结束劳动关系的，只能在员工自愿的前提下协商，并单独书面确认。");
  if (plusOneApplies && !illegal) remedies.push("补发提前 30 日书面通知，可以从 N+1 降为 N；不补通知，就把代通知金列入成本。");
  if (illegal && scenario.lawful === "art40") {
    remedies.push("先补齐培训、调岗、协商或裁员程序。程序补齐前，不要按 N 或 N+1 对外承诺已经合法解除。");
  }
  if (doubleWageMonths > 0) remedies.push("书面合同差额与本次解除方式无关。补订合同只能止住以后的月份，已经发生的差额仍建议单独列支。");
  if (leavePay > 0) remedies.push("结清未休年假工资，不要把它混进经济补偿里口头抹平。");
  if (scenario.evidence.some((item) => item.id === "dismissal_notice") && input.evidence.dismissal_notice !== true) {
    remedies.push("没有书面解除通知或送达回证，按口头解雇或未送达评估。这一项就在证据链里，不再另设一个开关。");
  }
  if (remedies.length === 0) remedies.push("当前没有待补的必备材料。发出书面文件前，仍建议法务看一眼原件。");

  const formula = illegal
    ? `赔偿金 2N = ${wageBase.toLocaleString("zh-CN")} × ${payableMonths} × 2 = ${riskCompensation.toLocaleString("zh-CN")} 元。${capSentence}`
    : `经济补偿 N = ${wageBase.toLocaleString("zh-CN")} × ${payableMonths} = ${nAmount.toLocaleString("zh-CN")} 元。${capSentence}`;

  const result: CalcSuccess = {
    ok: true,
    tenure: {
      years: span.years,
      months: span.months,
      days: span.days,
      n,
      completedMonths: fullMonths,
      text: tenureText(span.years, span.months, span.days, n),
    },
    capped,
    capLine,
    wageBase,
    payableMonths,
    nAmount,
    illegal,
    protectedBlocked,
    plusOneApplies,
    noticeGiven: evidenceEval.noticeGiven,
    doubleWageMonths,
    verdictTitle,
    verdictDetail,
    tone,
    risk,
    compliant,
    saved: saved > 0 ? saved : 0,
    riskLines: [
      ...linesFor(
        risk,
        { compensation: formula, plus: plusNote, leave: leaveNote, doubleWage: doubleNote },
        { compensation: illegal ? "crimson" : "navy" },
      ),
      ...exposure.lines.map((line) => ({ id: line.id, label: line.label, amount: line.amount, tone: "amber" as const, note: line.note })),
    ],
    compliantLines: [
      ...linesFor(
        compliant,
        {
          compensation: protectedBlocked
            ? "当前单方解除触及禁令。合规替代是协商解除，法定经济补偿为 N，不自动加代通知金。"
            : formula,
          plus: plusNote,
          leave: leaveNote,
          doubleWage: doubleNote,
        },
        { compensation: "emerald" },
      ),
      ...exposure.lines.map((line) => ({ id: line.id, label: line.label, amount: line.amount, tone: "amber" as const, note: line.note })),
    ],
    missing: [...evidenceEval.red, ...evidenceEval.amber],
    remedies,
    negotiation,
    warnings,
    formula,
    backPay: extraAmount,
    strategyNotes: exposure.notes,
  };
  return result;
}

export function evidenceRole(input: CalcInput, itemId: string): EvidenceRole | "hidden" {
  const item = SCENARIO_MAP[input.scenarioId].evidence.find((entry) => entry.id === itemId);
  if (!item) return "hidden";
  if (item.role !== "union") return item.role;
  if (!SCENARIO_MAP[input.scenarioId].union) return "hidden";
  return input.unionIsRedLine ? "required" : "union";
}
