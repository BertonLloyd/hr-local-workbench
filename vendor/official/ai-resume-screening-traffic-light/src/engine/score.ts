import { AS_OF, addMonths, clamp, monthsBetween } from "./dates";
import { buildAdvantage, buildDiagnoses, buildQuestions } from "./questions";
import { includesText } from "./text";
import type {
  DimensionScores,
  Education,
  GapFact,
  JobProfile,
  Light,
  PenaltyItem,
  Resume,
  RiskTag,
  ScoreFacts,
  ScoreResult,
  ScoringRules,
  Stint,
  TransitionFact,
} from "./types";
import { normalizeWeights } from "./weights";

const EDU_RANK: Record<Education, number> = {
  高中: 1,
  中专: 2,
  大专: 3,
  本科: 4,
  硕士: 5,
  博士: 6,
};

const POTENTIAL_BASE: Record<Education, number> = {
  高中: 45,
  中专: 52,
  大专: 66,
  本科: 80,
  硕士: 90,
  博士: 96,
};

function byStart(stints: Stint[]): Stint[] {
  return [...stints].sort((a, b) => monthsBetween(b.start, a.start));
}

function resumeBlob(resume: Resume): string {
  return [
    resume.summary,
    resume.major,
    resume.school,
    resume.skills.join("、"),
    ...resume.stints.flatMap((stint) => [stint.company, stint.title, stint.industry, stint.highlights]),
  ].join("\n");
}

function rankedTitle(title: string): boolean {
  return title.includes("经理") || title.includes("主管");
}

function analyze(resume: Resume, job: JobProfile, rules: ScoringRules): ScoreFacts {
  const blob = resumeBlob(resume);
  const must = job.mustKeywords.map((item) => item.trim()).filter(Boolean);
  const hitKeywords = must.filter((item) => includesText(blob, item));
  const missedKeywords = must.filter((item) => !includesText(blob, item));
  const bonusHits = job.bonusKeywords.map((item) => item.trim()).filter((item) => item && includesText(blob, item));
  const vetoHits = job.vetoKeywords.map((item) => item.trim()).filter((item) => item && includesText(blob, item));

  const experience = byStart(resume.stints.filter((stint) => !stint.unparsed));
  const keys = [...job.relatedHints, ...job.mustKeywords].map((item) => item.trim()).filter(Boolean);
  let relevantMonths = 0;
  experience.forEach((stint) => {
    const text = `${stint.title}\n${stint.industry}\n${stint.highlights}`;
    const matched = keys.length === 0 || keys.some((item) => includesText(text, item));
    if (!matched) return;
    const span = monthsBetween(stint.start, stint.end ?? AS_OF);
    if (span > 0) relevantMonths += span;
  });

  const stability = byStart(
    resume.stints.filter((stint) => {
      if (stint.unparsed) return false;
      if (rules.ignoreIntern && (stint.intern || stint.campus)) return false;
      return true;
    }),
  );
  const windowStart = addMonths(AS_OF, -rules.hopYears * 12);
  const transitions: TransitionFact[] = [];
  for (let index = 1; index < stability.length; index += 1) {
    const prev = stability[index - 1];
    const next = stability[index];
    if (!prev || !next) continue;
    if (prev.company.trim() === next.company.trim()) continue;
    if (monthsBetween(windowStart, next.start) < 0 || monthsBetween(next.start, AS_OF) < 0) continue;
    transitions.push({
      date: next.start,
      fromCompany: prev.company,
      toCompany: next.company,
      toTitle: next.title,
    });
  }
  const gaps: GapFact[] = [];
  for (let index = 1; index < stability.length; index += 1) {
    const prev = stability[index - 1];
    const next = stability[index];
    if (!prev || !next) continue;
    const fromEnd = prev.end ?? AS_OF;
    const months = monthsBetween(fromEnd, next.start);
    if (months > 0) {
      gaps.push({
        months,
        fromCompany: prev.company,
        toCompany: next.company,
        fromEnd,
        toStart: next.start,
      });
    }
  }
  const last = stability[stability.length - 1];
  if (last?.end) {
    const months = monthsBetween(last.end, AS_OF);
    if (months > 0) {
      gaps.push({
        months,
        fromCompany: last.company,
        toCompany: "尚未入职",
        fromEnd: last.end,
        toStart: AS_OF,
      });
    }
  }
  const relevantYears = relevantMonths / 12;
  const eduGap = Math.max(0, EDU_RANK[job.educationMin] - EDU_RANK[resume.education]);
  const yearsShort = relevantYears > 0 && job.minYears > 0 && relevantYears < job.minYears ? job.minYears - relevantYears : 0;
  let salaryOverPct: number | null = null;
  if (typeof resume.expectedSalary === "number" && job.salaryMax > 0 && resume.expectedSalary > job.salaryMax) {
    salaryOverPct = ((resume.expectedSalary - job.salaryMax) / job.salaryMax) * 100;
  }
  return {
    relevantYears,
    hops: transitions.length,
    maxGap: gaps.reduce((max, item) => Math.max(max, item.months), 0),
    hitKeywords,
    missedKeywords,
    bonusHits,
    vetoHits,
    salaryOverPct,
    eduGap,
    yearsShort,
    countedStints: stability.length,
    transitions,
    gaps,
  };
}

