import * as XLSX from "xlsx";
import type { CompKind, LevelId, Position, TrackSeed } from "./types";
import { LEVEL_IDS } from "./types";

export type SheetRole = "position" | "duty" | "competency" | "skip";

export type ParsedSheet = {
  name: string;
  headers: string[];
  rows: string[][];
};

export type SheetMapping = {
  role: SheetRole;
  columns: Record<string, number | null>;
};

export const POSITION_FIELDS = [
  "序列名称",
  "职级编码",
  "岗位名称",
  "汇报对象",
  "管辖范围",
  "决策权限",
  "核心价值",
  "工作范围",
  "核心产出",
  "硬性学历",
  "硬性年限",
  "硬性专业技能",
  "硬性行业背景",
  "加分学历",
  "加分年限",
  "加分专业技能",
  "加分行业背景",
] as const;

export const DUTY_FIELDS = ["序列名称", "职级编码", "职责名称", "占比", "交付物与产出标准"] as const;

export const COMP_FIELDS = [
  "序列名称",
  "职级编码",
  "胜任力名称",
  "类别",
  "权重",
  "目标分",
  "一分行为",
  "三分行为",
  "五分行为",
  "面试追问",
  "追问要点",
] as const;

const REQUIRED: Record<Exclude<SheetRole, "skip">, string[]> = {
  position: ["序列名称", "职级编码", "岗位名称"],
  duty: ["序列名称", "职级编码", "职责名称", "占比"],
  competency: ["序列名称", "职级编码", "胜任力名称", "权重"],
};

export function cellToString(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

export function parseWeight(input: string): number | null {
  const text = input.trim().replace(/,/g, "").replace(/%$/g, "").trim();
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

export function guessRole(headers: string[]): SheetRole {
  const joined = headers.join(" ");
  if (joined.includes("交付物") || (joined.includes("职责") && joined.includes("占比"))) return "duty";
  if (joined.includes("胜任力") || joined.includes("一分行为") || joined.includes("面试追问")) return "competency";
  if (joined.includes("岗位名称") || joined.includes("核心价值")) return "position";
  return "skip";
}

export function guessColumns(headers: string[], fields: readonly string[]): Record<string, number | null> {
  const used = new Set<number>();
  const columns: Record<string, number | null> = {};
  for (const field of fields) {
    const exact = headers.findIndex((header, index) => header.trim() === field && !used.has(index));
    if (exact >= 0) {
      columns[field] = exact;
      used.add(exact);
      continue;
    }
    const fuzzy = headers.findIndex((header, index) => !used.has(index) && header.trim().includes(field));
    columns[field] = fuzzy >= 0 ? fuzzy : null;
    if (fuzzy >= 0) used.add(fuzzy);
  }
  return columns;
}

export function autoMapping(sheets: ParsedSheet[]): SheetMapping[] {
  return sheets.map((sheet) => {
    const role = guessRole(sheet.headers);
    const fields = role === "position" ? POSITION_FIELDS : role === "duty" ? DUTY_FIELDS : role === "competency" ? COMP_FIELDS : [];
    return { role, columns: guessColumns(sheet.headers, fields) };
  });
}

export function readWorkbook(data: ArrayBuffer | Uint8Array): ParsedSheet[] {
  const book = XLSX.read(data, { type: "array", cellDates: false });
  return book.SheetNames.map((name) => {
    const sheet = book.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "", blankrows: false }) as unknown[][];
    const rows = matrix.map((row) => (Array.isArray(row) ? row : []).map((cell) => cellToString(cell)));
    const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
    const padded = rows.map((row) => {
      const next = row.slice();
      while (next.length < width) next.push("");
      return next;
    });
    const headers = (padded[0] ?? []).map((cell) => cell.trim());
    const body = padded.slice(1).filter((row) => row.some((cell) => cell.trim() !== ""));
    return { name, headers, rows: body };
  });
}

function pick(row: string[], columns: Record<string, number | null>, field: string): string {
  const index = columns[field];
  if (index == null || index < 0) return "";
  return row[index] ?? "";
}

function classifyKind(raw: string): { kind: CompKind; warning?: string } {
  const text = raw.trim();
  if (text === "专业硬技能" || text.includes("专业") || text.includes("硬技能")) return { kind: "专业硬技能" };
  if (text === "通用素质" || text.includes("通用") || text.includes("管理") || text.includes("价值观")) return { kind: "通用素质" };
  if (!text) return { kind: "通用素质", warning: "有胜任力未填写类别，已标为通用素质。" };
  return { kind: "通用素质", warning: `类别无法识别，已标为通用素质。原值：${text}` };
}

export type ImportResult = {
  positions: Position[];
  warnings: string[];
  error?: string;
};

export function mappingIssues(sheets: ParsedSheet[], mappings: SheetMapping[]): string[] {
  const issues: string[] = [];
  sheets.forEach((sheet, index) => {
    const mapping = mappings[index];
    if (!mapping || mapping.role === "skip") return;
    for (const field of REQUIRED[mapping.role]) {
      if (mapping.columns[field] == null) issues.push(`「${sheet.name}」还没有对应「${field}」这一列。`);
    }
  });
  return issues;
}

