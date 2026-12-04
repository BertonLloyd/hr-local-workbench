export type ComplianceCategory = "性别" | "年龄" | "婚育" | "地域";

export type ComplianceHit = {
  category: ComplianceCategory;
  evidence: string;
  suggestion: string;
};

const SUGGESTION: Record<ComplianceCategory, string> = {
  性别: "平替：删去性别限制，改成可观察的岗位任务。例如「能独立完成客户现场拜访」。",
  年龄: "平替：删去年龄，改成经验年限或能力。例如「3 年以上同类岗位经验」。",
  婚育: "平替：删去婚育状况。是否录用只看能否按岗位标准交付。",
  地域: "平替：如需到岗，写工作城市和到岗频率，不写户籍或籍贯。例如「工作城市为上海，每周到岗 4 天」。",
};

const NEGATIONS = [
  "不限性别",
  "不限年龄",
  "不限婚育",
  "不限地域",
  "不限户籍",
  "不论性别",
  "不论年龄",
  "不论婚育",
  "不论地域",
  "不论户籍",
  "不因性别",
  "不因年龄",
  "不因婚育",
  "不因地域",
  "不因户籍",
  "与性别无关",
  "与年龄无关",
  "与婚育无关",
  "与地域无关",
  "性别不限",
  "年龄不限",
  "婚育不限",
  "地域不限",
  "户籍不限",
  "不看性别",
  "不看年龄",
  "不看婚育",
  "不看户籍",
];

const RULES: { category: ComplianceCategory; pattern: RegExp }[] = [
  {
    category: "性别",
    pattern: /限男性|限女性|仅限男|仅限女|只招男|只招女|男性优先|女性优先|男生优先|女生优先|须为男性|须为女性|性别要求|性别[:：]\s*[男女]|男性|女性/,
  },
  {
    category: "年龄",
    pattern: /年龄\s*(不超过|不小于|不低于|以上|以下|要求|限制|在|[:：])|\d+\s*(周岁|岁)\s*(以下|以内|以上|及以下|及以上)?|周岁|[1-9]\d后/,
  },
  {
    category: "婚育",
    pattern: /已婚已育|已婚未育|未婚未育|已婚|未婚|已育|未育|婚否|婚育状况|婚育情况|备孕|在孕|怀孕|孕期|婚育/,
  },
  {
    category: "地域",
    pattern: /本地户籍|当地户籍|户籍要求|本地人|限本地|本地户口|外地勿|须为本地|籍贯|户籍在|地域限制|只招本地|本地优先|本地户口优先/,
  },
];

function maskSafePhrases(input: string): string {
  let text = input.replace(/生育保险/g, "　");
  for (const phrase of NEGATIONS) text = text.split(phrase).join("　");
  return text;
}

export function scanText(input: string): ComplianceHit[] {
  if (!input.trim()) return [];
  const masked = maskSafePhrases(input);
  const hits: ComplianceHit[] = [];
  for (const rule of RULES) {
    const matched = masked.match(rule.pattern);
    if (!matched) continue;
    hits.push({
      category: rule.category,
      evidence: matched[0],
      suggestion: SUGGESTION[rule.category],
    });
  }
  return hits;
}

export function complianceBadge(hits: ComplianceHit[]): { ok: boolean; text: string } {
  if (hits.length === 0) {
    return { ok: true, text: "底线自检：未发现性别、年龄、婚育或地域限制" };
  }
  const categories = [...new Set(hits.map((hit) => hit.category))].join("、");
  return { ok: false, text: `底线自检：发现${categories}相关表述，已给出平替` };
}
