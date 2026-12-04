import { describe, expect, it } from "vitest";
import { MANUAL_SECTIONS, GUIDE_BANNER, TOP_ACTIONS, APP_TITLE } from "../content/copy";
import { CLASSIC_TRACKS, DEFAULT_LEVEL_ID, DEFAULT_TRACK_ID } from "./catalog";
import { buildComparison, posterLines, WATERSHED_TITLES, weightedTarget } from "./compare";
import { complianceBadge, scanText } from "./compliance";
import { commitDraft, createDefaultConfig, discardUnapplied, restoreDefaultDraft } from "./config";
import { buildJdText } from "./exportJd";
import { materializeLevel } from "./materialize";
import { conclude, exampleScores, weightedTotal } from "./score";
import { TAGS, type TagId } from "./types";
import { autoMapping, importSheets, parseWeight, positionsToSheets, readWorkbook, sheetsToWorkbook } from "./transfer";
import { weightSum } from "./weights";
import { buildScorecardWorkbook, scorecardFormulas } from "./workbook";
import * as XLSX from "xlsx";

const config = createDefaultConfig();
const tagSets: TagId[][] = [[]];
for (const tag of TAGS) tagSets.push([tag.id]);

describe("经典岗位库", () => {
  it("包含六大序列，默认打开高级薪酬专员", () => {
    expect(CLASSIC_TRACKS.map((track) => track.name)).toEqual([
      "HR/人力序列",
      "销售/大客户序列",
      "研发/技术序列",
      "运营/增长序列",
      "财务/法务序列",
      "产品/项目序列",
    ]);
    expect(config.levels.map((level) => level.ladderName)).toEqual([
      "初阶执行层（专员）",
      "独立负责层（高级专员）",
      "团队骨干/带人层（主管）",
      "模块负责层（经理）",
    ]);
    const track = CLASSIC_TRACKS.find((item) => item.id === DEFAULT_TRACK_ID);
    const position = materializeLevel(track!, DEFAULT_LEVEL_ID, config);
    expect(position.title).toBe("高级薪酬专员");
    expect(position.levelCode).toBe("P5");
    const upper = materializeLevel(track!, "L3", config);
    expect(upper.title).toBe("薪酬主管");
    expect(upper.levelCode).toBe("P6");
  });

  it("每个岗位的职责和胜任力权重都是 100%，并保持 3+3 结构", () => {
    for (const track of CLASSIC_TRACKS) {
      let previous = 0;
      for (const level of track.levels) {
        for (const tags of tagSets) {
          const position = materializeLevel(track, level.levelId, config, tags);
          expect(weightSum(position.duties.map((item) => item.weight)), `${position.title} 职责`).toBe(100);
          expect(weightSum(position.competencies.map((item) => item.weight)), `${position.title} 胜任力`).toBe(100);
          expect(position.competencies.filter((item) => item.kind === "专业硬技能")).toHaveLength(3);
          expect(position.competencies.filter((item) => item.kind === "通用素质")).toHaveLength(3);
          for (const item of position.competencies) {
            expect(item.s1.length).toBeGreaterThan(8);
            expect(item.s3.length).toBeGreaterThan(8);
            expect(item.s5.length).toBeGreaterThan(8);
            expect(item.question.length).toBeGreaterThan(8);
            expect(item.probes.length).toBeGreaterThan(8);
          }
        }
        const plain = materializeLevel(track, level.levelId, config);
        const target = weightedTarget(plain);
        if (level.levelId !== "L1") expect(target).toBeGreaterThan(previous);
        previous = target;
      }
    }
  });

  it("业务特征会改变占比且合计仍为 100%", () => {
    const track = CLASSIC_TRACKS[0];
    const base = materializeLevel(track, "L2", config);
    for (const tag of TAGS) {
      const next = materializeLevel(track, "L2", config, [tag.id]);
      expect(weightSum(next.duties.map((item) => item.weight))).toBe(100);
      expect(next.duties.map((item) => item.weight).join(",")).not.toBe(base.duties.map((item) => item.weight).join(","));
    }
  });
});

