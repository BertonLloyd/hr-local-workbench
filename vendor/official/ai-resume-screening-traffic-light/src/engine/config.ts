import { DEMO_JOBS, DEFAULT_JOB_ID } from "../data/jobs";
import { normalizeWeights } from "./weights";
import type { AppConfig, Education, JobProfile, ScoringRules } from "./types";

export const DEFAULT_VALUE_QUESTIONS = [
  "请讲一次您发现方案对一部分同事不公平时，您怎样处理。请按当时情境、您的职责、采取的行动和结果说明。",
  "如果业务负责人坚持为个别人突破公司已公布的规则，您会怎么做？",
];

export const DEFAULT_BUSINESS_QUESTIONS = [
  "请选一段最贴近目标岗位的经历，说明目标、关键动作、可核对的结果，以及如果重做会改哪里。",
  "请说明您如何用数据和例子，说服一位一开始不同意的业务负责人。",
];

export function createDefaultRules(): ScoringRules {
  return {
    weights: { skill: 28, industry: 20, stability: 18, salary: 18, potential: 16 },
    greenMin: 85,
    yellowMin: 65,
    hopYears: 3,
    hopMax: 3,
    gapMonths: 6,
    ignoreIntern: true,
    valueQuestions: [...DEFAULT_VALUE_QUESTIONS],
    businessQuestions: [...DEFAULT_BUSINESS_QUESTIONS],
  };
}

export function createDefaultConfig(): AppConfig {
  return {
    jobs: structuredClone(DEMO_JOBS),
    activeJobId: DEFAULT_JOB_ID,
    rules: createDefaultRules(),
  };
}

export function cloneConfig(config: AppConfig): AppConfig {
  return structuredClone(config);
}

export function discardDraft(applied: AppConfig): AppConfig {
  return cloneConfig(applied);
}

export function configsEqual(a: AppConfig, b: AppConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const EDUCATIONS: Education[] = ["高中", "中专", "大专", "本科", "硕士", "博士"];

function asEducation(value: unknown, fallback: Education): Education {
  return EDUCATIONS.includes(value as Education) ? (value as Education) : fallback;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function asJob(value: unknown, index: number): JobProfile | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const name = String(row.name ?? "").trim();
  if (!name) return null;
  const salaryMin = Number(row.salaryMin);
  const salaryMax = Number(row.salaryMax);
  return {
    id: String(row.id ?? `job-${index + 1}`),
    name,
    educationMin: asEducation(row.educationMin, "本科"),
    minYears: Number.isFinite(Number(row.minYears)) ? Number(row.minYears) : 3,
    salaryMin: Number.isFinite(salaryMin) ? salaryMin : 0,
    salaryMax: Number.isFinite(salaryMax) ? salaryMax : 0,
    mustKeywords: asStringList(row.mustKeywords),
    bonusKeywords: asStringList(row.bonusKeywords),
    vetoKeywords: asStringList(row.vetoKeywords),
    relatedHints: asStringList(row.relatedHints),
  };
}

export function sanitizeConfig(input: unknown): { config: AppConfig | null; error: string | null } {
  if (!input || typeof input !== "object") return { config: null, error: "这个文件不是本公司规则。" };
  const raw = input as Record<string, unknown>;
  const body = (raw["配置"] && typeof raw["配置"] === "object" ? raw["配置"] : raw) as Record<string, unknown>;
  const jobsRaw = body.jobs ?? body["岗位"];
  if (!Array.isArray(jobsRaw) || jobsRaw.length === 0) return { config: null, error: "规则文件里没有岗位。" };
  const jobs = jobsRaw.map((item, index) => asJob(item, index)).filter((item): item is JobProfile => item != null);
  if (jobs.length === 0) return { config: null, error: "岗位内容不完整，没有导入。" };
  const rulesRaw = (body.rules ?? body["规则"] ?? {}) as Record<string, unknown>;
  const base = createDefaultRules();
  const weightsRaw = (rulesRaw.weights ?? rulesRaw["权重"] ?? base.weights) as ScoringRules["weights"];
  const greenMin = Number(rulesRaw.greenMin ?? rulesRaw["绿灯线"] ?? base.greenMin);
  const yellowMin = Number(rulesRaw.yellowMin ?? rulesRaw["黄灯线"] ?? base.yellowMin);
  if (!Number.isInteger(greenMin) || !Number.isInteger(yellowMin) || greenMin <= yellowMin || greenMin > 100 || yellowMin < 0) {
    return { config: null, error: "分数线需要是 0 到 100 的整数，且绿灯线高于黄灯线。" };
  }
  const active = String(body.activeJobId ?? body["当前岗位"] ?? jobs[0]?.id ?? "");
  const config: AppConfig = {
    jobs,
    activeJobId: jobs.some((job) => job.id === active) ? active : (jobs[0]?.id ?? ""),
    rules: {
      weights: normalizeWeights({
        skill: Number(weightsRaw.skill ?? 0),
        industry: Number(weightsRaw.industry ?? 0),
        stability: Number(weightsRaw.stability ?? 0),
        salary: Number(weightsRaw.salary ?? 0),
        potential: Number(weightsRaw.potential ?? 0),
      }),
      greenMin,
      yellowMin,
      hopYears: finiteOr(rulesRaw.hopYears ?? rulesRaw["跳槽年限"], base.hopYears),
      hopMax: finiteOr(rulesRaw.hopMax ?? rulesRaw["跳槽次数"], base.hopMax),
      gapMonths: finiteOr(rulesRaw.gapMonths ?? rulesRaw["空窗月数"], base.gapMonths),
      ignoreIntern: Boolean(rulesRaw.ignoreIntern ?? rulesRaw["忽略实习"] ?? base.ignoreIntern),
      valueQuestions: asStringList(rulesRaw.valueQuestions ?? rulesRaw["价值观题"]).length
        ? asStringList(rulesRaw.valueQuestions ?? rulesRaw["价值观题"])
        : [...base.valueQuestions],
      businessQuestions: asStringList(rulesRaw.businessQuestions ?? rulesRaw["业务题"]).length
        ? asStringList(rulesRaw.businessQuestions ?? rulesRaw["业务题"])
        : [...base.businessQuestions],
    },
  };
  return { config, error: null };
}

function finiteOr(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function exportPayload(config: AppConfig): Record<string, unknown> {
  return {
    文件类型: "本公司招聘筛选规则",
    版本: 1,
    说明: "仅含岗位与筛选规则，不含候选人简历。",
    配置: config,
  };
}
