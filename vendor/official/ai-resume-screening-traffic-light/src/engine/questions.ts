import { formatMoney, formatYears } from "./dates";
import type {
  Diagnosis,
  GapFact,
  JobProfile,
  Resume,
  ScoreFacts,
  ScoringRules,
  StarQuestion,
} from "./types";
import { LIGHT_LABEL, type ScoreResult } from "./types";

function chronological(resume: Resume): Resume["stints"] {
  return [...resume.stints]
    .filter((stint) => !stint.unparsed)
    .sort((a, b) => a.start.localeCompare(b.start));
}

function lastStint(resume: Resume): Resume["stints"][number] | undefined {
  const list = chronological(resume);
  return list[list.length - 1];
}

export function buildAdvantage(resume: Resume, facts: ScoreFacts, job: JobProfile): string {
  const years = formatYears(facts.relevantYears);
  const domain = job.name.includes("销售") ? "客户与销售" : "薪酬绩效";
  if (
    facts.hitKeywords.length >= 4 &&
    facts.relevantYears >= job.minYears &&
    facts.hops <= 1 &&
    facts.maxGap <= 6
  ) {
    return `深耕${domain}约${years}年，能独立推进${facts.hitKeywords.slice(0, 3).join("、")}`;
  }
  if (facts.hitKeywords.length >= 2) {
    return `做过${facts.hitKeywords.slice(0, 2).join("、")}，相关经历约${years}年，仍有一项需要当面核实`;
  }
  const last = lastStint(resume);
  if (last) {
    return `最近任职${last.company}的${last.title}，与「${job.name}」的核心要求重叠较少`;
  }
  return "履历信息较少，建议先补齐经历再判断匹配度";
}

export function buildDiagnoses(
  resume: Resume,
  facts: ScoreFacts,
  job: JobProfile,
  rules: ScoringRules,
): Diagnosis[] {
  const list: Diagnosis[] = [];
  if (facts.vetoHits.length > 0) {
    list.push({
      level: "alert",
      title: `一票否决：命中「${facts.vetoHits.join("、")}」`,
      detail: "简历原文里出现了本公司设置的否决词，综合分已压到红灯线以下。",
      checkPoint: "先核对原文语境，确认不是误写。属实则停止推进，并在约面表中注明。",
    });
  }
  if (facts.hops > rules.hopMax) {
    const route = facts.transitions.map((item) => `${item.date} 加入${item.toCompany}`).join("；");
    list.push({
      level: "alert",
      title: `近${rules.hopYears}年更换 ${facts.hops} 次雇主`,
      detail: `已超过「${rules.hopYears}年内跳槽超过 ${rules.hopMax} 次标红」。路径：${route}。`,
      checkPoint: "逐段核对离职原因，询问是否有业绩、合规或劳动争议，并抽查一段上级评价。",
    });
  }
  const longest = longestGap(facts);
  if (longest && facts.maxGap > rules.gapMonths) {
    list.push({
      level: "alert",
      title: `空窗 ${longest.months} 个月`,
      detail: `${longest.fromEnd} 离开${longest.fromCompany}，${longest.toStart} 才到${longest.toCompany}。已超过「空窗超 ${rules.gapMonths} 个月标黄」。`,
      checkPoint: "请候选人说明这段时间的去向、是否可提供证明，以及技能有没有中断。",
    });
  }
  if (facts.salaryOverPct != null && facts.salaryOverPct > 0 && resume.expectedSalary != null) {
    list.push({
      level: "alert",
      title: `期望月薪超预算 ${Math.round(facts.salaryOverPct)}%`,
      detail: `期望 ${formatMoney(resume.expectedSalary)} 元/月，岗位预算上限 ${formatMoney(job.salaryMax)} 元/月。`,
      checkPoint: "确认口径是固定月薪还是含奖金，并询问可接受的带宽和下限。",
    });
  }
  if (facts.eduGap > 0) {
    list.push({
      level: "alert",
      title: "学历低于门槛",
      detail: `岗位要求${job.educationMin}及以上，候选人是${resume.education}。`,
      checkPoint: "核验毕业证书，并看是否有可替代的项目成果或职业资格。",
    });
  }
  if (facts.relevantYears <= 0) {
    list.push({
      level: "alert",
      title: "核心经验缺失",
      detail: `没有找到与「${job.name}」直接相关的任职，属于明显跨行。`,
      checkPoint: "请候选人指出最接近的一段工作，并判断是实操还是只了解概念。",
    });
  } else if (facts.yearsShort > 0) {
    list.push({
      level: "alert",
      title: "相关年限不足",
      detail: `相关经历约 ${formatYears(facts.relevantYears)} 年，岗位最低要求 ${formatYears(job.minYears)} 年。`,
      checkPoint: "核对每段是否全日制、是否独立负责，避免把协助工作算成完整年限。",
    });
  }
  if (facts.missedKeywords.length > 0 && facts.hitKeywords.length < job.mustKeywords.length) {
    list.push({
      level: "alert",
      title: "核心技能未覆盖完整",
      detail: `尚未在简历中看到：${facts.missedKeywords.join("、")}。`,
      checkPoint: "面试时请候选人举一个亲手做过的例子，而不是只复述概念。",
    });
  }
  if (list.length === 0) {
    const last = lastStint(resume);
    list.push({
      level: "info",
      title: "未触发稳定性红线与一票否决",
      detail: last
        ? `按当前规则，跳槽、空窗和否决词都未越线。最近一段是${last.company}的${last.title}。`
        : "按当前规则，跳槽、空窗和否决词都未越线。",
      checkPoint: "仍建议核验学历、最近一段的入离职时间与职级，并向原上级做背景核实。",
    });
  }
  return list;
}