describe("加权总分与分数线", () => {
  const weights = [22, 20, 16, 16, 14, 12];

  it("按权重计算总分并套用默认三档", () => {
    expect(weightedTotal(weights.map((weight) => ({ weight, score: 4 })))).toBe(4);
    expect(conclude(4)).toBe("匹配");
    const match = weightedTotal([
      { weight: 22, score: 5 },
      { weight: 20, score: 4 },
      { weight: 16, score: 4 },
      { weight: 16, score: 3 },
      { weight: 14, score: 4 },
      { weight: 12, score: 3 },
    ]);
    expect(match).toBe(3.94);
    expect(conclude(match)).toBe("匹配");
    const watch = weightedTotal([
      { weight: 22, score: 4 },
      { weight: 20, score: 4 },
      { weight: 16, score: 4 },
      { weight: 16, score: 3 },
      { weight: 14, score: 4 },
      { weight: 12, score: 3 },
    ]);
    expect(watch).toBe(3.72);
    expect(conclude(watch)).toBe("待观察");
    const gap = weightedTotal([
      { weight: 22, score: 3 },
      { weight: 20, score: 3 },
      { weight: 16, score: 3 },
      { weight: 16, score: 3 },
      { weight: 14, score: 3 },
      { weight: 12, score: 2 },
    ]);
    expect(gap).toBe(2.88);
    expect(conclude(gap)).toBe("差距过大");
    expect(conclude(3.8)).toBe("匹配");
    expect(conclude(3.79)).toBe("待观察");
    expect(conclude(3.2)).toBe("待观察");
    expect(conclude(3.19)).toBe("差距过大");
  });

  it("自定义分数线立即改变结论", () => {
    expect(conclude(4, { pass: 4.2, watch: 3.6 })).toBe("待观察");
    expect(conclude(4.2, { pass: 4.2, watch: 3.6 })).toBe("匹配");
    expect(conclude(3.5, { pass: 4.2, watch: 3.6 })).toBe("差距过大");
  });

  it("能为默认权重配出三档示例", () => {
    const examples = exampleScores(weights);
    expect(examples.map((item) => item.conclusion)).toEqual(["匹配", "待观察", "差距过大"]);
    for (const example of examples) {
      expect(example.scores).toHaveLength(6);
      expect(conclude(example.total)).toBe(example.conclusion);
    }
  });
});

describe("合规校验", () => {
  it("标出性别、年龄、婚育、地域并给出平替", () => {
    const hits = scanText("限男性，35岁以下，已婚已育，须为本地户籍");
    expect(hits.map((hit) => hit.category)).toEqual(["性别", "年龄", "婚育", "地域"]);
    for (const hit of hits) expect(hit.suggestion.startsWith("平替：")).toBe(true);
    expect(complianceBadge(hits).ok).toBe(false);
  });

  it("不误伤年限、不限表述和法定保障", () => {
    expect(scanText("本科及以上，3 年以上薪酬核算经验，工作城市为上海")).toEqual([]);
    expect(scanText("不限性别、不限年龄、不限婚育、不限地域")).toEqual([]);
    expect(scanText("熟悉生育保险与公积金衔接")).toEqual([]);
    expect(complianceBadge([]).text).toContain("底线自检");
  });
});

describe("相邻职级对比与导出", () => {
  const track = CLASSIC_TRACKS[0];
  const lower = materializeLevel(track, "L2", config);
  const upper = materializeLevel(track, "L3", config);
  const comparison = buildComparison(lower, upper);

  it("突出四条分水岭，并且达标分值上升", () => {
    expect(comparison.adjacent).toBe(true);
    expect(comparison.watersheds.map((item) => item.title)).toEqual([...WATERSHED_TITLES]);
    expect(comparison.upperTarget).toBeGreaterThan(comparison.lowerTarget);
    expect(comparison.lift).toBeGreaterThan(0);
    const poster = posterLines(lower, upper, comparison).join("\n");
    expect(poster).toContain("职级对比一页纸");
    expect(poster).toContain("高级薪酬专员");
    expect(poster).toContain("薪酬主管");
    for (const title of WATERSHED_TITLES) expect(poster).toContain(title);
    expect(buildComparison(materializeLevel(track, "L1", config), upper).adjacent).toBe(false);
  });

  it("岗位说明书包含门槛、加分项和职责", () => {
    const text = buildJdText(lower);
    expect(text).toContain("标准岗位说明书(JD)");
    expect(text).toContain("高级薪酬专员");
    expect(text).toContain("硬性门槛");
    expect(text).toContain("优先加分项");
    expect(text).toContain("职责占比合计 100%");
    expect(text).toContain(lower.duties[0].deliverable);
  });

  it("评分卡工作簿带权重公式和三档结论", () => {
    const formulas = scorecardFormulas(lower.competencies.length);
    expect(formulas.rowFormulas[0]).toContain("K4*D4/100");
    expect(formulas.totalFormula).toContain("SUM(L4:L9)");
    expect(formulas.conclusionFormula).toContain("匹配");
    expect(formulas.conclusionFormula).toContain("待观察");
    expect(formulas.conclusionFormula).toContain("差距过大");
    const book = buildScorecardWorkbook(lower, config);
    const sheet = book.Sheets["评分卡"];
    expect(sheet.L4.f).toBe(formulas.rowFormulas[0]);
    expect(sheet[formulas.totalCell].f).toBe(formulas.totalFormula);
    expect(sheet[formulas.conclusionCell].f).toBe(formulas.conclusionFormula);
    expect(book.Sheets["参数"].B1.v).toBe(3.8);
    expect(book.Sheets["参数"].B2.v).toBe(3.2);
    const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" });
    const again = XLSX.read(bytes, { type: "array" });
    expect(again.Sheets["评分卡"].L4.f).toContain("D4/100");
  });
});