export function importSheets(sheets: ParsedSheet[], mappings: SheetMapping[], levelCodes: { id: LevelId; code: string }[]): ImportResult {
  const issues = mappingIssues(sheets, mappings);
  if (issues.length) return { positions: [], warnings: [], error: issues[0] };
  const warnings: string[] = [];
  type Draft = Position;
  const drafts = new Map<string, Draft>();
  const codeToLevel = new Map<string, LevelId>();
  levelCodes.forEach((level) => codeToLevel.set(level.code, level.id));
  LEVEL_IDS.forEach((id) => codeToLevel.set(id, id));
  const knownCodes = [...codeToLevel.keys()];

  const ensure = (trackName: string, levelCode: string, title = ""): Draft | null => {
    const levelId = codeToLevel.get(levelCode);
    if (!levelId) {
      warnings.push(`职级编码「${levelCode}」不在当前四档编码中（${knownCodes.join("、")}），该行已跳过。`);
      return null;
    }
    const key = `${trackName}::${levelId}`;
    const existing = drafts.get(key);
    if (existing) {
      if (title && !existing.title) existing.title = title;
      return existing;
    }
    const created: Draft = {
      trackId: trackName,
      trackName,
      levelId,
      levelLadder: "",
      levelCode,
      title,
      reportTo: "",
      span: "",
      decision: "",
      value: "",
      workScope: "",
      outputHeadline: "",
      duties: [],
      hard: { education: "", years: "", skill: "", industry: "" },
      plus: { education: "", years: "", skill: "", industry: "" },
      competencies: [],
      appliedTags: [],
    };
    drafts.set(key, created);
    return created;
  };

  sheets.forEach((sheet, index) => {
    const mapping = mappings[index];
    if (!mapping || mapping.role === "skip") return;
    sheet.rows.forEach((row) => {
      const trackName = pick(row, mapping.columns, "序列名称").trim();
      const levelCode = pick(row, mapping.columns, "职级编码").trim();
      if (!trackName || !levelCode) return;
      if (mapping.role === "position") {
        const title = pick(row, mapping.columns, "岗位名称");
        const draft = ensure(trackName, levelCode, title);
        if (!draft) return;
        draft.title = title || draft.title;
        draft.reportTo = pick(row, mapping.columns, "汇报对象");
        draft.span = pick(row, mapping.columns, "管辖范围");
        draft.decision = pick(row, mapping.columns, "决策权限");
        draft.value = pick(row, mapping.columns, "核心价值");
        draft.workScope = pick(row, mapping.columns, "工作范围");
        draft.outputHeadline = pick(row, mapping.columns, "核心产出");
        draft.hard = {
          education: pick(row, mapping.columns, "硬性学历"),
          years: pick(row, mapping.columns, "硬性年限"),
          skill: pick(row, mapping.columns, "硬性专业技能"),
          industry: pick(row, mapping.columns, "硬性行业背景"),
        };
        draft.plus = {
          education: pick(row, mapping.columns, "加分学历"),
          years: pick(row, mapping.columns, "加分年限"),
          skill: pick(row, mapping.columns, "加分专业技能"),
          industry: pick(row, mapping.columns, "加分行业背景"),
        };
      }
      if (mapping.role === "duty") {
        const draft = ensure(trackName, levelCode);
        if (!draft) return;
        const name = pick(row, mapping.columns, "职责名称");
        const deliverable = pick(row, mapping.columns, "交付物与产出标准");
        const weightText = pick(row, mapping.columns, "占比");
        const weight = parseWeight(weightText);
        if (weight == null) warnings.push(`「${trackName} / ${levelCode}」有一条职责占比无法识别，已按 0 保留原文职责。`);
        draft.duties.push({
          id: `${draft.trackId}-${draft.levelId}-d${draft.duties.length}`,
          name,
          deliverable,
          weight: weight ?? 0,
          baseWeight: weight ?? 0,
          affinity: {},
        });
      }
      if (mapping.role === "competency") {
        const draft = ensure(trackName, levelCode);
        if (!draft) return;
        const kindInfo = classifyKind(pick(row, mapping.columns, "类别"));
        if (kindInfo.warning) warnings.push(kindInfo.warning);
        const weight = parseWeight(pick(row, mapping.columns, "权重"));
        const target = parseWeight(pick(row, mapping.columns, "目标分"));
        let targetScore = target ?? 3;
        if (target != null && (target < 1 || target > 5)) {
          warnings.push(`目标分 ${target} 超出 1–5，已按边界计入雷达。`);
          targetScore = Math.min(5, Math.max(1, target));
        }
        draft.competencies.push({
          id: `${draft.trackId}-${draft.levelId}-c${draft.competencies.length}`,
          name: pick(row, mapping.columns, "胜任力名称"),
          kind: kindInfo.kind,
          weight: weight ?? 0,
          baseWeight: weight ?? 0,
          target: targetScore,
          s1: pick(row, mapping.columns, "一分行为"),
          s3: pick(row, mapping.columns, "三分行为"),
          s5: pick(row, mapping.columns, "五分行为"),
          question: pick(row, mapping.columns, "面试追问"),
          probes: pick(row, mapping.columns, "追问要点"),
          affinity: {},
        });
      }
    });
  });

  const positions = [...drafts.values()].filter((item) => item.title.trim());
  if (!positions.length) return { positions: [], warnings, error: "没有读到可导入的岗位。请核对列映射和职级编码。" };
  for (const position of positions) {
    const dutyTotal = position.duties.reduce((sum, item) => sum + item.weight, 0);
    const compTotal = position.competencies.reduce((sum, item) => sum + item.weight, 0);
    if (position.duties.length && Math.round(dutyTotal * 100) / 100 !== 100) {
      warnings.push(`「${position.title}」职责占比合计为 ${dutyTotal}%，已按原值保留，没有自动改写。`);
    }
    if (position.competencies.length && Math.round(compTotal * 100) / 100 !== 100) {
      warnings.push(`「${position.title}」胜任力权重合计为 ${compTotal}%，已按原值保留，没有自动改写。`);
    }
  }
  return { positions, warnings };
}

