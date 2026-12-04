import { describe, expect, it } from "vitest";
import { FAQ, LABELS } from "./copy";
import { createDefaultConfig, exportPayload, sanitizeConfig } from "../engine/config";
import { buildInterviewRows, buildTemplateRows, TEMPLATE_HEADERS } from "../lib/excel";
import { DEMO_RESUMES } from "../data/resumes";
import { scoreResume } from "../engine/score";

describe("界面文案与手册", () => {
  it("按钮名和首次引导与真实界面一致", () => {
    expect(LABELS.loadDemo).toBe("加载15份脱敏简历");
    expect(LABELS.importResumes).toBe("批量导入简历");
    expect(LABELS.exportList).toBe("导出面试名单");
    expect(LABELS.rules).toBe("⚙️ 规则与JD配置");
    expect(LABELS.handbook).toBe("📖 使用手册");
    expect(LABELS.screen).toBe("⚡ 一键红绿灯初筛");
    expect(LABELS.downloadTemplate).toBe("📥 下载标准候选人汇总 Excel 模板");
    expect(LABELS.exportRules).toBe("导出本公司规则(.json)");
    expect(LABELS.importRules).toBe("导入规则(.json)");
    expect(LABELS.resetRules).toBe("恢复默认规则");
    expect(LABELS.discardDraft).toBe("放弃未生效修改");
    expect(LABELS.newJob).toBe("+ 新建岗位 JD");
    expect(LABELS.addPool).toBe("加入约面池");
    expect(LABELS.privacy).toBe("本地运行 · 候选人隐私不出本机");
    expect(LABELS.welcome).toBe("首次使用？点右上角 📖 查看3分钟手册，或直接点 加载15份脱敏简历 体验（默认已载入演示）");
  });

  it("常见问题保留三问结构", () => {
    expect(FAQ.map((item) => item.q)).toEqual([
      "简历/候选人数据会上传服务器吗？（纯本地计算，断网可用）",
      "导入提示格式不对怎么办？",
      "换电脑怎么迁移配置？",
    ]);
    expect(FAQ[0]?.a).toContain("不会");
    expect(FAQ[1]?.a).toContain("📥 下载标准候选人汇总 Excel 模板");
    expect(FAQ[1]?.a).toContain("智能列映射");
    expect(FAQ[2]?.a).toContain("⚙️ 规则与JD配置");
    expect(FAQ[2]?.a).toContain("导出本公司规则(.json)");
    expect(FAQ[2]?.a).toContain("导入规则(.json)");
  });
});

describe("规则文件与面试表", () => {
  it("导出后再导入，岗位和分数线不变", () => {
    const config = createDefaultConfig();
    config.rules.hopMax = 2;
    const back = sanitizeConfig(exportPayload(config));
    expect(back.error).toBeNull();
    expect(back.config?.rules.hopMax).toBe(2);
    expect(back.config?.rules.greenMin).toBe(85);
    expect(back.config?.jobs.map((job) => job.name)).toEqual(["高级薪酬绩效专员", "华东区大客户销售主管"]);
  });

  it("模板含必填列，面试表带上分数、风险和追问", () => {
    const header = buildTemplateRows()[0];
    TEMPLATE_HEADERS.forEach((column) => expect(header).toContain(column));
    const job = createDefaultConfig().jobs[0]!;
    const rules = createDefaultConfig().rules;
    const resume = DEMO_RESUMES.find((item) => item.name === "何珊*")!;
    const result = scoreResume(resume, job, rules);
    const sheet = buildInterviewRows([{ resume, result }], job, rules);
    const row = sheet[1]?.join("\n") ?? "";
    expect(sheet[0]).toContain("综合匹配分");
    expect(sheet[0]).toContain("风险点");
    expect(row).toContain("何珊*");
    expect(row).toContain(String(result.score));
    expect(row).toContain("3年4跳");
    expect(row).toContain(result.questions[0]?.question ?? "");
    expect(row).toContain(rules.valueQuestions[0] ?? "");
  });
});
