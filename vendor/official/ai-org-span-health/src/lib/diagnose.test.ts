import { describe, expect, it } from "vitest";
import { builtinPeople } from "../data/builtinRoster";
import { HANDBOOK } from "../content/handbook";
import { layoutOrg } from "./layout";
import { diagnose } from "./diagnose";
import { isManagerRank } from "./ranks";
import { defaultRules } from "./rules";
import { anomalySentence, headcountSentence, potentialSentence, spanSentence } from "./sentences";
import { buildSummary } from "./summary";
import type { Person } from "../types";

function row(name: string, manager: string, extras: Partial<Person> = {}): Person {
  return {
    id: extras.id ?? name,
    name,
    title: extras.title ?? "专员",
    dept: extras.dept ?? "综合部",
    rank: extras.rank ?? "P3",
    salary: extras.salary === undefined ? null : extras.salary,
    managerName: manager,
    rowNumber: extras.rowNumber ?? 2,
  };
}

describe("建树", () => {
  it("按姓名接通上下级，并算出层级", () => {
    const people = [row("甲", ""), row("乙", "甲"), row("丙", "乙"), row("丁", "丙")];
    const diagnosis = diagnose(people, defaultRules());
    expect(diagnosis.notices).toEqual([]);
    expect(diagnosis.byId.get("丁")?.depth).toBe(4);
    expect(diagnosis.maxDepth).toBe(4);
    expect(diagnosis.renderRoots).toEqual(["甲"]);
    expect(diagnosis.byId.get("甲")?.direct).toBe(1);
  });

  it("识别孤立节点", () => {
    const diagnosis = diagnose([row("甲", ""), row("乙", "不存在")], defaultRules());
    expect(diagnosis.notices.some((notice) => notice.message.includes("孤立节点"))).toBe(true);
    expect(diagnosis.byId.get("乙")?.detached).toBe("orphan");
    expect(diagnosis.renderRoots).toContain("乙");
  });

  it("识别循环汇报且不会死循环", () => {
    const diagnosis = diagnose([row("甲", "乙"), row("乙", "丙"), row("丙", "甲")], defaultRules());
    expect(diagnosis.notices.some((notice) => notice.message.includes("循环汇报"))).toBe(true);
    expect(diagnosis.maxDepth).toBeLessThan(10);
    expect(diagnosis.nodes).toHaveLength(3);
  });

  it("自己汇报给自己算循环", () => {
    const diagnosis = diagnose([row("甲", "甲", { rank: "M3" })], defaultRules());
    expect(diagnosis.byId.get("甲")?.detached).toBe("cycle");
    expect(diagnosis.maxDepth).toBe(1);
  });

  it("重名时不把下属悄悄接到其中一人", () => {
    const diagnosis = diagnose(
      [
        row("甲", "", { id: "甲", rowNumber: 2 }),
        { ...row("甲", "", { rowNumber: 3 }), id: "甲#3" },
        row("乙", "甲"),
      ],
      defaultRules(),
    );
    expect(diagnosis.byId.get("乙")?.detached).toBe("ambiguous");
    expect(diagnosis.notices.some((notice) => notice.message.includes("重名"))).toBe(true);
  });
});

