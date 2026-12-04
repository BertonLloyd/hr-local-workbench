import { workbookFromSheets } from "./importing";

const ROSTER_HEADERS = [
  "工号",
  "姓名",
  "部门",
  "岗位",
  "入职日期",
  "离职日期",
  "离职类型",
  "离职主因",
  "核心骨干",
  "核心岗位",
  "编制人数",
];

const MONTH_HEADERS = [
  "工号",
  "月份",
  "基本工资",
  "企业五险一金",
  "奖金",
  "福利",
  "招聘费",
  "培训费",
  "外包劳务费",
  "产值",
  "招聘周期天数",
  "招聘需求",
];

export function templateRows(): unknown[][] {
  return [
    ROSTER_HEADERS,
    ["T001", "周予安", "销售部", "客户顾问", "2024-03-01", "", "", "", "否", "否", 40],
    ["T002", "吴景行", "研发部", "后端工程师", "2025-04-08", "", "", "", "是", "是", 42],
  ];
}

export function templateWorkbook(): ArrayBuffer {
  return workbookFromSheets([
    { name: "花名册", rows: templateRows() },
    {
      name: "月度经营台账",
      rows: [
        MONTH_HEADERS,
        ["T001", 1, 18000, 4500, 2000, 600, 0, 80, 0, 100000, "", 1],
        ["T001", 2, 18000, 4500, 2000, 600, 0, 80, 0, 101000, "", 1],
        ["T002", 4, 26000, 6500, 3000, 800, 6000, 80, 0, 110000, 52, 1],
      ],
    },
  ]);
}

export function detailWorkbook(
  year: number,
  rows: {
    id: string;
    name: string;
    department: string;
    role: string;
    hireDate: string;
    leaveDate: string;
    leaveType: string;
    month: number | "";
    base: number;
    social: number;
    bonus: number;
    welfare: number;
    recruit: number;
    training: number;
    outsource: number;
    output: number;
    cycleDays: number | "";
  }[],
): ArrayBuffer {
  const body = rows.map((row) => [
    row.id,
    row.name,
    row.department,
    row.role,
    row.hireDate,
    row.leaveDate,
    row.leaveType,
    row.month,
    1,
    row.base,
    row.social,
    row.bonus,
    row.welfare,
    row.recruit,
    row.training,
    row.outsource,
    row.output,
    row.cycleDays,
  ]);
  const headers = [
    "工号",
    "姓名",
    "部门",
    "岗位",
    "入职日期",
    "离职日期",
    "离职类型",
    "月份",
    "人数",
    "基本工资",
    "企业五险一金",
    "奖金",
    "福利",
    "招聘费",
    "培训费",
    "外包劳务费",
    "产值",
    "招聘周期天数",
  ];
  return workbookFromSheets([{ name: `${year}明细`, rows: [headers, ...body] }]);
}
