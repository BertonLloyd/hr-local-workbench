import { read, utils } from "xlsx";
import type { Education, Resume, Stint } from "./types";

export const FIELD_KEYS = [
  "name",
  "education",
  "expectedSalary",
  "experience",
  "major",
  "school",
  "skills",
  "city",
  "phone",
  "email",
  "summary",
] as const;

export type FieldKey = (typeof FIELD_KEYS)[number];

export interface FieldDef {
  key: FieldKey;
  label: string;
  required: boolean;
  aliases: string[];
}

export const FIELD_DEFS: FieldDef[] = [
  { key: "name", label: "姓名", required: true, aliases: ["姓名", "候选人", "候选人姓名", "名字", "人员姓名"] },
  { key: "education", label: "学历", required: true, aliases: ["学历", "最高学历", "教育程度", "学历层次"] },
  {
    key: "expectedSalary",
    label: "期望月薪（元）",
    required: true,
    aliases: ["期望月薪（元）", "期望月薪", "期望薪资", "期望薪酬", "希望月收入", "希望工资"],
  },
  { key: "experience", label: "工作经历", required: true, aliases: ["工作经历", "履历", "工作经验", "过往履历", "履历原文"] },
  { key: "major", label: "专业", required: false, aliases: ["专业", "所学专业"] },
  { key: "school", label: "毕业院校", required: false, aliases: ["毕业院校", "院校", "学校", "毕业学校"] },
  { key: "skills", label: "技能关键词", required: false, aliases: ["技能关键词", "技能", "核心技能", "技能关键字"] },
  { key: "city", label: "城市", required: false, aliases: ["城市", "现居城市", "所在城市"] },
  { key: "phone", label: "手机", required: false, aliases: ["手机", "手机号", "电话", "联系电话"] },
  { key: "email", label: "邮箱", required: false, aliases: ["邮箱", "电子邮箱", "邮件"] },
  { key: "summary", label: "备注", required: false, aliases: ["备注", "自我评价", "简介", "个人总结"] },
];

export type ColumnMapping = Record<FieldKey, string | null>;

export interface MappedImport {
  resumes: Resume[];
  errors: string[];
  warnings: string[];
}

export function rowsForPreview<T>(rows: T[]): T[] {
  return rows.slice();
}

export function emptyMapping(): ColumnMapping {
  return {
    name: null,
    education: null,
    expectedSalary: null,
    experience: null,
    major: null,
    school: null,
    skills: null,
    city: null,
    phone: null,
    email: null,
    summary: null,
  };
}

function compactHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

export function suggestMapping(headers: string[]): ColumnMapping {
  const mapping = emptyMapping();
  const used = new Set<string>();
  const pick = (def: FieldDef, predicate: (header: string) => boolean) => {
    if (mapping[def.key]) return;
    const found = headers.find((header) => !used.has(header) && predicate(header));
    if (!found) return;
    mapping[def.key] = found;
    used.add(found);
  };
  FIELD_DEFS.forEach((def) => {
    pick(def, (header) => def.aliases.some((alias) => compactHeader(header) === compactHeader(alias)));
  });
  FIELD_DEFS.forEach((def) => {
    pick(def, (header) => def.aliases.some((alias) => compactHeader(header).includes(compactHeader(alias))));
  });
  return mapping;
}

export function parseSalaryYuan(input: unknown): number | null {
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) return null;
    return input;
  }
  let text = String(input ?? "").trim();
  if (!text) return null;
  text = text.replace(/[,\s，]/g, "").replace(/人民币|元|￥|¥/g, "");
  let multiplier = 1;
  if (text.endsWith("万")) {
    multiplier = 10000;
    text = text.slice(0, -1);
  }
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text) * multiplier;
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

export function parseScoreLine(input: unknown): number | null {
  const value = typeof input === "number" ? input : Number(String(input ?? "").trim());
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0 || value > 100) return null;
  return value;
}

export function parseOpenNumber(input: unknown, max: number): number | null {
  const text = String(input ?? "").trim();
  if (!/^\d+(\.\d+)?$/.test(text) && typeof input !== "number") return null;
  const value = typeof input === "number" ? input : Number(text);
  if (!Number.isFinite(value) || value < 0 || value > max) return null;
  return value;
}

const EDUCATION_ORDER: Array<{ word: string; education: Education }> = [
  { word: "博士", education: "博士" },
  { word: "硕士", education: "硕士" },
  { word: "研究生", education: "硕士" },
  { word: "本科", education: "本科" },
  { word: "学士", education: "本科" },
  { word: "大专", education: "大专" },
  { word: "专科", education: "大专" },
  { word: "中专", education: "中专" },
  { word: "中职", education: "中专" },
  { word: "职高", education: "中专" },
  { word: "高中", education: "高中" },
];

