import { overlapsMonth } from "./calendar";
import { formatPercentRatio, round1 } from "./format";
import { computeSnapshot } from "./metrics";
import { defaultRules } from "./rules";
import type { Employee, Ledger, LeaveType, PersonMonth } from "./types";

const YEAR = 2025;
const SURNAMES = [
  "赵", "钱", "孙", "李", "周", "吴", "郑", "王", "冯", "陈", "褚", "卫", "蒋", "沈", "韩",
  "杨", "朱", "秦", "尤", "许", "何", "吕", "施", "张", "孔", "曹", "严", "华", "金", "魏",
  "陶", "姜", "戚", "谢", "邹", "喻", "柏", "水", "窦", "章", "云", "苏", "潘", "葛", "奚",
  "范", "彭", "郎", "鲁", "韦", "昌", "马", "苗", "凤", "花", "方", "俞", "任", "袁", "柳",
];
const GIVEN = ["予安", "景行", "清和"];

const RAW_COST: Record<string, { base: number; social: number; bonus: number; welfare: number }> = {
  销售部: { base: 18000, social: 4500, bonus: 3000, welfare: 800 },
  研发部: { base: 26000, social: 6500, bonus: 4000, welfare: 1000 },
  交付部: { base: 15000, social: 3800, bonus: 1800, welfare: 600 },
  市场部: { base: 16000, social: 4000, bonus: 2200, welfare: 700 },
  职能部: { base: 14000, social: 3500, bonus: 1500, welfare: 500 },
};

interface Seed {
  department: string;
  role: string;
  hireDate: string;
  leaveDates: (string | null)[];
  leaveType: LeaveType | null;
  cycles: (number | null)[];
  leaveReasons?: (string | null)[];
  coreFlags?: boolean[];
}

function nulls(count: number): null[] {
  return Array.from({ length: count }, () => null);
}

function personName(index: number): string {
  return `${SURNAMES[index % SURNAMES.length]}${GIVEN[Math.floor(index / SURNAMES.length)]}`;
}

function buildPeople(seeds: Seed[]): Employee[] {
  const employees: Employee[] = [];
  for (const seed of seeds) {
    if (seed.leaveDates.length !== seed.cycles.length) {
      throw new Error("入离职与招聘周期条数不一致");
    }
    for (let i = 0; i < seed.leaveDates.length; i += 1) {
      const sequence = employees.length + 1;
      const leaveDate = seed.leaveDates[i];
      employees.push({
        id: `E${String(sequence).padStart(3, "0")}`,
        name: personName(employees.length),
        department: seed.department,
        role: seed.role,
        hireDate: seed.hireDate,
        leaveDate,
        leaveType: leaveDate ? seed.leaveType : null,
        leaveReason: leaveDate ? (seed.leaveReasons?.[i] ?? null) : null,
        core: leaveDate ? Boolean(seed.coreFlags?.[i]) : false,
        coreRole: /经理|工程师/.test(seed.role),
        months: [],
      });
    }
  }
  return employees;
}

function curveOutput(month: number): number {
  if (month === 1) return 100_000;
  if (month === 12) return 112_400;
  return 100_000 + Math.round((12_400 * (month - 1)) / 11);
}

function pair(records: PersonMonth[], base: number, delta: number) {
  for (let i = 0; i < records.length; i += 1) {
    if (i % 2 === 0 && i + 1 < records.length) records[i].output = base + delta;
    else if (i % 2 === 1) records[i].output = base - delta;
    else records[i].output = base;
  }
}

function recordsOf(employees: Employee[], months: number[]): PersonMonth[] {
  const found: PersonMonth[] = [];
  for (const employee of employees) {
    for (const record of employee.months) {
      if (months.includes(record.month)) found.push(record);
    }
  }
  return found;
}

function transfer(from: PersonMonth[], to: PersonMonth[], amount: number) {
  if (from.length === 0 || to.length === 0 || amount <= 0) return;
  let left = amount;
  for (let i = 0; i < from.length && left > 0; i += 1) {
    const room = Math.max(0, from[i].output - 1000);
    const take = i === from.length - 1 ? Math.min(left, room) : Math.min(left, room, Math.ceil(amount / from.length));
    from[i].output -= take;
    left -= take;
  }
  const moved = amount - left;
  const share = Math.floor(moved / to.length);
  let remainder = moved - share * to.length;
  for (const record of to) {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    record.output += share + extra;
  }
}