describe("幅度、层级与官兵比", () => {
  it("按上下限区分过窄、健康和过宽", () => {
    const rules = defaultRules();
    const narrow = diagnose([row("甲", "", { rank: "M3" }), row("乙", "甲"), row("丙", "甲")], rules);
    expect(narrow.byId.get("甲")?.spanKind).toBe("narrow");
    expect(narrow.byId.get("甲")?.warning).toBe("⚠️ 仅管 1–2 人，存在虚设管理岗风险");
    expect(narrow.byId.get("甲")?.direct).toBe(2);
    const people = [row("甲", "", { rank: "M3" }), ...Array.from({ length: 13 }, (_, index) => row(`员${index}`, "甲"))];
    const wide = diagnose(people, rules);
    expect(wide.byId.get("甲")?.spanKind).toBe("wide");
    expect(wide.byId.get("甲")?.warning).toBe("⚠️ 直管 13 人，管理失控风险");
  });

  it("官兵比只看职级，月薪缺失的人不进薪酬比例", () => {
    const diagnosis = diagnose(
      [
        row("甲", "", { rank: "M8", salary: 20000 }),
        row("乙", "甲", { rank: "P2", salary: 10000 }),
        row("丙", "甲", { rank: "P2", salary: null }),
        row("丁", "甲", { rank: "研发经理", salary: 10000 }),
      ],
      defaultRules(),
    );
    expect(diagnosis.managerByRankCount).toBe(2);
    expect(diagnosis.officerRatio).toBeCloseTo(0.5);
    expect(diagnosis.salaryRatio).toBeCloseTo(30000 / 40000);
  });

  it("识别词按前缀和中文包含匹配", () => {
    const prefixes = ["M", "经理", "主管", "总监"];
    expect(isManagerRank("M3", prefixes)).toBe(true);
    expect(isManagerRank("m8", prefixes)).toBe(true);
    expect(isManagerRank("P3", prefixes)).toBe(false);
    expect(isManagerRank("PM3", prefixes)).toBe(false);
    expect(isManagerRank("研发经理", prefixes)).toBe(true);
    expect(isManagerRank("客服主管", prefixes)).toBe(true);
    expect(isManagerRank("", prefixes)).toBe(false);
  });
});

