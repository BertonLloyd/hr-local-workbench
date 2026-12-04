import { formatSalary } from "../domain/salary";
import type { EmployeeStatus, MasterData } from "../domain/types";

export const STATUS_LABEL: Record<EmployeeStatus, string> = {
  pending_onboard: "待入职",
  probation: "试用期",
  active: "在职",
  resigned: "离职",
};

export function displaySalary(salary: number | null | undefined, status?: string): string {
  return formatSalary(salary, status);
}

export function yuan(value: number): string {
  return `${value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元`;
}

export function deptName(master: MasterData, deptId: string): string {
  return master.departments.find((dept) => dept.dept_id === deptId)?.name ?? (deptId || "未分配");
}

export function positionName(master: MasterData, positionId: string): string {
  return master.positions.find((position) => position.position_id === positionId)?.name ?? (positionId || "未定岗");
}

export function cityName(master: MasterData, cityCode: string): string {
  return master.rules_global.city_configs.find((city) => city.city_code === cityCode)?.city_name ?? (cityCode || "未填");
}

export const CONNECTED_TOOLS: Array<{ id: string; title: string }> = [
  { id: "holiday", title: "节假日三薪核对" },
  { id: "sibase", title: "社保公积金调基" },
  { id: "performance", title: "绩效校准" },
  { id: "bonus", title: "年终奖避坑" },
  { id: "org", title: "组织幅度体检" },
  { id: "severance", title: "离职补偿测算" },
  { id: "offer", title: "定薪与录用" },
  { id: "screening", title: "简历初筛" },
  { id: "scorecard", title: "岗位评分卡" },
  { id: "efficiency", title: "年度人效" },
  { id: "payrollSandbox", title: "薪酬设计沙盘" },
  { id: "planning", title: "人力规划沙盘" },
];

export const PHASE3_PAGES = [
  { id: "leave", title: "假勤与医疗期" },
  { id: "merit", title: "年度调薪" },
  { id: "ats", title: "招聘流程" },
  { id: "bridge", title: "测评与盘点" },
  { id: "documents", title: "文书套打" },
  { id: "training", title: "培训服务期" },
  { id: "chains", title: "四条链路" },
] as const;

export const LATER_MODULES: Array<{ title: string; detail: string }> = [];