function dimensions(resume: Resume, job: JobProfile, rules: ScoringRules, facts: ScoreFacts): DimensionScores {
  const mustCount = job.mustKeywords.map((item) => item.trim()).filter(Boolean).length;
  let skill =
    mustCount === 0
      ? 70
      : Math.round((facts.hitKeywords.length / mustCount) * 90 + Math.min(6, facts.bonusHits.length * 3));
  if (facts.eduGap > 0) skill = Math.round(skill * (1 - 0.05 * facts.eduGap));
  skill = clamp(skill, 0, 100);

  let industry: number;
  if (facts.relevantYears <= 0) industry = 16;
  else if (job.minYears > 0 && facts.relevantYears < job.minYears) {
    industry = Math.round((facts.relevantYears / job.minYears) * 74);
  } else {
    industry = Math.min(97, Math.round(84 + (facts.relevantYears - Math.max(0, job.minYears)) * 1.4));
  }

  let stability = 96 - facts.hops * 8 - Math.min(18, facts.maxGap);
  if (facts.hops > rules.hopMax) stability = Math.min(stability, 22);
  if (facts.maxGap > rules.gapMonths) stability = Math.min(stability, 58);
  stability = clamp(Math.round(stability), 0, 100);

  let salary = 70;
  if (typeof resume.expectedSalary === "number" && Number.isFinite(resume.expectedSalary) && job.salaryMax > 0) {
    if (resume.expectedSalary <= job.salaryMax) salary = 96;
    else {
      const over = (resume.expectedSalary - job.salaryMax) / job.salaryMax;
      salary = clamp(Math.round(96 - over * 170), 0, 100);
    }
  }

  const titles = byStart(resume.stints.filter((stint) => !stint.unparsed)).map((stint) => stint.title);
  let potential = POTENTIAL_BASE[resume.education];
  const first = titles[0] ?? "";
  const last = titles[titles.length - 1] ?? "";
  if (titles.length > 0 && rankedTitle(last) && !rankedTitle(first)) potential += 7;
  if (facts.hops <= 1) potential += 4;
  if (job.minYears > 0 && facts.relevantYears >= job.minYears) potential += 4;
  potential = clamp(potential, 0, 100);

  return { skill, industry, stability, salary, potential };
}

function penalties(resume: Resume, job: JobProfile, rules: ScoringRules, facts: ScoreFacts): PenaltyItem[] {
  const items: PenaltyItem[] = [];
  if (facts.hops > rules.hopMax) {
    const extra = facts.hops - rules.hopMax;
    items.push({
      label: `近${rules.hopYears}年跳槽 ${facts.hops} 次，超过 ${rules.hopMax} 次`,
      points: 30 + (extra - 1) * 4,
    });
  }
  if (facts.maxGap > rules.gapMonths) {
    items.push({
      label: `单段空窗 ${facts.maxGap} 个月，超过 ${rules.gapMonths} 个月`,
      points: 11 + (facts.maxGap - rules.gapMonths) * 1.2,
    });
  }
  if (facts.eduGap > 0) {
    items.push({
      label: `学历低于${job.educationMin} ${facts.eduGap} 级`,
      points: 12 + (facts.eduGap - 1) * 6,
    });
  }
  if (facts.yearsShort > 0) {
    items.push({
      label: `相关年限少于 ${job.minYears} 年`,
      points: facts.yearsShort * 3.5,
    });
  }
  if (facts.salaryOverPct != null && facts.salaryOverPct > 0 && resume.expectedSalary != null) {
    items.push({
      label: `期望月薪超过预算 ${Math.round(facts.salaryOverPct)}%`,
      points: Math.min(16, facts.salaryOverPct * 0.72),
    });
  }
  return items;
}

