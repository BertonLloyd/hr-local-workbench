import { sha256Hex } from "../lib/sha256";
import { ensureMasterShape } from "./defaults";
import { LAYER_KEYS, PHASE3_LAYER_KEYS, PRODUCT_NAME, SCHEMA_VERSION, WorkspaceRejected, type LayerKey, type MasterData, type MigrationPack } from "./types";

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) sorted[key] = sortValue(source[key]);
    return sorted;
  }
  return value;
}

export function checksumOf(schemaVersion: string, layers: MasterData): string {
  return sha256Hex(canonicalStringify({ schema_version: schemaVersion, layers }));
}

export function buildMigrationPack(layers: MasterData, exportedAt: string): MigrationPack {
  return {
    schema_version: SCHEMA_VERSION,
    product: PRODUCT_NAME,
    exported_at: exportedAt,
    checksum: checksumOf(SCHEMA_VERSION, layers),
    layers: structuredClone(layers),
  };
}

export interface LayerDiff {
  layer: LayerKey;
  label: string;
  added: number;
  changed: number;
  removed: number;
  unchanged: number;
  samples: Array<{ key: string; kind: "新增" | "变更" | "移除"; before: string; after: string }>;
}

export interface ConflictPreview {
  schema_version: string;
  checksum: string;
  exported_at: string;
  diffs: LayerDiff[];
  requires_confirmation: true;
}

const LAYER_LABELS: Record<LayerKey, string> = {
  rules_global: "全局规则",
  legal_entities: "用工主体",
  employees: "员工",
  departments: "部门",
  positions: "岗位",
  salary_history: "薪资履历",
  monthly_attendance: "月度考勤",
  monthly_payroll: "月度工资",
  monthly_business: "月度业务",
  pending_payouts: "待发项",
  candidates: "候选人",
  domain_events: "领域事件",
  leave_accounts: "假勤台账",
  comp_time: "调休池",
  protection_records: "保护期",
  salary_bands: "岗位宽带",
  merit_lines: "调薪方案",
  merit_budgets: "调薪预算",
  recruiting_demands: "招聘需求",
  assessments: "测评结果",
  talent_syncs: "人才盘点",
  generated_documents: "文书套打",
  training_records: "培训服务期",
};

function rowKey(layer: LayerKey, row: unknown, index: number): string {
  if (!row || typeof row !== "object") return String(index);
  const record = row as Record<string, unknown>;
  if (layer === "rules_global") return "rules_global";
  if (layer === "legal_entities" && typeof record.legal_entity_id === "string") return record.legal_entity_id;
  if (typeof record.emp_id === "string" && typeof record.period === "string") return `${record.period}/${record.emp_id}`;
  if (typeof record.history_id === "string") return record.history_id;
  if (typeof record.emp_id === "string" && layer === "employees") return record.emp_id;
  if (typeof record.dept_id === "string" && layer === "departments") return record.dept_id;
  if (typeof record.entry_id === "string") return record.entry_id;
  if (typeof record.record_id === "string") return record.record_id;
  if (typeof record.band_id === "string") return record.band_id;
  if (typeof record.line_id === "string") return record.line_id;
  if (typeof record.demand_id === "string") return record.demand_id;
  if (typeof record.result_id === "string") return record.result_id;
  if (typeof record.sync_id === "string") return record.sync_id;
  if (typeof record.document_id === "string") return record.document_id;
  if (typeof record.training_id === "string") return record.training_id;
  if (typeof record.position_id === "string") return record.position_id;
  if (typeof record.candidate_id === "string") return record.candidate_id;
  if (typeof record.event_id === "string") return record.event_id;
  if (typeof record.payout_id === "string") return record.payout_id;
  if (typeof record.emp_id === "string" && typeof record.year === "number") return `${record.emp_id}/${record.year}`;
  return `${layer}-${index}`;
}

const WORD: Record<string, string> = {
  pending_onboard: "待入职",
  probation: "试用期",
  active: "在职",
  resigned: "离职",
  draft: "草稿",
  locked: "已锁定",
  confirmed: "已确认",
  rejected: "已拒绝",
};

function zh(value: unknown): string {
  const text = String(value ?? "");
  return WORD[text] ?? text;
}

function moneyBrief(value: unknown): string {
  if (value == null || value === "") return "未填";
  return String(value);
}