export function positionsToSheets(positions: Position[]): { name: string; rows: (string | number)[][] }[] {
  const positionRows: (string | number)[][] = [Array.from(POSITION_FIELDS)];
  const dutyRows: (string | number)[][] = [Array.from(DUTY_FIELDS)];
  const compRows: (string | number)[][] = [Array.from(COMP_FIELDS)];
  for (const position of positions) {
    positionRows.push([
      position.trackName,
      position.levelCode,
      position.title,
      position.reportTo,
      position.span,
      position.decision,
      position.value,
      position.workScope,
      position.outputHeadline,
      position.hard.education,
      position.hard.years,
      position.hard.skill,
      position.hard.industry,
      position.plus.education,
      position.plus.years,
      position.plus.skill,
      position.plus.industry,
    ]);
    for (const duty of position.duties) {
      dutyRows.push([position.trackName, position.levelCode, duty.name, duty.weight, duty.deliverable]);
    }
    for (const item of position.competencies) {
      compRows.push([
        position.trackName,
        position.levelCode,
        item.name,
        item.kind,
        item.weight,
        item.target,
        item.s1,
        item.s3,
        item.s5,
        item.question,
        item.probes,
      ]);
    }
  }
  const note = [
    ["填写说明"],
    ["请保留表头名称。岗位主表、职责明细、胜任力明细分三张表填写。"],
    ["职级编码请使用当前四档编码。占比和权重填数字，可以带小数，不要写成区间。"],
    ["同一岗位的职责占比合计应为 100，胜任力权重合计应为 100。类别只填专业硬技能或通用素质。"],
    ["目标分填 1 到 5。系统导入时保留原文和原权重，不会因为句子长而截断。"],
  ];
  return [
    { name: "岗位主表", rows: positionRows },
    { name: "职责明细", rows: dutyRows },
    { name: "胜任力明细", rows: compRows },
    { name: "填写说明", rows: note },
  ];
}

export function sheetsToWorkbook(sheets: { name: string; rows: (string | number)[][] }[]): XLSX.WorkBook {
  const book = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(sheet.rows);
    XLSX.utils.book_append_sheet(book, ws, sheet.name.slice(0, 31));
  }
  return book;
}

export function positionsToTracks(positions: Position[]): TrackSeed[] {
  const order: string[] = [];
  for (const position of positions) if (!order.includes(position.trackId)) order.push(position.trackId);
  return order.map((trackId) => {
    const related = positions.filter((item) => item.trackId === trackId);
    return {
      id: trackId,
      name: related[0]?.trackName ?? trackId,
      levels: LEVEL_IDS.map((levelId) => related.find((item) => item.levelId === levelId))
        .filter((item): item is Position => Boolean(item))
        .map((position) => ({
          levelId: position.levelId,
          title: position.title,
          reportTo: position.reportTo,
          span: position.span,
          decision: position.decision,
          value: position.value,
          workScope: position.workScope,
          outputHeadline: position.outputHeadline,
          duties: position.duties.map((duty) => ({
            name: duty.name,
            weight: duty.baseWeight,
            deliverable: duty.deliverable,
            affinity: duty.affinity,
          })),
          hard: { ...position.hard },
          plus: { ...position.plus },
          competencies: position.competencies.map((item) => ({
            name: item.name,
            kind: item.kind,
            weight: item.baseWeight,
            target: item.target,
            s1: item.s1,
            s3: item.s3,
            s5: item.s5,
            question: item.question,
            probes: item.probes,
            affinity: item.affinity,
          })),
        })),
    };
  });
}

export function downloadWorkbook(book: XLSX.WorkBook, filename: string): void {
  XLSX.writeFile(book, filename);
}