export function parseEducation(input: string): Education | null {
  const text = input.replace(/\s/g, "");
  const found = EDUCATION_ORDER.find((item) => text.includes(item.word));
  return found?.education ?? null;
}

export function isCurrentMarker(input: string): boolean {
  return /^(至今|今|在职|现在|目前|在职中)$/.test(input.trim());
}

export function normalizeYearMonth(input: string): string | null {
  const text = input.trim();
  if (!text || isCurrentMarker(text)) return null;
  const matched = /^(\d{4})\s*[-/.年]\s*(\d{1,2})/.exec(text);
  if (matched) {
    const month = Number(matched[2]);
    if (month < 1 || month > 12) return null;
    return `${matched[1]}-${String(month).padStart(2, "0")}`;
  }
  if (/^\d+(\.\d+)?$/.test(text)) return excelSerialToYearMonth(Number(text));
  return null;
}

function excelSerialToYearMonth(serial: number): string | null {
  if (serial < 20000 || serial > 80000) return null;
  const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
  const year = utc.getUTCFullYear();
  const month = utc.getUTCMonth() + 1;
  if (year < 1970 || year > 2100) return null;
  return `${year}-${String(month).padStart(2, "0")}`;
}

function experienceFlags(flag: string): { intern: boolean; campus: boolean } {
  const text = flag.trim();
  if (text === "" || text === "否" || text === "非" || text === "0") return { intern: false, campus: false };
  return {
    intern: text === "是" || text.includes("实习"),
    campus: text.includes("应届") || text.includes("校招"),
  };
}

