import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BANNER_TEXT, GUIDE_SECTIONS } from "./guide.ts";

const banned = ["BertonLloyd", "localhost", "考勤", "谈薪", "架构", "二维码"];
const geek = /\b(Agent|Workflow|Demo|Prompt|LLM)\b/;

describe("使用手册文案", () => {
  const joined = [BANNER_TEXT, ...GUIDE_SECTIONS.flatMap((section) => [section.title, ...section.paragraphs])].join("\n");

  it("四个部分和真实按钮都在", () => {
    expect(GUIDE_SECTIONS.map((section) => section.title)).toEqual([
      "3 步上手",
      "如何填写本地最新上下限",
      "追溯补缴怎么核对",
      "常见问题",
    ]);
    expect(joined).toContain("加载40人调基演示数据");
    expect(joined).toContain("导入上年度工资表");
    expect(joined).toContain("📖 使用手册");
    expect(joined).toContain("⚙️ 城市基数与比例配置");
    expect(joined).toContain("📥 下载标准工资导入模板");
    expect(joined).toContain("智能列映射");
    expect(joined).toContain("放弃未生效修改");
    expect(joined).toContain("仅供演示，请按本地最新文件改上下限和比例");
    expect(joined).toContain("默认已载入 40 人调基演示");
    expect(BANNER_TEXT).toContain("40 人调基演示");
  });

  it("不出现其他主题的词，也不出现英文极客说法", () => {
    for (const word of banned) expect(joined).not.toContain(word);
    expect(joined).not.toMatch(geek);
    const manual = readFileSync(new URL("../../USER_GUIDE.md", import.meta.url), "utf8");
    expect(manual).toContain("## 常见问题");
    expect(manual).not.toMatch(/^FAQ$/m);
    expect(manual).toContain("仅供演示，请按本地最新文件改上下限和比例");
    expect(manual).not.toContain("BertonLloyd");
    expect(manual).not.toMatch(geek);
  });
});
