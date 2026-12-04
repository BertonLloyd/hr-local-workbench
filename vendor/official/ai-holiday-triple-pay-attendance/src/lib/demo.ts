import type { DailyOt, Employee } from "./types.ts";

export interface DemoCase {
  id: string;
  name: string;
  department: string;
  tier: "staff" | "manager";
  weekdayHours: number;
  restHours: number;
  statutoryHours: number;
  missed: boolean;
  sickLeaveDays: number;
  personalLeaveDays: number;
  missingPunchCount: number;
}

const WORK_DATES = [
  "2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-14",
  "2027-02-15", "2027-02-16", "2027-02-17", "2027-02-18", "2027-02-19",
  "2027-02-22", "2027-02-23", "2027-02-24", "2027-02-25", "2027-02-26",
];

const REST_DATES = [
  "2027-02-10", "2027-02-11", "2027-02-12", "2027-02-13",
  "2027-02-20", "2027-02-21", "2027-02-27", "2027-02-28",
];

const STAT_DATES = ["2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"];

export const DEMO_CASES: readonly DemoCase[] = [
  { id: "GH01", name: "周*宁", department: "门店运营", tier: "staff", weekdayHours: 8, restHours: 4, statutoryHours: 8, missed: true, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH02", name: "吴*婷", department: "客户服务", tier: "staff", weekdayHours: 0, restHours: 2, statutoryHours: 8, missed: true, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH03", name: "郑*凯", department: "仓储物流", tier: "staff", weekdayHours: 8, restHours: 0, statutoryHours: 4, missed: true, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH04", name: "孙*悦", department: "生产车间", tier: "staff", weekdayHours: 0, restHours: 6, statutoryHours: 12, missed: true, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH05", name: "冯*博", department: "生产车间", tier: "staff", weekdayHours: 16, restHours: 12, statutoryHours: 12, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH06", name: "陈*磊", department: "仓储物流", tier: "staff", weekdayHours: 8, restHours: 16, statutoryHours: 16, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH07", name: "钱*芳", department: "客户服务", tier: "staff", weekdayHours: 8, restHours: 2, statutoryHours: 0, missed: false, sickLeaveDays: 2, personalLeaveDays: 0, missingPunchCount: 2 },
  { id: "GH08", name: "褚*强", department: "门店运营", tier: "staff", weekdayHours: 0, restHours: 4, statutoryHours: 0, missed: false, sickLeaveDays: 1, personalLeaveDays: 1, missingPunchCount: 1 },
  { id: "GH09", name: "卫*兰", department: "职能支持", tier: "staff", weekdayHours: 8, restHours: 0, statutoryHours: 0, missed: false, sickLeaveDays: 3, personalLeaveDays: 0, missingPunchCount: 3 },
  { id: "GH10", name: "蒋*薇", department: "职能支持", tier: "staff", weekdayHours: 0, restHours: 4, statutoryHours: 8, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH11", name: "沈*浩", department: "门店运营", tier: "staff", weekdayHours: 8, restHours: 4, statutoryHours: 4, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH12", name: "韩*雪", department: "生产车间", tier: "staff", weekdayHours: 8, restHours: 2, statutoryHours: 8, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH13", name: "杨*帆", department: "仓储物流", tier: "staff", weekdayHours: 0, restHours: 8, statutoryHours: 4, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH14", name: "朱*琳", department: "客户服务", tier: "staff", weekdayHours: 8, restHours: 0, statutoryHours: 4, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH15", name: "秦*峰", department: "生产车间", tier: "manager", weekdayHours: 4, restHours: 4, statutoryHours: 4, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH16", name: "许*倩", department: "职能支持", tier: "manager", weekdayHours: 0, restHours: 2, statutoryHours: 2, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH17", name: "何*军", department: "仓储物流", tier: "manager", weekdayHours: 8, restHours: 2, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH18", name: "吕*娜", department: "门店运营", tier: "staff", weekdayHours: 0, restHours: 8, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH19", name: "施*杰", department: "客户服务", tier: "staff", weekdayHours: 8, restHours: 4, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH20", name: "张*敏", department: "生产车间", tier: "staff", weekdayHours: 16, restHours: 4, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH21", name: "李*强", department: "仓储物流", tier: "staff", weekdayHours: 0, restHours: 6, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH22", name: "王*丽", department: "职能支持", tier: "staff", weekdayHours: 8, restHours: 0, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH23", name: "赵*宇", department: "门店运营", tier: "staff", weekdayHours: 0, restHours: 0, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 1, missingPunchCount: 0 },
  { id: "GH24", name: "黄*萍", department: "客户服务", tier: "staff", weekdayHours: 8, restHours: 2, statutoryHours: 0, missed: false, sickLeaveDays: 1, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH25", name: "徐*涛", department: "生产车间", tier: "staff", weekdayHours: 0, restHours: 10, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH26", name: "马*丽", department: "仓储物流", tier: "manager", weekdayHours: 4, restHours: 0, statutoryHours: 6, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH27", name: "胡*斌", department: "门店运营", tier: "staff", weekdayHours: 8, restHours: 8, statutoryHours: 8, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH28", name: "郭*燕", department: "客户服务", tier: "staff", weekdayHours: 0, restHours: 0, statutoryHours: 8, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH29", name: "林*峰", department: "职能支持", tier: "staff", weekdayHours: 16, restHours: 2, statutoryHours: 0, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
  { id: "GH30", name: "罗*婷", department: "生产车间", tier: "staff", weekdayHours: 8, restHours: 4, statutoryHours: 4, missed: false, sickLeaveDays: 0, personalLeaveDays: 0, missingPunchCount: 0 },
];

function spread(hours: number, dates: readonly string[], offset: number): DailyOt[] {
  if (!(hours > 0)) return [];
  const totals = new Map<string, number>();
  let left = hours;
  let step = 0;
  while (left > 0) {
    const take = Math.min(8, left);
    const date = dates[(offset + step) % dates.length] ?? dates[0] ?? "";
    totals.set(date, (totals.get(date) ?? 0) + take);
    left -= take;
    step += 1;
  }
  return [...totals.entries()].map(([date, value]) => ({ date, hours: value }));
}

function materialize(item: DemoCase, index: number): Employee {
  const pay = item.tier === "manager"
    ? { base: 43500, gross: 52200, net: 43500 }
    : { base: 21750, gross: 34800, net: 26100 };
  return {
    id: item.id,
    name: item.name,
    department: item.department,
    period: "2027-02",
    baseSalary: pay.base,
    grossSalary: pay.gross,
    netSalary: pay.net,
    customBase: pay.base,
    recognizedStatutoryHours: item.missed ? 0 : item.statutoryHours,
    personalLeaveDays: item.personalLeaveDays,
    sickLeaveDays: item.sickLeaveDays,
    missingPunchCount: item.missingPunchCount,
    daily: [
      ...spread(item.weekdayHours, WORK_DATES, index),
      ...spread(item.restHours, REST_DATES, index + 1),
      ...spread(item.statutoryHours, STAT_DATES, index + 2),
    ],
    weekdayHours: item.weekdayHours,
    restHours: item.restHours,
    statutoryHours: item.statutoryHours,
  };
}

export function demoEmployees(): Employee[] {
  return DEMO_CASES.map((item, index) => materialize(item, index));
}
