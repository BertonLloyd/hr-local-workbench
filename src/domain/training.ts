import { daysBetween } from "./dates";
import type { Employee, MasterData, TrainingRecord } from "./types";

/**
 * 《劳动合同法》第二十二条：专项培训服务期违约金不得超过服务期尚未履行部分所应分摊的培训费用。
 * 本阶段默认：只计算 kind 为 special 的记录；普通入职培训不进入台账。
 * 服务期总天数含起止日。测算日当天算已经履行。测算日早于起算日则全部未履行；晚于或等于截止日则为 0。
 * 多条分别计算后相加。金额四舍五入到分。
 */
export interface TrainingSlice {
  record: TrainingRecord;
  totalDays: number;
  servedDays: number;
  remainingDays: number;
  cap: number;
}

export function trainingSlice(record: TrainingRecord, asOf: string): TrainingSlice {
  const totalDays = Math.max(0, daysBetween(record.service_start, record.service_end) + 1);
  if (!totalDays || !Number.isFinite(totalDays)) {
    return { record, totalDays: 0, servedDays: 0, remainingDays: 0, cap: 0 };
  }
  let servedDays = 0;
  if (asOf < record.service_start) servedDays = 0;
  else if (asOf >= record.service_end) servedDays = totalDays;
  else servedDays = daysBetween(record.service_start, asOf) + 1;
  const remainingDays = Math.max(0, totalDays - servedDays);
  const cap = Math.round((record.fee * remainingDays / totalDays) * 100) / 100;
  return { record, totalDays, servedDays, remainingDays, cap };
}

export function trainingFor(master: MasterData, empId: string, asOf: string): TrainingSlice[] {
  return master.training_records.filter((row) => row.emp_id === empId && row.kind === "special").map((row) => trainingSlice(row, asOf));
}

export function trainingSummary(master: MasterData, empId: string, asOf: string): { remainingDays: number; cap: number; lines: TrainingSlice[] } {
  const lines = trainingFor(master, empId, asOf);
  return {
    lines,
    remainingDays: lines.reduce((sum, line) => sum + line.remainingDays, 0),
    cap: Math.round(lines.reduce((sum, line) => sum + line.cap, 0) * 100) / 100,
  };
}

export function trainingFeeByMonth(master: MasterData, empId: string, year: number): number[] {
  const months = Array.from({ length: 12 }, () => 0);
  for (const row of master.training_records) {
    if (row.emp_id !== empId || row.kind !== "special") continue;
    const date = row.signed_on || row.service_start;
    if (!date.startsWith(String(year))) continue;
    const month = Number(date.slice(5, 7));
    if (month >= 1 && month <= 12) months[month - 1] = Math.round((months[month - 1] + row.fee) * 100) / 100;
  }
  return months;
}

export function canHoldTraining(employee: Employee): boolean {
  return employee.status === "active" || employee.status === "probation";
}