describe("导入不截断文本和权重", () => {
  it("保留长文本和小数权重，并预览全部行", () => {
    const track = CLASSIC_TRACKS[0];
    const position = materializeLevel(track, "L2", config);
    const longText = `完整句子${"甲".repeat(2400)}结束`;
    position.value = longText;
    position.duties[0].weight = 12.5;
    position.duties[0].deliverable = longText;
    const sheets = positionsToSheets([position]);
    expect(sheets[1].rows).toHaveLength(position.duties.length + 1);
    expect(sheets[2].rows).toHaveLength(position.competencies.length + 1);
    const book = sheetsToWorkbook(sheets);
    const parsed = readWorkbook(XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
    const main = parsed.find((sheet) => sheet.name === "岗位主表");
    expect(main?.rows).toHaveLength(1);
    expect(main?.rows[0][6]).toBe(longText);
    const duty = parsed.find((sheet) => sheet.name === "职责明细");
    expect(duty?.rows).toHaveLength(position.duties.length);
    expect(duty?.rows[0][4]).toBe(longText);
    expect(parseWeight(String(duty?.rows[0][3]))).toBe(12.5);
    const mapping = autoMapping(parsed);
    const imported = importSheets(parsed, mapping, config.levels);
    expect(imported.error).toBeUndefined();
    expect(imported.positions[0].value).toBe(longText);
    expect(imported.positions[0].duties[0].deliverable).toBe(longText);
    expect(imported.positions[0].duties[0].weight).toBe(12.5);
    expect(imported.warnings.some((item) => item.includes("12.5") || item.includes("原值"))).toBe(true);
  });

  it("字符串形式的 12.50 不被收成整数", () => {
    expect(parseWeight("12.50")).toBe(12.5);
    expect(parseWeight("12.50%")).toBe(12.5);
    const book = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["序列名称", "职级编码", "岗位名称", "核心价值"],
      ["HR/人力序列", "P5", "高级薪酬专员", "甲".repeat(1800)],
    ]);
    const duty = XLSX.utils.aoa_to_sheet([
      ["序列名称", "职级编码", "职责名称", "占比", "交付物与产出标准"],
      ["HR/人力序列", "P5", "测算", "12.50", "乙".repeat(1800)],
    ]);
    duty.D2 = { t: "s", v: "12.50" };
    XLSX.utils.book_append_sheet(book, sheet, "岗位主表");
    XLSX.utils.book_append_sheet(book, duty, "职责明细");
    const parsed = readWorkbook(XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
    const row = parsed[1].rows[0];
    expect(row[3]).toBe("12.50");
    expect(row[4]).toBe("乙".repeat(1800));
    expect(parsed[0].rows[0][3].length).toBe(1800);
  });
});

describe("配置草稿", () => {
  it("放弃未生效修改会立刻回到已生效规则，而不是系统默认", () => {
    const effective = createDefaultConfig();
    effective.thresholds = { pass: 4.2, watch: 3.6 };
    effective.levels[1].code = "T5";
    const draft = createDefaultConfig();
    draft.thresholds = { pass: 4.8, watch: 4 };
    draft.levels[1].code = "草稿编码";
    const discarded = discardUnapplied({ effective, draft });
    expect(discarded.effective.thresholds.pass).toBe(4.2);
    expect(discarded.draft.thresholds.pass).toBe(4.2);
    expect(discarded.draft.levels[1].code).toBe("T5");
    expect(discarded.draft).not.toBe(discarded.effective);
    const restored = restoreDefaultDraft(discarded);
    expect(restored.draft.thresholds.pass).toBe(3.8);
    expect(restored.effective.thresholds.pass).toBe(4.2);
    const committed = commitDraft({ effective: restored.effective, draft: restored.draft });
    expect(committed.error).toBeUndefined();
    expect(committed.state.effective.thresholds.pass).toBe(3.8);
  });
});

describe("手册文案", () => {
  it("四个部分与按钮一致，且不出现其他主题的词", () => {
    expect(MANUAL_SECTIONS.map((section) => section.title)).toEqual([
      "3 步上手",
      "如何用 BARS 评分卡做面试与晋升答辩",
      "如何导入自家职级体系",
      "常见问题 FAQ",
    ]);
    const text = `${APP_TITLE}\n${GUIDE_BANNER}\n${TOP_ACTIONS.join(" ")}\n${JSON.stringify(MANUAL_SECTIONS)}`;
    expect(text).toContain("默认已载入经典岗位库");
    for (const action of TOP_ACTIONS) expect(text).toContain(action);
    expect(text).toContain("智能列映射");
    expect(text).toContain("📥 下载标准岗位库模板");
    expect(text).toContain("放弃未生效修改");
    expect(text).not.toContain("考勤");
    expect(text).not.toContain("调基");
    expect(text).not.toContain("架构");
    expect(text).not.toContain("localhost");
    expect(text).not.toMatch(/Agent|Workflow|Demo|Prompt|LLM/);
  });
});