function outputSum(employees: Employee[]): number {
  return employees.reduce(
    (sum, employee) => sum + employee.months.reduce((inner, record) => inner + record.output, 0),
    0,
  );
}

function rawLabor(record: PersonMonth): number {
  return record.base + record.social + record.bonus + record.welfare;
}

function applyFinancials(employees: Employee[]) {
  for (const employee of employees) {
    const cost = RAW_COST[employee.department] ?? RAW_COST["职能部"];
    for (let month = 1; month <= 12; month += 1) {
      if (!overlapsMonth(employee.hireDate, employee.leaveDate, YEAR, month)) continue;
      const hired =
        employee.hireDate.startsWith(`${YEAR}-`) && Number(employee.hireDate.slice(5, 7)) === month;
      employee.months.push({
        month,
        base: cost.base,
        social: cost.social,
        bonus: cost.bonus,
        welfare: cost.welfare,
        recruit: hired ? 6000 : 0,
        training: 80,
        outsource: employee.department === "交付部" ? 500 : 0,
        output: curveOutput(month),
        hired,
        cycleDays: hired ? cycleOf(employee) : null,
      });
    }
  }
  const january = recordsOf(employees, [1]);
  const december = recordsOf(employees, [12]);
  const middle = recordsOf(employees, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  pair(january, 100_000, 1800);
  pair(december, 112_400, 2400);
  let sum = outputSum(employees);
  const remainder = sum % 500;
  if (remainder !== 0) {
    const host = middle[0];
    if (!host || host.output <= remainder) throw new Error("无法把产值对齐到可整除的总额");
    host.output -= remainder;
    sum -= remainder;
  }
  const annualRate = includedRaw(employees) / sum;
  const q3Rate = includedRaw(employees, [7, 8, 9]) / recordsOf(employees, [7, 8, 9]).reduce((s, r) => s + r.output, 0);
  if (round1(annualRate * 100) === round1(q3Rate * 100)) {
    transfer(recordsOf(employees, [7, 8, 9]), recordsOf(employees, [2]), 400_000);
  }
  sum = outputSum(employees);
  if (sum % 500 !== 0) {
    const host = middle[0];
    const extra = sum % 500;
    if (!host || host.output <= extra) throw new Error("产值对齐失败");
    host.output -= extra;
    sum -= extra;
  }
  const laborTarget = (sum / 500) * 143;
  const slots = employees.flatMap((employee) => employee.months);
  const rawSum = slots.reduce((total, record) => total + rawLabor(record), 0);
  let assigned = 0;
  slots.forEach((record, index) => {
    const raw = rawLabor(record);
    const included =
      index === slots.length - 1 ? laborTarget - assigned : Math.floor((raw * laborTarget) / rawSum);
    if (index !== slots.length - 1) assigned += included;
    const base = Math.floor(included * 0.72);
    const social = Math.floor(included * 0.16);
    const bonus = Math.floor(included * 0.08);
    record.base = base;
    record.social = social;
    record.bonus = bonus;
    record.welfare = included - base - social - bonus;
  });
}

function cycleOf(employee: Employee): number | null {
  const matched = CYCLE_INDEX.get(employee.id);
  return matched ?? null;
}

const CYCLE_INDEX = new Map<string, number>();

function rememberCycles(employees: Employee[], seeds: Seed[]) {
  let cursor = 0;
  for (const seed of seeds) {
    for (const cycle of seed.cycles) {
      const employee = employees[cursor];
      cursor += 1;
      if (cycle !== null && employee) CYCLE_INDEX.set(employee.id, cycle);
    }
  }
}

function includedRaw(employees: Employee[], months?: number[]): number {
  let total = 0;
  for (const employee of employees) {
    for (const record of employee.months) {
      if (months && !months.includes(record.month)) continue;
      total += rawLabor(record);
    }
  }
  return total;
}

function seeds(): Seed[] {
  return [
    {
      department: "交付部",
      role: "实施顾问",
      hireDate: "2023-03-01",
      leaveDates: nulls(34),
      leaveType: null,
      cycles: nulls(34),
    },
    {
      department: "交付部",
      role: "项目经理",
      hireDate: "2024-04-01",
      leaveDates: [
        "2025-07-08",
        "2025-07-18",
        "2025-07-29",
        "2025-08-06",
        "2025-08-15",
        "2025-08-25",
        "2025-09-04",
        "2025-09-12",
        "2025-09-18",
      ],
      leaveType: "主动",
      cycles: nulls(9),
      leaveReasons: ["项目负荷", "项目负荷", "项目负荷", "项目负荷", "项目负荷", "薪酬", "薪酬", "发展", "发展"],
      coreFlags: [true, true, true, true, false, false, false, false, false],
    },
    {
      department: "交付部",
      role: "实施顾问",
      hireDate: "2025-10-08",
      leaveDates: [null],
      leaveType: null,
      cycles: [18],
    },
    {
      department: "交付部",
      role: "实施顾问",
      hireDate: "2025-10-20",
      leaveDates: [null],
      leaveType: null,
      cycles: [22],
    },
    {
      department: "交付部",
      role: "项目经理",
      hireDate: "2025-11-03",
      leaveDates: [null],
      leaveType: null,
      cycles: [20],
    },
    {
      department: "交付部",
      role: "项目经理",
      hireDate: "2025-11-15",
      leaveDates: [null],
      leaveType: null,
      cycles: [24],
    },
    {
      department: "交付部",
      role: "实施顾问",
      hireDate: "2025-12-01",
      leaveDates: [null],
      leaveType: null,
      cycles: [19],
    },
    {
      department: "研发部",
      role: "后端工程师",
      hireDate: "2022-06-01",
      leaveDates: nulls(33),
      leaveType: null,
      cycles: nulls(33),
    },
    {
      department: "研发部",
      role: "前端工程师",
      hireDate: "2023-05-01",
      leaveDates: ["2025-05-20", "2025-08-14"],
      leaveType: "主动",
      cycles: nulls(2),
    },
    {
      department: "研发部",
      role: "后端工程师",
      hireDate: "2025-02-10",
      leaveDates: [null],
      leaveType: null,
      cycles: [46],
    },
    {
      department: "研发部",
      role: "前端工程师",
      hireDate: "2025-04-08",
      leaveDates: [null],
      leaveType: null,
      cycles: [52],
    },
    {
      department: "研发部",
      role: "测试工程师",
      hireDate: "2025-06-16",
      leaveDates: [null],
      leaveType: null,
      cycles: [58],
    },
    {
      department: "研发部",
      role: "后端工程师",
      hireDate: "2025-09-09",
      leaveDates: [null],
      leaveType: null,
      cycles: [64],
    },
    {
      department: "研发部",
      role: "前端工程师",
      hireDate: "2025-11-12",
      leaveDates: [null],
      leaveType: null,
      cycles: [70],
    },
    {
      department: "销售部",
      role: "客户顾问",
      hireDate: "2021-04-01",
      leaveDates: nulls(35),
      leaveType: null,
      cycles: nulls(35),
    },
    {
      department: "销售部",
      role: "销售经理",
      hireDate: "2023-01-15",
      leaveDates: ["2025-03-12", "2025-10-21"],
      leaveType: "主动",
      cycles: nulls(2),
    },
    {
      department: "销售部",
      role: "客户顾问",
      hireDate: "2022-11-01",
      leaveDates: ["2025-04-16"],
      leaveType: "被动",
      cycles: nulls(1),
    },
    {
      department: "销售部",
      role: "客户顾问",
      hireDate: "2025-03-04",
      leaveDates: [null],
      leaveType: null,
      cycles: [25],
    },
    {
      department: "销售部",
      role: "销售经理",
      hireDate: "2025-05-13",
      leaveDates: [null],
      leaveType: null,
      cycles: [28],
    },
    {
      department: "销售部",
      role: "客户顾问",
      hireDate: "2025-07-07",
      leaveDates: [null],
      leaveType: null,
      cycles: [30],
    },
    {
      department: "销售部",
      role: "客户顾问",
      hireDate: "2025-09-22",
      leaveDates: [null],
      leaveType: null,
      cycles: [22],
    },
    {
      department: "市场部",
      role: "市场专员",
      hireDate: "2022-09-01",
      leaveDates: nulls(21),
      leaveType: null,
      cycles: nulls(21),
    },
    {
      department: "市场部",
      role: "品牌策划",
      hireDate: "2023-07-01",
      leaveDates: ["2025-11-06"],
      leaveType: "主动",
      cycles: nulls(1),
    },
    {
      department: "市场部",
      role: "市场专员",
      hireDate: "2025-04-15",
      leaveDates: [null],
      leaveType: null,
      cycles: [20],
    },
    {
      department: "市场部",
      role: "品牌策划",
      hireDate: "2025-08-19",
      leaveDates: [null],
      leaveType: null,
      cycles: [26],
    },
    {
      department: "职能部",
      role: "人事专员",
      hireDate: "2021-08-01",
      leaveDates: nulls(23),
      leaveType: null,
      cycles: nulls(23),
    },
    {
      department: "职能部",
      role: "财务专员",
      hireDate: "2023-02-01",
      leaveDates: ["2025-06-30"],
      leaveType: "被动",
      cycles: nulls(1),
    },
    {
      department: "职能部",
      role: "人事专员",
      hireDate: "2025-03-18",
      leaveDates: [null],
      leaveType: null,
      cycles: [15],
    },
    {
      department: "职能部",
      role: "行政专员",
      hireDate: "2025-08-05",
      leaveDates: [null],
      leaveType: null,
      cycles: [18],
    },
  ];
}

function buildDemand() {
  const plan: [string, number][] = [
    ["研发部", 12],
    ["销售部", 6],
    ["交付部", 8],
    ["市场部", 4],
    ["职能部", 3],
  ];
  const rows: Ledger["recruitDemand"] = [];
  for (const [department, total] of plan) {
    const base = Math.floor(total / 12);
    let remainder = total - base * 12;
    for (let month = 1; month <= 12; month += 1) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      rows.push({ department, month, demand: base + extra });
    }
  }
  return rows;
}

