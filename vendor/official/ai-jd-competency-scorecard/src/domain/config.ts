import type { AppConfig, CultureItem, LevelId } from "./types";
import { LEVEL_IDS } from "./types";

export const CONFIG_VERSION = 1 as const;

function culture(
  id: string,
  name: string,
  definition: string,
  s1: string,
  s3: string,
  s5: string,
  question: string,
  probes: string,
): CultureItem {
  return { id, name, definition, s1, s3, s5, question, probes, enabled: false };
}

export function createDefaultConfig(): AppConfig {
  return {
    version: CONFIG_VERSION,
    levels: [
      { id: "L1", ladderName: "初阶执行层（专员）", code: "P4" },
      { id: "L2", ladderName: "独立负责层（高级专员）", code: "P5" },
      { id: "L3", ladderName: "团队骨干/带人层（主管）", code: "P6" },
      { id: "L4", ladderName: "模块负责层（经理）", code: "P7" },
    ],
    thresholds: { pass: 3.8, watch: 3.2 },
    useCultureForGeneral: false,
    cultures: [
      culture(
        "culture-result",
        "客户与结果导向",
        "对承诺过的业务结果负责，用数字说明完成情况和取舍。",
        "只强调态度和忙碌，说不出自己负责的数字，延误后把原因推给别人。",
        "按约定节点交付，能说明目标、实际数字和差距原因，延误当天同步。",
        "提前暴露风险，给出两套可执行取舍，最终结果达到或超过承诺，并留下可复用的方法。",
        "请讲一次你对一个有明确数字的目标负责、中途出现偏差的经历。",
        "追问目标值、你亲自改过的动作、最终数字，以及你如何让相关人接受取舍。",
      ),
      culture(
        "culture-collab",
        "协同共创",
        "把需要一起完成的事拉到同一张表上，对结论和动作负责。",
        "信息要不到就停住，会上只表态，会后没有负责人和日期。",
        "提前约到相关负责人，纪要写明结论、负责人和完成日期，并跟踪到关闭。",
        "在立场不同时仍促成一份共同口径，对方部门愿意按这份口径执行。",
        "请讲一次你推动两个以上部门对同一件事达成一致的经历。",
        "追问分歧是什么、你准备了什么事实、谁拍板、会后哪条动作真的完成了。",
      ),
      culture(
        "culture-integrity",
        "诚信合规",
        "在规则和数据上不走捷径，发现风险先停下再上报。",
        "为了赶上节点改口径、补不存在的依据，或把敏感信息转给无关的人。",
        "按规定的权限和流程处理，发现例外时停下并提交有权决定的人。",
        "提前识别规则冲突，给出既能完成业务又不突破底线的做法，并推动规则补上漏洞。",
        "请讲一次你发现做法可能违规或数据不可信、因而停下或升级的经历。",
        "追问你看到的具体证据、你拒绝或改写了什么、最终业务是否仍按合规方式完成。",
      ),
      culture(
        "culture-ownership",
        "担当成长",
        "接住职责边界内的问题，并把方法教给下一次会遇到它的人。",
        "问题来了先等待指示，重复错误不复盘，也不告诉协作伙伴风险。",
        "在自己的职责内把问题处理完，复盘写出原因和下一回的改法。",
        "主动接过模糊地带的问题，处理完成后把清单交给团队，同类问题不再只靠你本人。",
        "请讲一次职责边界不清、但你仍然把结果交付出去的经历。",
        "追问当时谁没接、你具体做了哪些动作、结果如何、你留下了什么给别人用。",
      ),
    ],
  };
}

export type ConfigDraftState = {
  effective: AppConfig;
  draft: AppConfig;
};

export function cloneConfig(config: AppConfig): AppConfig {
  return structuredClone(config);
}

export function discardUnapplied(state: ConfigDraftState): ConfigDraftState {
  return { effective: state.effective, draft: cloneConfig(state.effective) };
}

export function restoreDefaultDraft(state: ConfigDraftState): ConfigDraftState {
  return { effective: state.effective, draft: createDefaultConfig() };
}

export function commitDraft(state: ConfigDraftState): { state: ConfigDraftState; error?: string } {
  const checked = validateConfig(state.draft);
  if (checked.error || !checked.config) return { state, error: checked.error };
  return { state: { effective: checked.config, draft: cloneConfig(checked.config) } };
}

export function validateConfig(input: AppConfig): { config?: AppConfig; error?: string } {
  if (!input || input.version !== 1) return { error: "配置版本无法识别。" };
  if (!Array.isArray(input.levels) || input.levels.length !== 4) return { error: "职级阶梯需要正好 4 档。" };
  const ids = input.levels.map((level) => level.id);
  if (ids.join(",") !== LEVEL_IDS.join(",")) return { error: "职级顺序必须保持四档阶梯。" };
  for (const level of input.levels) {
    if (!level.ladderName.trim() || !level.code.trim()) return { error: "每一档的职级名称和编码都不能为空。" };
  }
  const pass = Number(input.thresholds?.pass);
  const watch = Number(input.thresholds?.watch);
  if (!Number.isFinite(pass) || !Number.isFinite(watch)) return { error: "分数线必须是数字。" };
  if (pass > 5 || watch < 0) return { error: "分数线需在 0 到 5 分之间。" };
  if (!(pass > watch)) return { error: "建议通过分数线必须高于待观察分数线。" };
  const cultures = (input.cultures ?? []).map((item) => ({
    ...item,
    name: item.name ?? "",
    definition: item.definition ?? "",
    s1: item.s1 ?? "",
    s3: item.s3 ?? "",
    s5: item.s5 ?? "",
    question: item.question ?? "",
    probes: item.probes ?? "",
    enabled: Boolean(item.enabled),
    id: item.id || `culture-${Math.random().toString(36).slice(2, 8)}`,
  }));
  return {
    config: {
      version: 1,
      levels: input.levels.map((level) => ({
        id: level.id as LevelId,
        ladderName: level.ladderName.trim(),
        code: level.code.trim(),
      })),
      thresholds: { pass, watch },
      useCultureForGeneral: Boolean(input.useCultureForGeneral),
      cultures,
    },
  };
}
