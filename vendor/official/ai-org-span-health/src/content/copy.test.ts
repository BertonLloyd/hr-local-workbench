import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BTN_DISCARD, BTN_GUIDE, BTN_HIGHLIGHT, BTN_IMPORT, BTN_LOAD_DEMO, BTN_RULES, BTN_SUMMARY, BTN_TEMPLATE, DIALOG_MAPPING, GUIDE_TEXT, PRODUCT_TITLE, VIEW_DEPT, VIEW_TREE } from "./copy";
import { HANDBOOK } from "./handbook";

function readSource(dir: string): string {
  const parts: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      parts.push(readSource(path));
      continue;
    }
    if (!/\.(ts|tsx|css|html)$/.test(entry) || entry.endsWith(".test.ts")) continue;
    parts.push(readFileSync(path, "utf8"));
  }
  return parts.join("\n");
}

describe("界面文案", () => {
  it("引导条和手册使用真实按钮，并写明默认花名册", () => {
    expect(GUIDE_TEXT).toContain("默认已载入 85 人演示花名册");
    for (const label of [VIEW_TREE, BTN_HIGHLIGHT, BTN_GUIDE, BTN_IMPORT, BTN_LOAD_DEMO, BTN_RULES]) {
      expect(GUIDE_TEXT).toContain(label);
    }
    expect(HANDBOOK.map((section) => section.title)).toEqual(["3 步上手", "如何准备汇报关系列", "管理幅度行业参考值", "常见问题"]);
    const handbook = JSON.stringify(HANDBOOK);
    expect(handbook).toContain(BTN_TEMPLATE);
    expect(handbook).toContain(DIALOG_MAPPING);
    expect(handbook).toContain(BTN_DISCARD);
    expect(handbook).not.toContain("工资表");
    expect(handbook).not.toContain("谈薪");
    expect(handbook).not.toContain("考勤");
  });

  it("源码界面不出现禁用词和托管账号", () => {
    const source = readSource(join(process.cwd(), "src")) + readFileSync(join(process.cwd(), "index.html"), "utf8");
    expect(source).toContain(PRODUCT_TITLE);
    expect(source).toContain(VIEW_DEPT);
    expect(source).toContain(BTN_SUMMARY);
    expect(source).toContain(BTN_HIGHLIGHT);
    expect(source).not.toContain("病" + "炎");
    expect(source).not.toContain("BertonLloyd");
    for (const word of ["Agent", "Workflow", "Demo", "Prompt", "LLM"]) {
      expect(source).not.toMatch(new RegExp(`\\b${word}\\b`));
    }
    expect(source).not.toContain("https://");
    expect(source).not.toContain("http://");
    expect(source).not.toContain("二维码");
  });
});