let cached: Ledger | null = null;

export function withDemoLedger<T>(rules: T): { ledger: Ledger; rules: T } {
  return { ledger: buildDemoLedger(), rules };
}

export function buildDemoLedger(): Ledger {
  if (cached) {
    return structuredClone(cached);
  }
  CYCLE_INDEX.clear();
  const plan = seeds();
  const employees = buildPeople(plan);
  rememberCycles(employees, plan);
  applyFinancials(employees);
  const ledger: Ledger = {
    year: YEAR,
    source: "demo",
    employees,
    staffing: {
      销售部: 46,
      研发部: 44,
      交付部: 42,
      市场部: 26,
      职能部: 28,
    },
    recruitDemand: buildDemand(),
  };
  assertInvariants(ledger);
  cached = ledger;
  return structuredClone(ledger);
}

function assertInvariants(ledger: Ledger) {
  if (ledger.employees.length !== 180) {
    throw new Error(`脱敏台账应为 180 人，当前 ${ledger.employees.length} 人`);
  }
  const rules = defaultRules();
  const annual = computeSnapshot(ledger, rules, {
    department: "全公司",
    grain: "年",
    quarter: 3,
    month: 1,
  });
  const delivery = computeSnapshot(ledger, rules, {
    department: "交付部",
    grain: "季",
    quarter: 3,
    month: 1,
  });
  const research = computeSnapshot(ledger, rules, {
    department: "研发部",
    grain: "年",
    quarter: 1,
    month: 1,
  });
  const q3 = computeSnapshot(ledger, rules, {
    department: "全公司",
    grain: "季",
    quarter: 3,
    month: 1,
  });
  if (delivery.opening !== 43 || delivery.voluntary !== 9 || delivery.closing !== 34) {
    throw new Error("交付部第三季度人数没有对上");
  }
  if (formatPercentRatio(delivery.voluntaryRate) !== "26.5%") {
    throw new Error("交付部第三季度主动离职率没有落到 26.5%");
  }
  if (annual.perCapitaStart !== 100_000 || annual.perCapitaEnd !== 112_400) {
    throw new Error("年初年末人均产值没有对上");
  }
  if (formatPercentRatio(annual.perCapitaLift) !== "12.4%") {
    throw new Error("全年人均产值提升没有落到 12.4%");
  }
  if (annual.laborCost * 500 !== annual.output * 143) {
    throw new Error("人工成本与产值没有形成 28.6%");
  }
  if (formatPercentRatio(annual.laborCostRate) !== "28.6%") {
    throw new Error("人工成本率没有落到 28.6%");
  }
  if (research.avgCycleDays !== 58) {
    throw new Error("研发部招聘周期没有落到 58 天");
  }
  if (formatPercentRatio(q3.laborCostRate) === formatPercentRatio(annual.laborCostRate)) {
    throw new Error("季度成本率应与全年不同");
  }
}