function riskTags(job: JobProfile, rules: ScoringRules, facts: ScoreFacts): RiskTag[] {
  const tags: RiskTag[] = [];
  if (facts.vetoHits.length > 0) tags.push({ text: `一票否决：${facts.vetoHits.join("、")}` });
  if (facts.hops > rules.hopMax) tags.push({ text: `${rules.hopYears}年${facts.hops}跳` });
  if (facts.maxGap > rules.gapMonths) tags.push({ text: `空窗${facts.maxGap}个月` });
  if (facts.salaryOverPct != null && facts.salaryOverPct > 0) {
    tags.push({ text: `期望薪资超标${Math.round(facts.salaryOverPct)}%` });
  }
  if (facts.eduGap > 0) tags.push({ text: "学历低于门槛" });
  if (facts.relevantYears <= 0) tags.push({ text: "明显跨行" });
  else if (facts.yearsShort > 0) tags.push({ text: "相关年限不足" });
  if (job.mustKeywords.length > 0 && facts.hitKeywords.length / job.mustKeywords.length < 0.4) {
    tags.push({ text: "核心技能缺失" });
  }
  return tags;
}

function lightOf(score: number, rules: ScoringRules, veto: boolean): Light {
  if (veto) return "red";
  if (score >= rules.greenMin) return "green";
  if (score >= rules.yellowMin) return "yellow";
  return "red";
}

export function scoreResume(resume: Resume, job: JobProfile, rules: ScoringRules): ScoreResult {
  const facts = analyze(resume, job, rules);
  const dims = dimensions(resume, job, rules, facts);
  const weights = normalizeWeights(rules.weights);
  const weighted =
    (dims.skill * weights.skill +
      dims.industry * weights.industry +
      dims.stability * weights.stability +
      dims.salary * weights.salary +
      dims.potential * weights.potential) /
    100;
  const penaltyItems = penalties(resume, job, rules, facts);
  const penaltySum = penaltyItems.reduce((sum, item) => sum + item.points, 0);
  let score = clamp(Math.round(weighted - penaltySum), 0, 100);
  if (facts.vetoHits.length > 0) score = clamp(Math.min(score, rules.yellowMin - 1), 0, 100);
  return {
    resumeId: resume.id,
    name: resume.name,
    score,
    light: lightOf(score, rules, facts.vetoHits.length > 0),
    dimensions: dims,
    facts,
    stabilityRisk: facts.hops > rules.hopMax || facts.maxGap > rules.gapMonths,
    riskTags: riskTags(job, rules, facts),
    advantage: buildAdvantage(resume, facts, job),
    diagnoses: buildDiagnoses(resume, facts, job, rules),
    questions: buildQuestions(resume, facts, job, rules),
    penalties: penaltyItems,
    weighted,
  };
}

export function scoreAll(resumes: Resume[], job: JobProfile, rules: ScoringRules): ScoreResult[] {
  return resumes.map((resume) => scoreResume(resume, job, rules));
}

export function countByLight(results: ScoreResult[]): { green: number; yellow: number; red: number } {
  return {
    green: results.filter((item) => item.light === "green").length,
    yellow: results.filter((item) => item.light === "yellow").length,
    red: results.filter((item) => item.light === "red").length,
  };
}

export function countStabilityRisks(results: ScoreResult[]): number {
  return results.filter((item) => item.stabilityRisk).length;
}

export function stabilityCallout(count: number): string {
  return `检出 ${count} 人高频跳槽/空窗风险`;
}
