import { roundYuan, sumYuan } from "./money";
import type { ExposureFacts, ScenarioId } from "./types";

export function emptyExposure(): ExposureFacts {
  return {
    socialMode: "actual",
    socialGap: null,
    housingGap: null,
    weekdayHours: null,
    weekdayAmount: null,
    restdayHours: null,
    restdayAmount: null,
    restdayCompensated: false,
    holidayHours: null,
    holidayAmount: null,
    includeOvertimeInBase: false,
    privatePayTotal: null,
    taxShortfall: null,
    wageArrears: null,
    workTime: "standard",
    unilateralPayCut: false,
    nonCompete: false,
    nonCompeteAgreedMonthly: null,
    nonCompetePaidMonthly: null,
    nonCompeteShortMonths: null,
    depositAmount: null,
    documentWithheld: false,
  };
}

export interface ExposureLine {
  id: string;
  label: string;
  amount: number;
  note: string;
}

export interface ExposureEffect {
  avgAdd: number;
  backPay: number;
  lines: ExposureLine[];
  forcedResign: boolean;
  notes: string[];
}

function filled(value: number | null): number {
  if (value == null || !Number.isFinite(value) || value <= 0) return 0;
  return roundYuan(value);
}

function overtimePiece(
  hours: number | null,
  amount: number | null,
  multiplier: number,
  hourly: number,
  allowed: boolean,
): { amount: number; noted: boolean; fromHours: boolean } {
  if (!allowed) {
    if (filled(hours) > 0 || filled(amount) > 0) return { amount: 0, noted: true, fromHours: false };
    return { amount: 0, noted: false, fromHours: false };
  }
  if (filled(amount) > 0) return { amount: filled(amount), noted: false, fromHours: false };
  if (filled(hours) > 0 && hourly > 0) return { amount: roundYuan(hourly * filled(hours) * multiplier), noted: false, fromHours: true };
  return { amount: 0, noted: false, fromHours: false };
}