export function parseExperience(raw: string): { stints: Stint[]; unparsed: boolean } {
  const text = raw.trim();
  if (!text) return { stints: [], unparsed: false };
  const segments = text
    .split(/[；;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const stints: Stint[] = [];
  let failed = 0;
  segments.forEach((segment) => {
    const parts = segment.split("|").map((item) => item.trim());
    if (parts.length < 4) {
      failed += 1;
      return;
    }
    const company = parts[0] ?? "";
    const title = parts[1] ?? "";
    const start = normalizeYearMonth(parts[2] ?? "");
    const endRaw = parts[3] ?? "";
    const current = isCurrentMarker(endRaw);
    const end = current ? null : normalizeYearMonth(endRaw);
    if (!company || !title || !start || (!current && !end)) {
      failed += 1;
      return;
    }
    const flags = experienceFlags(parts[5] ?? "");
    stints.push({
      company,
      title,
      start,
      end,
      industry: parts[4] ?? "",
      highlights: "",
      intern: flags.intern,
      campus: flags.campus,
    });
  });
  if (stints.length === 0) {
    return {
      unparsed: true,
      stints: [
        {
          company: "经历原文",
          title: "待拆分",
          start: "2019-01",
          end: null,
          industry: "",
          highlights: text,
          intern: false,
          campus: false,
          unparsed: true,
        },
      ],
    };
  }
  return { stints, unparsed: failed > 0 };
}

function cellToString(cell: unknown): string {
  if (cell == null) return "";
  if (typeof cell === "number") return Number.isInteger(cell) ? String(cell) : String(cell);
  if (cell instanceof Date) {
    const year = cell.getFullYear();
    const month = String(cell.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  }
  return String(cell).trim();
}

export function readSpreadsheet(data: ArrayBuffer | Uint8Array): { headers: string[]; rows: Record<string, string>[] } {
  const book = read(data, { type: "array", cellDates: false });
  const sheetName = book.SheetNames[0];
  if (!sheetName) return { headers: [], rows: [] };
  const sheet = book.Sheets[sheetName];
  if (!sheet) return { headers: [], rows: [] };
  const matrix = utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: "" });
  if (matrix.length === 0) return { headers: [], rows: [] };
  const headerRow = matrix[0] ?? [];
  const headers = headerRow.map((cell, index) => cellToString(cell).trim() || `未命名列${index + 1}`);
  const rows: Record<string, string>[] = [];
  for (let index = 1; index < matrix.length; index += 1) {
    const line = matrix[index] ?? [];
    if (line.every((cell) => cellToString(cell).trim() === "")) continue;
    const record: Record<string, string> = {};
    headers.forEach((header, column) => {
      record[header] = cellToString(line[column]);
    });
    rows.push(record);
  }
  return { headers, rows };
}

function skillList(raw: string): string[] {
  return raw
    .split(/[、,，;；\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function applyMapping(rows: Record<string, string>[], mapping: ColumnMapping): MappedImport {
  const resumes: Resume[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  rows.forEach((row, index) => {
    const lineNo = index + 1;
    const readField = (key: FieldKey) => {
      const header = mapping[key];
      if (!header) return "";
      return (row[header] ?? "").trim();
    };
    const name = readField("name");
    const educationText = readField("education");
    const salaryText = readField("expectedSalary");
    const experienceText = readField("experience");
    if (!name) {
      errors.push(`第 ${lineNo} 行缺少姓名，这一行没有导入。`);
      return;
    }
    const education = parseEducation(educationText);
    if (!education) {
      errors.push(`第 ${lineNo} 行「${name}」的学历无法识别，这一行没有导入。`);
      return;
    }
    if (!salaryText) {
      errors.push(`第 ${lineNo} 行「${name}」缺少期望月薪，这一行没有导入。`);
      return;
    }
    const expectedSalary = parseSalaryYuan(salaryText);
    if (expectedSalary == null) {
      errors.push(`第 ${lineNo} 行「${name}」的期望月薪不是纯数字，这一行没有导入。`);
      return;
    }
    if (!experienceText) {
      errors.push(`第 ${lineNo} 行「${name}」缺少工作经历，这一行没有导入。`);
      return;
    }
    const parsed = parseExperience(experienceText);
    if (parsed.unparsed) {
      warnings.push(`「${name}」的工作经历没有按“公司|职位|开始|结束|行业|是否实习”拆开，已整段保留，稳定性请人工再看。`);
    } else if (parsed.stints.length === 0) {
      errors.push(`第 ${lineNo} 行「${name}」的工作经历是空的，这一行没有导入。`);
      return;
    }
    resumes.push({
      id: `imp-${lineNo}-${name}`,
      name,
      education,
      school: readField("school"),
      major: readField("major"),
      city: readField("city"),
      phone: readField("phone"),
      email: readField("email"),
      expectedSalary,
      skills: skillList(readField("skills")),
      summary: readField("summary"),
      stints: parsed.stints,
    });
  });
  return { resumes, errors, warnings };
}

export function parseResumeText(text: string, fileName: string): { resume: Resume | null; error: string | null; warning: string | null } {
  const source = text.replace(/^\uFEFF/, "");
  const buckets = new Map<string, string>();
  const experience: string[] = [];
  let inExperience = false;
  source.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const matched = /^(姓名|学历|最高学历|专业|毕业院校|院校|期望月薪（元）|期望月薪|技能关键词|技能|城市|手机|邮箱|备注|工作经历)\s*[:：]\s*(.*)$/.exec(trimmed);
    if (matched?.[1] === "工作经历") {
      inExperience = true;
      if (matched[2]?.trim()) experience.push(matched[2].trim());
      return;
    }
    if (matched && !inExperience) {
      buckets.set(matched[1], matched[2]?.trim() ?? "");
      return;
    }
    if (inExperience) experience.push(trimmed);
  });
  const name = buckets.get("姓名") ?? "";
  if (!name) return { resume: null, error: `${fileName} 没有找到「姓名：」，这份没有导入。`, warning: null };
  const education = parseEducation(buckets.get("学历") ?? buckets.get("最高学历") ?? "");
  if (!education) return { resume: null, error: `${fileName} 的学历无法识别。`, warning: null };
  const salaryRaw = buckets.get("期望月薪（元）") ?? buckets.get("期望月薪") ?? "";
  const expectedSalary = parseSalaryYuan(salaryRaw);
  if (expectedSalary == null) return { resume: null, error: `${fileName} 的期望月薪请写成纯数字。`, warning: null };
  const parsed = parseExperience(experience.join("\n"));
  return {
    resume: {
      id: `txt-${fileName}-${name}`,
      name,
      education,
      school: buckets.get("毕业院校") ?? buckets.get("院校") ?? "",
      major: buckets.get("专业") ?? "",
      city: buckets.get("城市") ?? "",
      phone: buckets.get("手机") ?? "",
      email: buckets.get("邮箱") ?? "",
      expectedSalary,
      skills: skillList(buckets.get("技能关键词") ?? buckets.get("技能") ?? ""),
      summary: buckets.get("备注") ?? "",
      stints: parsed.stints,
    },
    error: null,
    warning: parsed.unparsed ? `${name} 的工作经历未按模板拆分，已整段保留。` : null,
  };
}