describe("85人演示花名册", () => {
  const people = builtinPeople();
  const rules = defaultRules();
  const diagnosis = diagnose(people, rules);

  it("埋点与真实诊断一致", () => {
    expect(people).toHaveLength(85);
    expect(new Set(people.map((person) => person.name)).size).toBe(85);
    expect(people.every((person) => person.salary != null && person.salary % 100 === 0 && !String(person.salary).endsWith("01"))).toBe(true);
    expect(diagnosis.notices).toEqual([]);
    expect(diagnosis.renderRoots).toEqual(["陈远舟"]);
    expect(diagnosis.maxDepth).toBe(6);
    expect(diagnosis.byId.get("冯果")?.depth).toBe(6);
    expect(diagnosis.byId.get("谢迟")?.depth).toBe(6);
    expect(diagnosis.byId.get("曹理")?.onDeepPath).toBe(false);
    expect(diagnosis.byId.get("冯果")?.onDeepPath).toBe(true);
    expect(Object.fromEntries(diagnosis.narrow.map((node) => [node.person.name, node.direct]))).toEqual({
      程拾光: 1,
      郑一文: 1,
      叶清和: 2,
      沈知夏: 2,
    });
    expect(diagnosis.wide.map((node) => [node.person.name, node.person.title, node.direct])).toEqual([["马晓棠", "客服主管", 19]]);
    expect(diagnosis.narrow.every((node) => node.warning === "⚠️ 仅管 1–2 人，存在虚设管理岗风险")).toBe(true);
    expect(diagnosis.wide[0]?.warning).toBe("⚠️ 直管 19 人，管理失控风险");
    expect(diagnosis.managerByRankCount).toBe(18);
    expect(diagnosis.managersWithReports).toBe(18);
    expect(diagnosis.avgSpan).toBeCloseTo(84 / 18);
    expect(diagnosis.officerRatio).toBeCloseTo(18 / 85);
    expect(diagnosis.microCount).toBe(4);
    expect(diagnosis.flattenedDepth).toBe(4);
    expect(diagnosis.byId.get("客户服务部")).toBeUndefined();
    expect(diagnosis.depts.find((dept) => dept.dept === "客户服务部")).toMatchObject({ headcount: 24, wide: 1, managerCount: 2 });
    expect(diagnosis.depts.find((dept) => dept.dept === "行政部")).toMatchObject({ headcount: 2, narrow: 1, managerCount: 1 });
    expect(headcountSentence(diagnosis.total, diagnosis.maxDepth, rules.maxDepth)).toBe("85人 ｜ 最深 6 层 🔴 超标");
    expect(spanSentence(diagnosis.avgSpan, diagnosis.officerRatio, rules.officerRatioLimit)).toBe("平均 1:4.7 ｜ 管理者占 21.2% 🔴 偏高");
    expect(anomalySentence(diagnosis.narrow.length, diagnosis.wide.length)).toBe("发现 4 处管理过窄、1 处管理过宽！");
    expect(potentialSentence(diagnosis.microCount, rules.minSpan, diagnosis.flattenedDepth, diagnosis.maxDepth)).toBe("合并 4 个 1–2 人微团队可压平至 4 层");
    for (const path of diagnosis.deepPaths) {
      expect(path[0]).toBe("陈远舟");
      expect(path).toContain("叶清和");
      expect(["冯果", "谢迟"]).toContain(path.at(-1));
    }
  });

  it("放宽或收紧红线后，异常数量跟着变", () => {
    const loose = diagnose(people, { ...rules, maxSpan: 30, maxDepth: 6, officerRatioLimit: 0.3 });
    expect(loose.wide).toHaveLength(0);
    expect(loose.nodes.some((node) => node.onDeepPath)).toBe(false);
    expect(headcountSentence(loose.total, loose.maxDepth, 6)).toBe("85人 ｜ 最深 6 层 🟢 达标");
    expect(spanSentence(loose.avgSpan, loose.officerRatio, 0.3)).toContain("🟢 正常");
    const tighter = diagnose(people, { ...rules, minSpan: 2 });
    expect(tighter.narrow.map((node) => node.person.name).sort()).toEqual(["程拾光", "郑一文"]);
  });

  it("架构布局能放下全部节点，收起客服主管会藏起 19 名下属", () => {
    const open = layoutOrg({
      roots: diagnosis.renderRoots,
      childrenOf: (id) => diagnosis.byId.get(id)?.childIds ?? [],
      collapsed: new Set(),
    });
    expect(open.visible.size).toBe(85);
    const chief = open.pos.get("陈远舟");
    const vp = open.pos.get("周衡");
    expect(chief).toBeTruthy();
    expect(vp).toBeTruthy();
    expect(vp?.y ?? 0).toBeGreaterThan(chief?.y ?? 0);
    expect(open.pos.get("方宁")?.y).toBe(vp?.y);
    const supervisor = diagnosis.byId.get("马晓棠");
    expect(supervisor?.childIds).toHaveLength(19);
    const closed = layoutOrg({
      roots: diagnosis.renderRoots,
      childrenOf: (id) => diagnosis.byId.get(id)?.childIds ?? [],
      collapsed: new Set(["马晓棠"]),
    });
    expect(closed.visible.has("马晓棠")).toBe(true);
    expect(closed.visible.has(supervisor?.childIds[0] ?? "")).toBe(false);
    expect(closed.visible.size).toBe(66);
  });

  it("老板摘要点名光杆经理和客服主管", () => {
    const summary = buildSummary(diagnosis, rules);
    const text = JSON.stringify(summary);
    expect(text).toContain("马晓棠");
    expect(text).toContain("19");
    expect(text).toContain("程拾光");
    expect(text).toContain("沈知夏");
    expect(text).toContain("叶清和");
    expect(text).toContain("郑一文");
    expect(text).toContain("合并 4 个 1–2 人微团队可压平至 4 层");
    const handbook = JSON.stringify(HANDBOOK);
    expect(handbook).toContain("1:4.7");
    expect(handbook).toContain("21.2%");
    expect(handbook).toContain("马晓棠");
    expect(handbook).toContain("19");
    expect(handbook).toContain("默认已载入 85 人演示花名册");
  });
});