export function assessExposure(
  exposure: ExposureFacts,
  ctx: { monthlySalary: number; payDays: number; scenarioId: ScenarioId; resignationLetter: boolean; illegal: boolean },
): ExposureEffect {
  const notes: string[] = [];
  const lines: ExposureLine[] = [];
  const hourly = ctx.payDays > 0 ? ctx.monthlySalary / ctx.payDays / 8 : 0;
  const irregular = exposure.workTime === "irregular";
  const blockedNote = "不定时工时制下，不按标准工时的 150%、200%、300% 直接计入加班费。法定节假日是否仍应支付，各地裁审不一，这里不直接算进金额。";

  const weekday = overtimePiece(exposure.weekdayHours, exposure.weekdayAmount, 1.5, hourly, !irregular);
  const restBlocked = irregular || exposure.restdayCompensated;
  const rest = overtimePiece(exposure.restdayHours, exposure.restdayAmount, 2, hourly, !restBlocked);
  const holiday = overtimePiece(exposure.holidayHours, exposure.holidayAmount, 3, hourly, !irregular);

  if (irregular && (weekday.noted || rest.noted || holiday.noted)) notes.push(blockedNote);
  if (exposure.workTime === "comprehensive" && (weekday.amount > 0 || rest.amount > 0 || holiday.amount > 0)) {
    notes.push("综合计算工时须经批准，并且只计算结算周期内超出法定总工时的部分。这里只按填写的时长或金额计入，不另推工时。批准和适用范围以当地规定为准。");
  }
  if (!irregular && !exposure.restdayCompensated && weekday.amount === 0 && rest.amount === 0 && holiday.amount === 0) {
    const anyHint = [exposure.weekdayHours, exposure.weekdayAmount, exposure.restdayHours, exposure.restdayAmount, exposure.holidayHours, exposure.holidayAmount].some((item) => item != null && item <= 0);
    if (anyHint) notes.push("加班栏已打开但没有正数时长或金额，不估算加班费，先固定考勤和工资条。");
  }
  if (exposure.restdayCompensated && (filled(exposure.restdayHours) > 0 || filled(exposure.restdayAmount) > 0)) {
    notes.push("休息日已安排补休的，不按 200% 计入未付加班费。请保留补休记录。");
  }

  const overtimeTotal = sumYuan([weekday.amount, rest.amount, holiday.amount]);
  if (weekday.amount > 0) lines.push({ id: "ot-weekday", label: "工作日延时加班费（应补差额）", amount: weekday.amount, note: "按填写的金额，或按月薪÷计薪天数÷8×小时×150%。没有工时就不估。" });
  if (rest.amount > 0) lines.push({ id: "ot-rest", label: "休息日加班费（应补差额）", amount: rest.amount, note: "未补休时按 200%。已补休则不计入。" });
  if (holiday.amount > 0) lines.push({ id: "ot-holiday", label: "法定节假日加班费（应补差额）", amount: holiday.amount, note: "按 300%。不定时工时制不直接计入。" });

  const socialGap = filled(exposure.socialGap);
  const housingGap = filled(exposure.housingGap);
  if (socialGap > 0) lines.push({ id: "social-gap", label: "社保应缴与实缴差额（应补差额）", amount: socialGap, note: "只计入填写的差额。仲裁能否直接判令补缴，各地不一致，这里不作已经确定的裁判结果。" });
  if (housingGap > 0) lines.push({ id: "housing-gap", label: "公积金应缴与实缴差额（应补差额）", amount: housingGap, note: "公积金争议很多地方走住建渠道，不当然由仲裁一并判决。差额按填写数进入谈判口径。" });

  if (exposure.socialMode === "unpaid" || exposure.socialMode === "minimum") {
    if (socialGap === 0 && housingGap === 0) {
      notes.push(
        exposure.socialMode === "unpaid"
          ? "已选未缴社保公积金，但没有填写应缴与实缴差额，不估算补缴额。谈判上先要工资台账和缴费记录。"
          : "已选按当地最低工资缴，但没有填写与实发工资之间的应缴差额，不估算补缴额。各地缴费比例不同，不能代填费率。",
      );
    }
  }

  const arrears = filled(exposure.wageArrears);
  if (arrears > 0) lines.push({ id: "arrears", label: "克扣或拖欠工资（应补差额）", amount: arrears, note: "按填写的应发未发差额计入。未及时足额支付劳动报酬，也可能构成第三十八条被迫解除。" });

  const deposit = filled(exposure.depositAmount);
  if (deposit > 0) lines.push({ id: "deposit", label: "押金或保证金应退（应补差额）", amount: deposit, note: "按填写金额列入应退差额，不另加惩罚性金额。" });
  if (exposure.documentWithheld) notes.push("扣押证件或档案没有单独的法定罚款公式。这里只提示立即归还，不编造赔偿数字。");

  const tax = filled(exposure.taxShortfall);
  if (tax > 0) {
    lines.push({ id: "tax", label: "个税少扣（补税与谈判风险）", amount: tax, note: "按填写的少扣金额展示，供谈判和补税评估，不是已经作出的行政处罚。" });
  }

  let nonCompete = 0;
  if (exposure.nonCompete) {
    const agreed = exposure.nonCompeteAgreedMonthly;
    const paid = exposure.nonCompetePaidMonthly;
    const months = exposure.nonCompeteShortMonths;
    if (agreed != null && paid != null && agreed > paid && months != null && months > 0) {
      nonCompete = roundYuan((agreed - paid) * months);
      lines.push({ id: "noncompete", label: "竞业限制补偿差额（可主张金额）", amount: nonCompete, note: "按（约定月补偿−实付）×填写的不足月数。未按约支付的，员工可能主张停止履行竞业，各地对宽限期掌握不同。" });
    } else if (agreed != null && paid != null && agreed > paid) {
      notes.push("竞业补偿实付低于约定，但没有填写不足月数，不把月差额乘成总额。");
    } else {
      notes.push("约定了竞业限制，但约定补偿或实付没有填全，不估算月补偿额。补偿不到位会影响是否还要继续履行竞业。");
    }
  }

  const privatePay = filled(exposure.privatePayTotal);
  let avgAdd = privatePay > 0 ? roundYuan(privatePay / 12) : 0;
  if (privatePay > 0) {
    notes.push("私发工资按填写的未入账合计÷12，计入近 12 个月平均工资基数。请固定转账、聊天和证人。没有填写金额时不编造私发数。社保和个税差额仍只按另填的差额计入。");
  }
  if (exposure.includeOvertimeInBase && overtimeTotal > 0 && !irregular) {
    avgAdd = roundYuan(avgAdd + overtimeTotal / 12);
    notes.push("已选择把未付加班费按 12 个月分摊计入补偿基数。加班费是否计入月工资，各地裁审并不一致，这是按你的选择计入，不是全国统一结论。");
  } else if (overtimeTotal > 0) {
    notes.push("未付加班费已计入应补差额。默认不改写经济补偿的月工资基数；若当地裁审把加班费算进月工资，可再勾选计入基数。");
  }

  const employerFault =
    exposure.socialMode === "unpaid" ||
    exposure.socialMode === "minimum" ||
    socialGap > 0 ||
    housingGap > 0 ||
    arrears > 0 ||
    exposure.unilateralPayCut;
  const forcedResign = ctx.scenarioId === "resign" && ctx.resignationLetter && !ctx.illegal && employerFault;
  if (forcedResign) {
    notes.push("有本人签字的辞职信，同时存在未依法缴社保、未足额付薪或未经协商降薪。按《劳动合同法》第三十八条、第四十六条，从主动辞职的 0 改为支付经济补偿 N。没有辞职信时，仍按说不清是谁提出来评估，不把 2N 降成 N。");
  } else if (ctx.scenarioId === "resign" && !ctx.resignationLetter && employerFault) {
    notes.push("未缴社保或欠薪可以支持被迫解除，但没有辞职信时，先按无法证明员工主动辞职评估。不要同时把它降成 N。");
  }
  if (exposure.unilateralPayCut) {
    notes.push("调岗降薪未经协商，和「不能胜任必须先调岗」不是同一件事。它会削弱公司单方方案，员工可能主张未足额付薪。降薪差额只按另填的拖欠金额计入。");
  }

  const backPay = sumYuan(lines.map((line) => line.amount));
  return { avgAdd, backPay, lines, forcedResign, notes };
}
