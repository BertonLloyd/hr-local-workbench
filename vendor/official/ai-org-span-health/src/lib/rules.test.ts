import { describe, expect, it } from "vitest";
import { defaultRules, discardUnapplied, officerPercentText, parseRulesJson, prefixesToText, rulesFromForm } from "./rules";

describe("诊断红线", () => {
  it("默认值与放弃未生效修改", () => {
    const defaults = defaultRules();
    expect(defaults).toMatchObject({ minSpan: 3, maxSpan: 12, maxDepth: 5, officerRatioLimit: 0.18 });
    expect(defaults.managerPrefixes).toEqual(["M", "经理", "主管", "总监"]);
    const effective = { ...defaults, minSpan: 4, managerPrefixes: ["总监"] };
    const restored = discardUnapplied(effective);
    expect(restored.minSpan).toBe(4);
    expect(restored.managerPrefixes).toEqual(["总监"]);
    expect(restored).not.toBe(effective);
    restored.managerPrefixes.push("经理");
    expect(effective.managerPrefixes).toEqual(["总监"]);
  });

  it("表单和 JSON 可以来回转换", () => {
    const parsed = rulesFromForm({
      minSpan: "3",
      maxSpan: "12",
      maxDepth: "5",
      prefixesText: prefixesToText(defaultRules().managerPrefixes),
      officerPercent: officerPercentText(0.18),
    });
    expect(parsed.ok && parsed.rules).toEqual(defaultRules());
    const json = parseRulesJson(JSON.stringify({ ...defaultRules(), officerRatioLimit: 18 }));
    expect(json.ok && json.rules.officerRatioLimit).toBeCloseTo(0.18);
    expect(parseRulesJson("{").ok).toBe(false);
    expect(rulesFromForm({ minSpan: "8", maxSpan: "3", maxDepth: "5", prefixesText: "M", officerPercent: "18" }).ok).toBe(false);
  });
});