function brief(row: unknown): string {
  if (!row || typeof row !== "object") return "";
  const record = row as Record<string, unknown>;
  if (typeof record.pay_days === "number") return `计薪天数 ${record.pay_days}`;
  if (typeof record.name === "string" && typeof record.emp_id === "string") {
    return `${record.emp_id} ${record.name} ${zh(record.status)} 月薪 ${moneyBrief(record.monthly_salary)}`;
  }
  if (typeof record.period === "string" && typeof record.gross_pay === "number") {
    return `${record.period} ${record.emp_id} ${zh(record.status)} 应发 ${record.gross_pay}`;
  }
  if (typeof record.history_id === "string") return `${record.emp_id} ${record.effective_date} 月薪 ${moneyBrief(record.monthly_salary)}`;
  if (typeof record.name === "string") return String(record.name);
  if (typeof record.event_type === "string") return `${zh(record.status)}的结论`;
  return "一条主数据";
}

function asMap(layer: LayerKey, value: unknown): Map<string, unknown> {
  const map = new Map<string, unknown>();
  if (layer === "rules_global") {
    map.set("rules_global", value);
    return map;
  }
  if (!Array.isArray(value)) return map;
  value.forEach((row, index) => map.set(rowKey(layer, row, index), row));
  return map;
}

export function diffMasters(current: MasterData, incoming: MasterData): LayerDiff[] {
  return LAYER_KEYS.map((layer) => {
    const before = asMap(layer, current[layer]);
    const after = asMap(layer, incoming[layer]);
    let added = 0;
    let changed = 0;
    let removed = 0;
    let unchanged = 0;
    const samples: LayerDiff["samples"] = [];
    for (const [key, row] of after) {
      if (!before.has(key)) {
        added += 1;
        if (samples.length < 6) samples.push({ key, kind: "新增", before: "—", after: brief(row) });
      } else if (canonicalStringify(before.get(key)) !== canonicalStringify(row)) {
        changed += 1;
        if (samples.length < 6) samples.push({ key, kind: "变更", before: brief(before.get(key)), after: brief(row) });
      } else unchanged += 1;
    }
    for (const [key, row] of before) {
      if (!after.has(key)) {
        removed += 1;
        if (samples.length < 8) samples.push({ key, kind: "移除", before: brief(row), after: "—" });
      }
    }
    return { layer, label: LAYER_LABELS[layer], added, changed, removed, unchanged, samples };
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function readMigrationPack(input: unknown): MigrationPack {
  if (!isRecord(input)) throw new WorkspaceRejected("迁移包不是有效的数据包，已拒绝导入。");
  if (input.schema_version !== SCHEMA_VERSION) {
    throw new WorkspaceRejected(`无法识别数据包版本「${String(input.schema_version ?? "空")}」，当前只接受 ${SCHEMA_VERSION}，已拒绝导入。`);
  }
  if (input.product !== PRODUCT_NAME) {
    throw new WorkspaceRejected("这不是人事本地工作台的迁移包，已拒绝导入。");
  }
  if (typeof input.checksum !== "string" || !input.checksum) {
    throw new WorkspaceRejected("迁移包缺少校验和，已拒绝导入。");
  }
  if (!isRecord(input.layers)) throw new WorkspaceRejected("迁移包缺少四层主数据，已拒绝导入。");
  for (const key of LAYER_KEYS) {
    if (PHASE3_LAYER_KEYS.includes(key as (typeof PHASE3_LAYER_KEYS)[number])) continue;
    if (!(key in input.layers)) throw new WorkspaceRejected(`迁移包缺少「${LAYER_LABELS[key]}」，已拒绝导入。`);
  }
  const rawLayers = input.layers as unknown as MasterData;
  const actual = checksumOf(SCHEMA_VERSION, rawLayers);
  if (actual !== input.checksum) {
    throw new WorkspaceRejected("校验和不一致，文件可能被改过，已拒绝导入。请使用工作台导出的原始迁移包。");
  }
  return {
    schema_version: SCHEMA_VERSION,
    product: PRODUCT_NAME,
    exported_at: typeof input.exported_at === "string" ? input.exported_at : "",
    checksum: actual,
    layers: ensureMasterShape(structuredClone(rawLayers)),
  };
}

export function previewMigration(current: MasterData, input: unknown): ConflictPreview {
  const pack = readMigrationPack(input);
  return {
    schema_version: pack.schema_version,
    checksum: pack.checksum,
    exported_at: pack.exported_at,
    diffs: diffMasters(current, pack.layers),
    requires_confirmation: true,
  };
}
