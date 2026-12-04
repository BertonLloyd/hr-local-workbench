import { describe, expect, it } from "vitest";
import { DEMO_JOBS } from "../data/jobs";
import { DEMO_RESUMES } from "../data/resumes";
import { createDefaultConfig, createDefaultRules, discardDraft } from "./config";
import { scoreAll, scoreResume, stabilityCallout } from "./score";
import { adjustWeight, normalizeWeights, sumWeights } from "./weights";
import type { Resume, Stint } from "./types";

const comp = DEMO_JOBS[0]!;
const sales = DEMO_JOBS[1]!;
const rules = createDefaultRules();

function named(results: ReturnType<typeof scoreAll>, name: string) {
  const found = results.find((item) => item.name === name);
  if (!found) throw new Error(`缺少 ${name}`);
  return found;
}

function explain(results: ReturnType<typeof scoreAll>): string {
  return results
    .map(
      (item) =>
        `${item.name} ${item.score} ${item.light} risk=${item.stabilityRisk} hops=${item.facts.hops} gap=${item.facts.maxGap} years=${item.facts.relevantYears.toFixed(2)}`,
    )
    .join("\n");
}

describe("默认岗位分布", () => {
  const results = scoreAll(DEMO_RESUMES, comp, rules);

  it("15 份简历且姓名可区分", () => {
    expect(results).toHaveLength(15);
    expect(new Set(DEMO_RESUMES.map((item) => item.name[0])).size).toBe(15);
    expect(DEMO_RESUMES.every((item) => item.name.endsWith("*"))).toBe(true);
  });

  it("绿灯 4、黄灯 5、红灯 6，且分数落在指定区间", () => {
    const green = results.filter((item) => item.light === "green");
    const yellow = results.filter((item) => item.light === "yellow");
    const red = results.filter((item) => item.light === "red");
    expect(green, explain(results)).toHaveLength(4);
    expect(yellow, explain(results)).toHaveLength(5);
    expect(red, explain(results)).toHaveLength(6);
    green.forEach((item) => {
      expect(item.score, item.name).toBeGreaterThanOrEqual(85);
      expect(item.score, item.name).toBeLessThanOrEqual(96);
    });
    yellow.forEach((item) => {
      expect(item.score, item.name).toBeGreaterThanOrEqual(68);
      expect(item.score, item.name).toBeLessThanOrEqual(82);
    });
    red.forEach((item) => {
      expect(item.score, item.name).toBeLessThan(65);
    });
  });

  it("检出 3 人高频跳槽/空窗风险由规则算出", () => {
    const risks = results.filter((item) => item.stabilityRisk);
    expect(risks.map((item) => item.name).sort()).toEqual(["何珊*", "孙宁*", "马驰*"]);
    expect(stabilityCallout(risks.length)).toBe("检出 3 人高频跳槽/空窗风险");
    risks.forEach((item) => {
      const hit = item.facts.hops > rules.hopMax || item.facts.maxGap > rules.gapMonths;
      expect(hit, item.name).toBe(true);
    });
    expect(named(results, "何珊*").riskTags.some((tag) => tag.text === "3年4跳")).toBe(true);
    expect(named(results, "马驰*").riskTags.some((tag) => tag.text === "3年4跳")).toBe(true);
    expect(named(results, "孙宁*").riskTags.some((tag) => tag.text === "空窗7个月")).toBe(true);
    expect(named(results, "何珊*").facts.hops).toBe(4);
    expect(named(results, "孙宁*").facts.maxGap).toBe(7);
  });

  it("默认分数线是 ≥85 / 65–84 / <65", () => {
    expect(rules.greenMin).toBe(85);
    expect(rules.yellowMin).toBe(65);
    expect(comp?.name).toBe("高级薪酬绩效专员");
    expect(sales?.name).toBe("华东区大客户销售主管");
  });

  it("评分不会改写简历原文", () => {
    const before = JSON.stringify(DEMO_RESUMES);
    scoreAll(DEMO_RESUMES, comp, rules);
    expect(JSON.stringify(DEMO_RESUMES)).toBe(before);
  });
});

