import { describe, expect, it } from "vitest";
import { builtinPeople } from "../data/builtinRoster";
import { diagnose } from "./diagnose";
import { deletePerson, moveSibling, reparentPerson, updatePerson } from "./editOrg";
import { defaultRules } from "./rules";
import { anomalySentence, headcountSentence, potentialSentence, salarySentence, spanSentence } from "./sentences";

describe("图上改组织后体检跟着变", () => {
  const rules = defaultRules();

  it("默认演示树的诊断数字仍锁定", () => {
    const diagnosis = diagnose(builtinPeople(), rules);
    expect(headcountSentence(diagnosis.total, diagnosis.maxDepth, rules.maxDepth)).toBe("85人 ｜ 最深 6 层 🔴 超标");
    expect(spanSentence(diagnosis.avgSpan, diagnosis.officerRatio, rules.officerRatioLimit)).toBe("平均 1:4.7 ｜ 管理者占 21.2% 🔴 偏高");
    expect(salarySentence(diagnosis.salaryRatio)).toBe("管理层薪酬占总薪酬比例 49.6%");
    expect(anomalySentence(diagnosis.narrow.length, diagnosis.wide.length)).toBe("发现 4 处管理过窄、1 处管理过宽！");
    expect(potentialSentence(diagnosis.microCount, rules.minSpan, diagnosis.flattenedDepth, diagnosis.maxDepth)).toBe("合并 4 个 1–2 人微团队可压平至 4 层");
    expect(diagnosis.byId.get("马晓棠")?.direct).toBe(19);
    expect(diagnosis.depts.find((dept) => dept.dept === "客户服务部")?.avgSpan).toBeCloseTo(11.5);
  });

  it("删除光杆经理并改挂下属后，过窄处数减少", () => {
    const people = builtinPeople();
    const target = people.find((person) => person.name === "程拾光");
    expect(target).toBeTruthy();
    const next = deletePerson(people, target?.id ?? "", "reparent").people;
    const diagnosis = diagnose(next, rules);
    expect(diagnosis.total).toBe(84);
    expect(diagnosis.narrow.map((node) => node.person.name)).not.toContain("程拾光");
    expect(diagnosis.narrow).toHaveLength(3);
    expect(diagnosis.byId.get("乔麦")?.person.managerName).toBe("白衡");
    expect(anomalySentence(diagnosis.narrow.length, diagnosis.wide.length)).toBe("发现 3 处管理过窄、1 处管理过宽！");
  });

  it("把马晓棠的部分下属改挂出去后，过宽消失且直管人数下降", () => {
    let people = builtinPeople();
    const reports = people.filter((person) => person.managerName === "马晓棠").slice(0, 8);
    for (const report of reports) {
      const moved = reparentPerson(people, report.id, "江澄");
      expect(moved.error).toBeUndefined();
      people = moved.people;
    }
    const diagnosis = diagnose(people, rules);
    expect(diagnosis.total).toBe(85);
    expect(diagnosis.byId.get("马晓棠")?.direct).toBe(11);
    expect(diagnosis.wide).toHaveLength(0);
    expect(anomalySentence(diagnosis.narrow.length, diagnosis.wide.length)).toBe("发现 4 处管理过窄、0 处管理过宽！");
    expect(headcountSentence(diagnosis.total, diagnosis.maxDepth, rules.maxDepth)).toBe("85人 ｜ 最深 6 层 🔴 超标");
  });

  it("不能把上级改挂到自己的下级，原树保持不变", () => {
    const people = builtinPeople();
    const chief = people.find((person) => person.name === "陈远舟");
    const result = reparentPerson(people, chief?.id ?? "", "冯果");
    expect(result.error).toContain("循环汇报");
    expect(result.people).toBe(people);
    expect(diagnose(people, rules).maxDepth).toBe(6);
  });

  it("同级左移会改变从左到右的顺序，不改变人数", () => {
    const people = builtinPeople();
    const moved = moveSibling(people, people.find((person) => person.name === "周衡")?.id ?? "", -1);
    const before = diagnose(people, rules).byId.get("陈远舟")?.childIds ?? [];
    const after = diagnose(moved, rules).byId.get("陈远舟")?.childIds ?? [];
    expect(after).not.toEqual(before);
    expect(diagnose(moved, rules).total).toBe(85);
  });

  it("改姓名后，下属的汇报对象跟着改", () => {
    const people = builtinPeople();
    const target = people.find((person) => person.name === "白衡");
    const result = updatePerson(people, target?.id ?? "", { name: "白衡之", title: "产品负责人" });
    expect(result.error).toBeUndefined();
    const diagnosis = diagnose(result.people, rules);
    expect(diagnosis.byId.get(target?.id ?? "")?.person.title).toBe("产品负责人");
    expect(diagnosis.byId.get("程拾光")?.person.managerName).toBe("白衡之");
    expect(diagnosis.narrow).toHaveLength(4);
  });
});
