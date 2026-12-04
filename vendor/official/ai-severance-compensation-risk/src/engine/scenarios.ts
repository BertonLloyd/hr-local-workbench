import type { ScenarioId } from "./types";

export type EvidenceRole = "required" | "one_of" | "plus" | "union";

export interface EvidenceDef {
  id: string;
  label: string;
  role: EvidenceRole;
  group?: string;
  groupLabel?: string;
  remedy: string;
}

export interface ScenarioDef {
  id: ScenarioId;
  label: string;
  law: string;
  summary: string;
  /** zero：合法时不支付经济补偿；n：支付 N；art40：支付 N，未提前 30 日书面通知再加代通知金。 */
  lawful: "zero" | "n" | "art40";
  /** 单方解除需要考虑「通知工会」红线。经济性裁员的说明程序已单列，不再重复计一次。 */
  union: boolean;
  evidence: EvidenceDef[];
}

export const SCENARIOS: ScenarioDef[] = [
  {
    id: "probation",
    label: "试用期不符合录用条件",
    law: "《劳动合同法》第三十九条第一项",
    summary: "证据链完整时不支付经济补偿，也不自动加代通知金。缺任何一项必备材料，按违法解除 2N 评估。",
    lawful: "zero",
    union: true,
    evidence: [
      {
        id: "offer_conditions",
        label: "录用条件确认书（员工签字）",
        role: "required",
        remedy: "补齐员工签字的录用条件确认书，写明岗位、考核标准和不符合即解除。",
      },
      {
        id: "probation_assessment",
        label: "试用期考核不合格记录",
        role: "required",
        remedy: "保留考核表、事实说明和评分依据，证明不符合已经告知的录用条件。",
      },
      {
        id: "dismissal_notice",
        label: "解除通知及送达回证",
        role: "required",
        remedy: "书面解除通知送达本人，保留签收、快递底单或见证材料。",
      },
      {
        id: "union_notice",
        label: "事先将解除理由通知工会",
        role: "union",
        remedy: "单方解除前把理由通知工会；没有工会的，通知到职工代表或全体职工并留痕。",
      },
    ],
  },
  {
    id: "misconduct",
    label: "严重违反规章制度（严重违纪）",
    law: "《劳动合同法》第三十九条第二项",
    summary: "制度依据、员工签收和违纪事实缺一项，就按违法解除 2N。此项属于过失性解除，法定特殊保护一般不能单独阻止。",
    lawful: "zero",
    union: true,
    evidence: [
      {
        id: "rules_democratic",
        label: "规章制度已经民主程序并公示",
        role: "required",
        remedy: "补齐职代会或全体讨论、平等协商记录，以及公示证据。",
      },
      {
        id: "rules_receipt",
        label: "员工签收或培训记录",
        role: "required",
        remedy: "让员工签收制度，或保留培训签到、邮件阅读记录。没有签收，严重违纪往往站不住。",
      },
      {
        id: "misconduct_facts",
        label: "违纪事实证据",
        role: "required",
        remedy: "固定时间、行为、损失和调查笔录，证明已经达到规章制度里的「严重」程度。",
      },
      {
        id: "dismissal_notice",
        label: "解除通知及送达回证",
        role: "required",
        remedy: "书面解除通知送达本人并保留回证。",
      },
      {
        id: "union_notice",
        label: "事先将解除理由通知工会",
        role: "union",
        remedy: "解除前通知工会并保留工会意见；工会不回复的，也要保留已通知的证据。",
      },
    ],
  },
  {
    id: "incompetent",
    label: "不能胜任工作",
    law: "《劳动合同法》第四十条第二项",
    summary: "必须先证明不能胜任，再培训或调岗，之后仍不能胜任。培训和调岗都跳过，按 2N。程序走完后，没提前 30 日书面通知才加代通知金。",
    lawful: "art40",
    union: true,
    evidence: [
      {
        id: "job_standard",
        label: "岗位职责与考核标准（已签收或公示）",
        role: "required",
        remedy: "补签岗位说明书和考核标准，标准要在考核前让员工知道。",
      },
      {
        id: "first_assessment",
        label: "不能胜任的首次考核记录",
        role: "required",
        remedy: "保留第一次考核不合格的记录，不能只用上级口头评价。",
      },
      {
        id: "training",
        label: "培训记录",
        role: "one_of",
        group: "improve",
        groupLabel: "培训或调岗（两项都没有就是跳步辞退）",
        remedy: "补做培训并留签到和内容；如果不培训，就必须有真实调岗记录。两项都没有，属于跳步辞退。",
      },
      {
        id: "transfer",
        label: "调岗记录",
        role: "one_of",
        group: "improve",
        groupLabel: "培训或调岗（两项都没有就是跳步辞退）",
        remedy: "安排与员工能力相适应的岗位并书面确认；只口头说调岗、没有记录，不能代替这一步。",
      },
      {
        id: "second_assessment",
        label: "培训或调岗后仍不能胜任的考核",
        role: "required",
        remedy: "培训或调岗之后再考核一次，证明仍然不能胜任，才能进入解除。",
      },
      {
        id: "dismissal_notice",
        label: "解除通知及送达回证",
        role: "required",
        remedy: "书面解除通知送达本人并保留回证。",
      },
      {
        id: "notice_30",
        label: "已提前 30 日书面通知",
        role: "plus",
        remedy: "要么提前 30 日书面通知，要么在成本中计入一个月代通知金。不勾选不会单独变成 2N。",
      },
      {
        id: "union_notice",
        label: "事先将解除理由通知工会",
        role: "union",
        remedy: "单方解除前通知工会。",
      },
    ],
  },
  {
    id: "medical",
    label: "医疗期满不能从事工作",
    law: "《劳动合同法》第四十条第一项",
    summary: "医疗期满后，要证明不能从事原工作，也不能从事另行安排的工作。缺协商和安排记录，按 2N。未提前 30 日书面通知则加代通知金。需核查医疗补助费。本工具不自动计算补助金额。",
    lawful: "art40",
    union: true,
    evidence: [
      {
        id: "medical_expired",
        label: "医疗期已满的证明",
        role: "required",
        remedy: "按当地规定核算医疗期，保留病休材料和期满日期。",
      },
      {
        id: "cannot_original",
        label: "不能从事原工作的证明",
        role: "required",
        remedy: "用岗位要求和复工意见说明不能回原岗位，不要只写「身体不好」。",
      },
      {
        id: "reassignment",
        label: "另行安排工作后仍不能从事的记录",
        role: "required",
        remedy: "另行安排工作并保留员工仍不能从事的记录。没有这一步，按程序缺失升为 2N。",
      },
      {
        id: "dismissal_notice",
        label: "解除通知及送达回证",
        role: "required",
        remedy: "书面解除通知送达本人并保留回证。",
      },
      {
        id: "notice_30",
        label: "已提前 30 日书面通知",
        role: "plus",
        remedy: "未提前 30 日书面通知的，额外支付一个月上月实发工资，该金额不按三倍社平封顶。",
      },
      {
        id: "union_notice",
        label: "事先将解除理由通知工会",
        role: "union",
        remedy: "单方解除前通知工会。",
      },
    ],
  },
  {
    id: "objective",
    label: "客观情况发生重大变化",
    law: "《劳动合同法》第四十条第三项",
    summary: "要有客观变化的证据，并且协商变更劳动合同未达成协议。缺协商或程序，按 2N。未提前 30 日书面通知则加代通知金。",
    lawful: "art40",
    union: true,
    evidence: [
      {
        id: "objective_fact",
        label: "客观情况重大变化的证据",
        role: "required",
        remedy: "固定部门撤销、业务关闭、搬迁等客观事实，主观觉得岗位不需要通常不够。",
      },
      {
        id: "consultation",
        label: "协商变更劳动合同的记录",
        role: "required",
        remedy: "就变更岗位、地点或待遇进行协商并留书面记录。没有协商，按程序缺失升为 2N。",
      },
      {
        id: "consult_fail",
        label: "未能就变更达成协议的证明",
        role: "required",
        remedy: "保留协商不成的纪要或员工拒绝变更的回复。",
      },
      {
        id: "dismissal_notice",
        label: "解除通知及送达回证",
        role: "required",
        remedy: "书面解除通知送达本人并保留回证。",
      },
      {
        id: "notice_30",
        label: "已提前 30 日书面通知",
        role: "plus",
        remedy: "未提前 30 日书面通知的，支付一个月代通知金，不按三倍社平封顶。",
      },
      {
        id: "union_notice",
        label: "事先将解除理由通知工会",
        role: "union",
        remedy: "单方解除前通知工会。",
      },
    ],
  },
  {
    id: "layoff",
    label: "经济性裁员",
    law: "《劳动合同法》第四十一条",
    summary: "说明情况、听取意见、向劳动行政部门报告，缺一项程序按 2N。按本工具口径，未提前 30 日书面通知劳动者本人时另加代通知金。",
    lawful: "art40",
    union: false,
    evidence: [
      {
        id: "layoff_plan",
        label: "裁员方案",
        role: "required",
        remedy: "形成书面裁员方案，写明人数、名单标准和实施时间。",
      },
      {
        id: "explain_30",
        label: "提前三十日向工会或全体职工说明情况",
        role: "required",
        remedy: "提前三十日说明情况。这一步缺失，按程序缺失升为 2N。",
      },
      {
        id: "opinions",
        label: "听取工会或职工意见的记录",
        role: "required",
        remedy: "听取意见并保留记录。只发通知、不听取意见，程序不完整。",
      },
      {
        id: "labor_report",
        label: "向劳动行政部门报告的材料",
        role: "required",
        remedy: "向劳动行政部门报告并保留报送回执。未报告按程序缺失升为 2N。",
      },
      {
        id: "priority",
        label: "优先留用人员排查记录",
        role: "required",
        remedy: "排查更长工龄、困难家庭和唯一就业者等优先留用情形。",
      },
      {
        id: "dismissal_notice",
        label: "解除通知及送达回证",
        role: "required",
        remedy: "个别送达解除或终止通知并保留回证。",
      },
      {
        id: "notice_30",
        label: "已提前 30 日书面通知劳动者本人",
        role: "plus",
        remedy: "未提前 30 日书面通知本人的，按本工具口径计入一个月代通知金，不按三倍社平封顶。",
      },
    ],
  },
  {
    id: "mutual",
    label: "协商一致解除（公司提出）",
    law: "《劳动合同法》第三十六条、第四十六条",
    summary: "公司提出且协议签字，支付经济补偿 N，不自动加代通知金。没有签字协议，不能按协商一致，按违法解除 2N 评估。",
    lawful: "n",
    union: false,
    evidence: [
      {
        id: "agreement",
        label: "协商解除协议（员工本人签字）",
        role: "required",
        remedy: "签署协商解除协议，写明补偿金额、支付时间和双方权利义务。没有签字，不要按 N 对外承诺已经谈成。",
      },
    ],
  },
  {
    id: "resign",
    label: "员工主动辞职",
    law: "《劳动合同法》第三十七条",
    summary: "员工本人辞职的，公司不支付经济补偿。这和「到期公司不续签要支付 N」不是同一件事。没有辞职信，主动辞职可能不被采信。",
    lawful: "zero",
    union: false,
    evidence: [
      {
        id: "resignation",
        label: "员工本人签字的辞职信",
        role: "required",
        remedy: "保留员工本人签字的辞职信和收到日期。说不清是谁提出的，存在被认定公司违法解除的风险。",
      },
    ],
  },
  {
    id: "non_renewal",
    label: "劳动合同到期公司不续签",
    law: "《劳动合同法》第四十四条、第四十六条",
    summary: "合同到期且公司不续签，支付经济补偿 N，不加代通知金。这和员工主动辞职的 0 不是同一结果。证明不了到期终止的，按 2N。",
    lawful: "n",
    union: false,
    evidence: [
      {
        id: "expiry",
        label: "劳动合同到期日证据",
        role: "required",
        remedy: "核对合同到期日。没到期就结束的，不能按到期终止。",
      },
      {
        id: "nonrenew_notice",
        label: "公司不续签的书面通知",
        role: "required",
        remedy: "在到期前书面通知不续签并保留送达。维持或提高条件续签、员工自己不签的，另当别论，本项按公司不续签评估。",
      },
    ],
  },
];

export const SCENARIO_MAP: Record<ScenarioId, ScenarioDef> = SCENARIOS.reduce(
  (map, scenario) => {
    map[scenario.id] = scenario;
    return map;
  },
  {} as Record<ScenarioId, ScenarioDef>,
);

export function blankEvidence(scenarioId: ScenarioId): Record<string, boolean> {
  const evidence: Record<string, boolean> = {};
  for (const item of SCENARIO_MAP[scenarioId].evidence) evidence[item.id] = false;
  return evidence;
}

export function isScenarioId(value: string): value is ScenarioId {
  return Object.prototype.hasOwnProperty.call(SCENARIO_MAP, value);
}