describe("规则一改，分组就变", () => {
  const base = scoreAll(DEMO_RESUMES, comp, rules);

  it("放宽薪资预算后，超预算的黄灯回到绿灯", () => {
    const job = { ...comp, salaryMax: 30000 };
    const next = scoreAll(DEMO_RESUMES, job, rules);
    expect(named(base, "郑曼*").light).toBe("yellow");
    expect(named(base, "赵启*").light).toBe("yellow");
    expect(named(next, "郑曼*").light).toBe("green");
    expect(named(next, "赵启*").light).toBe("green");
    expect(named(next, "郑曼*").facts.salaryOverPct).toBeNull();
  });

  it("放宽跳槽红线后，高频跳槽的人离开红灯", () => {
    const nextRules = { ...rules, hopMax: 4 };
    const next = scoreAll(DEMO_RESUMES, comp, nextRules);
    expect(named(base, "何珊*").light).toBe("red");
    expect(named(base, "马驰*").light).toBe("red");
    expect(named(next, "何珊*").light).not.toBe("red");
    expect(named(next, "马驰*").light).not.toBe("red");
    expect(named(next, "何珊*").stabilityRisk).toBe(false);
    expect(named(next, "马驰*").stabilityRisk).toBe(false);
  });

  it("切换岗位后红绿灯重算", () => {
    const next = scoreAll(DEMO_RESUMES, sales, rules);
    expect(next.map((item) => item.light).join("")).not.toBe(base.map((item) => item.light).join(""));
  });
});

describe("一票否决与薪资不被截断", () => {
  it("命中否决词后压到红灯", () => {
    const source = DEMO_RESUMES[0]!;
    const copy: Resume = { ...source, summary: `${source.summary} 曾涉及学历造假` };
    const result = scoreResume(copy, comp, rules);
    expect(result.light).toBe("red");
    expect(result.score).toBeLessThan(rules.yellowMin);
    expect(result.facts.vetoHits).toContain("学历造假");
  });

  it("期望月薪 10 万不会被收成 1000", () => {
    const source = DEMO_RESUMES[0]!;
    const copy: Resume = { ...source, id: "salary-probe", expectedSalary: 100000 };
    const result = scoreResume(copy, comp, rules);
    expect(copy.expectedSalary).toBe(100000);
    expect(result.facts.salaryOverPct).toBeGreaterThan(300);
    expect(result.riskTags.some((tag) => tag.text.includes("期望薪资超标"))).toBe(true);
  });
});

describe("权重归一", () => {
  it("默认权重合计 100", () => {
    expect(sumWeights(rules.weights)).toBe(100);
    expect(sumWeights(normalizeWeights(rules.weights))).toBe(100);
  });

  it("任意正数都会归一成 100", () => {
    expect(normalizeWeights({ skill: 1, industry: 1, stability: 1, salary: 1, potential: 1 })).toEqual({
      skill: 20,
      industry: 20,
      stability: 20,
      salary: 20,
      potential: 20,
    });
    expect(sumWeights(normalizeWeights({ skill: 30, industry: 30, stability: 30, salary: 30, potential: 30 }))).toBe(100);
    expect(sumWeights(normalizeWeights({ skill: 0, industry: 0, stability: 0, salary: 0, potential: 0 }))).toBe(100);
  });

  it("拖动一项后其余补足且仍是 100", () => {
    const next = adjustWeight(rules.weights, "skill", 50);
    expect(next.skill).toBe(50);
    expect(sumWeights(next)).toBe(100);
    const full = adjustWeight(rules.weights, "stability", 100);
    expect(full.stability).toBe(100);
    expect(sumWeights(full)).toBe(100);
    expect(full.skill + full.industry + full.salary + full.potential).toBe(0);
  });
});