function longestGap(facts: ScoreFacts): GapFact | null {
  if (facts.gaps.length === 0) return null;
  return facts.gaps.reduce((best, item) => (item.months > best.months ? item : best));
}

export function buildQuestions(
  resume: Resume,
  facts: ScoreFacts,
  job: JobProfile,
  rules: ScoringRules,
): StarQuestion[] {
  const list: StarQuestion[] = [];
  const last = lastStint(resume);
  if (facts.vetoHits.length > 0) {
    list.push({
      question: `简历中出现「${facts.vetoHits[0]}」。请说明当时的情境、您扮演的角色、您做了什么，以及后来如何收场。`,
      focus: "考察要点：是否回避关键事实。追问方向：有无书面结论、当时的上级是谁、现在是否仍有未了事项。",
    });
  }
  if (facts.hops > rules.hopMax && facts.transitions.length > 0) {
    const names = facts.transitions.map((item) => item.toCompany).join("、");
    const recent = facts.transitions[facts.transitions.length - 1];
    list.push({
      question: `您在近${rules.hopYears}年内更换了${facts.hops}次雇主，先后加入${names}。请用 STAR 说明最近一次加入${recent?.toCompany ?? ""}担任${recent?.toTitle ?? ""}时的情境、任务、行动和可核对的结果。`,
      focus: "考察要点：离职原因是否前后一致，有无业绩或合规问题。追问方向：哪一段交接不完整，哪一段可以联系原上级。",
    });
  }
  const gap = longestGap(facts);
  if (gap && facts.maxGap > rules.gapMonths) {
    list.push({
      question: `您在${gap.fromEnd}离开${gap.fromCompany}后，直到${gap.toStart}才加入${gap.toCompany}，空窗${gap.months}个月。请按 STAR 说明这段时间的情境、您给自己的安排、实际行动，以及如何证明它和「${job.name}」有关。`,
      focus: "考察要点：空窗是否可核验，技能有没有中断。追问方向：能否提供学习、项目或兼职证明，回到工作后第一件独立完成的事是什么。",
    });
  }
  if (facts.salaryOverPct != null && facts.salaryOverPct > 0 && resume.expectedSalary != null) {
    list.push({
      question: `您的期望月薪是 ${formatMoney(resume.expectedSalary)} 元，本岗位预算上限是 ${formatMoney(job.salaryMax)} 元，高出约 ${Math.round(facts.salaryOverPct)}%。请说明这个数字如何得出，以及如果带宽不能跟上，您的决策会是什么。`,
      focus: "考察要点：薪资口径是否含奖金、股票或补贴。追问方向：可接受的下限、到岗时间，以及过去一次谈薪的真实过程。",
    });
  }
  if (facts.eduGap > 0) {
    list.push({
      question: `岗位学历门槛是${job.educationMin}，您目前是${resume.education}。请举一段您用成果补上这个差距的经历，按情境、任务、行动和结果说明。`,
      focus: "考察要点：是否有可核对的作品或资格，而不是只强调学习意愿。追问方向：谁能证明这段成果，花了多久。",
    });
  }
  if (facts.relevantYears <= 0 && last) {
    list.push({
      question: `您最近在${last.company}担任${last.title}，和「${job.name}」的日常工作差异较大。请挑一件最能迁移的事，按 STAR 说明当时的情境、您的任务、动作和结果。`,
      focus: "考察要点：区分可迁移能力和仅停留在概念的了解。追问方向：如果入职，前 30 天需要补哪一块。",
    });
  } else if (facts.yearsShort > 0 && last) {
    list.push({
      question: `与「${job.name}」直接相关的经历大约 ${formatYears(facts.relevantYears)} 年，低于 ${formatYears(job.minYears)} 年的门槛。请用您在${last.company}的一段工作说明，您独立做过什么、结果如何被核对。`,
      focus: "考察要点：年限里有多少是独立负责。追问方向：协助和主导如何区分，有没有可以联系的业务方。",
    });
  }
  if (facts.missedKeywords.length > 0) {
    const missing = facts.missedKeywords[0] ?? "";
    list.push({
      question: `简历里还没有看到「${missing}」的实例。如果您做过，请按 STAR 讲清情境、任务、行动和结果；如果没做过，也请直接说明您会如何补上。`,
      focus: "考察要点：是亲手做过，还是只听过名词。追问方向：用过的数据、协作对象和复盘。",
    });
  }
  const stints = chronological(resume);
  const newest = stints[stints.length - 1];
  const previous = stints.length > 1 ? stints[stints.length - 2] : undefined;
  if (newest) {
    list.push({
      question: `请以您在${newest.company}担任${newest.title}（${newest.start}起）的一段经历为例，用 STAR 说明一个您亲自推动的目标、关键动作和可核对的结果。`,
      focus: "考察要点：贡献是否具体到本人。追问方向：如果重做一次会改什么，业务负责人是否认可。",
    });
  }
  if (previous) {
    list.push({
      question: `在${previous.company}担任${previous.title}期间，您曾和业务或同事意见不一致。请按 STAR 说明当时的情境、您的职责、如何推进，以及最后的结果。`,
      focus: "考察要点：协作和原则能否同时成立。追问方向：对方是谁，事后关系是否还能共事。",
    });
  } else if (newest) {
    list.push({
      question: `如果加入「${job.name}」，您会如何用前 90 天证明自己能接手？请结合在${newest.company}已经做过的事来谈，不要只讲计划。`,
      focus: "考察要点：计划是否落在真实经历上。追问方向：第一个月要核对的资料，以及需要谁配合。",
    });
  }
  if (newest) {
    list.push({
      question: `为什么现在考虑「${job.name}」，而不是继续留在${newest.company}做${newest.title}？请用一次真实选择说明您的判断。`,
      focus: "考察要点：动机是否稳定，是否与岗位日常匹配。追问方向：什么情况下会再次离开。",
    });
  }
  const unique: StarQuestion[] = [];
  list.forEach((item) => {
    if (!unique.some((have) => have.question === item.question)) unique.push(item);
  });
  return unique.slice(0, 3);
}

export function buildShareText(resume: Resume, result: ScoreResult, job: JobProfile, rules: ScoringRules): string {
  const risks = result.riskTags.map((tag) => tag.text).join("；") || "当前规则下未标出风险标签";
  const questions = result.questions
    .map((item, index) => `${index + 1}. ${item.question}\n考察要点与追问方向：${item.focus}`)
    .join("\n\n");
  const values = rules.valueQuestions.filter((item) => item.trim());
  const business = rules.businessQuestions.filter((item) => item.trim());
  const extra = [
    values.length ? `【价值观/文化匹配题】\n${values.map((item, index) => `${index + 1}. ${item}`).join("\n")}` : "",
    business.length ? `【业务深挖题】\n${business.map((item, index) => `${index + 1}. ${item}`).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return [
    `候选人：${resume.name}`,
    `应聘岗位：${job.name}`,
    `综合匹配分：${result.score}（${LIGHT_LABEL[result.light]}）`,
    `核心优势：${result.advantage}`,
    `风险点：${risks}`,
    "",
    "【专属追问】",
    questions,
    extra ? `\n${extra}` : "",
    "",
    "以上内容由本机规则生成，请面试官结合原始简历核对。",
  ]
    .filter((line) => line !== "")
    .join("\n");
}