describe("空窗、跳槽与实习开关", () => {
  function formal(company: string, title: string, start: string, end: string | null, highlights: string): Stint {
    return { company, title, start, end, industry: "互联网", highlights, intern: false, campus: false };
  }

  it("空窗超过 X 个月才标出，等于 X 不算", () => {
    const resume: Resume = {
      ...DEMO_RESUMES[0]!,
      id: "gap-probe",
      name: "沈澄*",
      stints: [
        formal("甲公司", "薪酬专员", "2018-01", "2022-01", "薪酬体系 绩效考核"),
        formal("乙公司", "薪酬主管", "2022-09", null, "激励方案 人力成本 薪酬调研"),
      ],
    };
    const hit = scoreResume(resume, comp, rules);
    expect(hit.facts.maxGap).toBe(8);
    expect(hit.stabilityRisk).toBe(true);
    expect(hit.riskTags.some((tag) => tag.text === "空窗8个月")).toBe(true);
    const edge = scoreResume(resume, comp, { ...rules, gapMonths: 8 });
    expect(edge.stabilityRisk).toBe(false);
  });

  it("跳槽超过 M 次才标红", () => {
    const he = scoreResume(DEMO_RESUMES.find((item) => item.name === "何珊*")!, comp, rules);
    expect(he.facts.hops).toBe(4);
    expect(he.stabilityRisk).toBe(true);
    const relaxed = scoreResume(DEMO_RESUMES.find((item) => item.name === "何珊*")!, comp, { ...rules, hopMax: 4 });
    expect(relaxed.facts.hops).toBe(4);
    expect(relaxed.stabilityRisk).toBe(false);
  });

  it("忽略实习和应届生时，不把实习段算成跳槽", () => {
    const resume: Resume = {
      ...DEMO_RESUMES[0]!,
      id: "intern-probe",
      name: "韩露*",
      expectedSalary: 18000,
      skills: ["薪酬体系", "绩效考核", "激励方案", "人力成本", "薪酬调研"],
      stints: [
        { company: "甲实习", title: "薪酬实习", start: "2024-01", end: "2024-04", industry: "互联网", highlights: "薪酬体系", intern: true, campus: false },
        { company: "乙实习", title: "绩效实习", start: "2024-05", end: "2024-08", industry: "互联网", highlights: "绩效考核", intern: true, campus: false },
        { company: "丙实习", title: "激励实习", start: "2024-09", end: "2024-12", industry: "互联网", highlights: "激励方案", intern: true, campus: false },
        { company: "丁应届", title: "应届薪酬", start: "2025-01", end: "2025-06", industry: "互联网", highlights: "人力成本", intern: false, campus: true },
        { company: "戊正式", title: "薪酬专员", start: "2025-07", end: null, industry: "互联网", highlights: "薪酬调研", intern: false, campus: false },
      ],
    };
    const ignored = scoreResume(resume, comp, { ...rules, ignoreIntern: true });
    const counted = scoreResume(resume, comp, { ...rules, ignoreIntern: false });
    expect(ignored.facts.hops).toBe(0);
    expect(ignored.stabilityRisk).toBe(false);
    expect(counted.facts.hops).toBe(4);
    expect(counted.stabilityRisk).toBe(true);
  });
});

describe("放弃未生效修改", () => {
  it("回到已生效规则，而不是出厂默认", () => {
    const applied = createDefaultConfig();
    applied.rules = { ...applied.rules, hopMax: 2, gapMonths: 4 };
    applied.jobs[0] = { ...applied.jobs[0]!, salaryMax: 18000 };
    const discarded = discardDraft(applied);
    expect(discarded.rules.hopMax).toBe(2);
    expect(discarded.jobs[0]?.salaryMax).toBe(18000);
    expect(discarded).not.toEqual(createDefaultConfig());
    expect(discarded).toEqual(applied);
  });
});

describe("专属追问来自真实履历", () => {
  it("每人都是 3 道，跳槽候选人会点到真实公司", () => {
    const results = scoreAll(DEMO_RESUMES, comp, rules);
    results.forEach((item) => {
      expect(item.questions).toHaveLength(3);
      item.questions.forEach((question) => {
        expect(question.focus.length).toBeGreaterThan(8);
      });
    });
    const he = named(results, "何珊*");
    expect(he.questions.some((question) => question.question.includes("云栖网络") || question.question.includes("衡石科技"))).toBe(true);
    const sun = named(results, "孙宁*");
    expect(sun.questions.some((question) => question.question.includes("7") && question.question.includes("云栖网络"))).toBe(true);
  });
});
