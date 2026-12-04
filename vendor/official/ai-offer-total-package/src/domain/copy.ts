import type { CompanyMode, ExitMultiple, SchemeId, VestId } from './types.ts'

export const UI = {
  title: 'AI 岗位定薪与 Offer 总包测算器',
  loadCase: '加载高反差谈薪案例',
  importTeam: '导入团队薪资基准',
  manual: '📖 使用手册',
  rules: '⚙️ 规则配置',
  apply: '应用规则',
  abandon: '放弃未生效修改',
  reset: '恢复默认',
  exportRules: '导出规则 JSON',
  importRules: '导入规则 JSON',
  mapTitle: '智能列映射',
  confirmImport: '确认导入',
  downloadTemplate: '下载导入模板',
  close: '关闭',
  dismiss: '知道了',
  setActive: '设为当前方案',
  current: '当前方案',
  candidateScript: '给候选人的 4 年总包价值说明话术',
  bossSummary: '给老板的定薪审批摘要',
} as const

export const MODE_OPTIONS: { id: CompanyMode; label: string }[] = [
  { id: 'traditional', label: '传统/成长型企业' },
  { id: 'listed', label: '上市公司(含RSU)' },
  { id: 'startup', label: '初创公司(含期权)' },
]

export const SCHEME_META: Record<SchemeId, { name: string; blurb: string }> = {
  A: {
    name: '方案 A · 稳健高现金版',
    blurb: '月薪贴近候选人期望，适合急招/抗风险型候选人',
  },
  B: {
    name: '方案 B · 现金+签约奖防倒挂版',
    blurb: '压低固定月薪避免老员工倒挂，用一次性签约奖补齐首年总包',
  },
  C: {
    name: '方案 C · 高股权高杠杆版',
    blurb: '降低固定成本，拉高 4 年 RSU/期权长期绑定核心骨干',
  },
}

export const VEST_OPTIONS: { id: VestId; label: string }[] = [
  { id: 'even', label: '4年匀速(25/25/25/25)' },
  { id: 'back', label: '前低后高(15/25/30/30)' },
  { id: 'cliff', label: '1年悬崖+按季归属' },
  { id: 'custom', label: '自定义 4 年比例' },
]

export const EXIT_OPTIONS: { id: ExitMultiple; label: string }[] = [
  { id: 0.5, label: '0.5x 保底' },
  { id: 1, label: '1x 持平' },
  { id: 3, label: '3x 稳健' },
  { id: 5, label: '5x 上市' },
]

export const PRICE_OPTIONS = [
  { id: -0.3, label: '-30%' },
  { id: 0, label: '基准' },
  { id: 0.3, label: '+30%' },
  { id: 0.5, label: '+50%' },
] as const

export const CASH_WARNING = '现金偏低，谈薪易被候选人因‘画大饼’拒 Offer'
export const HEALTH_TEXT = '✅ 落入 P50–P75 健康区'

export function triggerText(count: number): string {
  return `⚠️ 触发 ${count} 人倒挂`
}

export function inversionBanner(count: number, maxGapText: string): string {
  return `⚠️ 将导致团队 ${count} 名同岗老员工薪资倒挂（最高倒挂 ¥${maxGapText}/月）！建议改用签约奖或股权补齐差额`
}

export const MANUAL_TABS = ['3步上手', '上市公司 RSU 与初创期权参数怎么填', '防倒挂谈薪思路', '常见问题 FAQ'] as const

export const GUIDE_TEXT = `默认已载入演示案例 1（上市公司挖高级研发专家）。三张底牌、四张指标和左右两张图用的是同一套结果。要换例子，点「${UI.loadCase}」。要导入同岗月薪，点「${UI.importTeam}」，下一步打开「${UI.mapTitle}」，预览列出全部行。五险一金、汇率、宽带和现金占比红线在「${UI.rules}」里改，只有点「${UI.apply}」才生效。草稿不想留下，点「${UI.abandon}」会立刻回到当前已生效规则。说明在「${UI.manual}」。`

export interface ManualBlock {
  type: 'p' | 'q'
  text: string
  answer?: string
}

export const MANUAL: { label: (typeof MANUAL_TABS)[number]; blocks: ManualBlock[] }[] = [
  {
    label: '3步上手',
    blocks: [
      { type: 'p', text: '用 Chrome 或 Edge 双击打开这一个页面即可。计算在本机完成，不需要登录。默认已载入演示案例 1。' },
      { type: 'p', text: '先看顶部四张指标和朱红或翡翠绿结论，再看方案 A、方案 B、方案 C。点「设为当前方案」后，左右两张图一起换成这一套。' },
      { type: 'p', text: `标题旁边切换「传统/成长型企业」「上市公司(含RSU)」「初创公司(含期权)」。要换整套例子，点「${UI.loadCase}」。同事月薪点「${UI.importTeam}」。` },
    ],
  },
  {
    label: '上市公司 RSU 与初创期权参数怎么填',
    blocks: [
      { type: 'p', text: '切到「上市公司(含RSU)」后，在方案卡上切换「授予股数」或「总授予价值」，用来填限制性股票(RSU)。总授予价值按所选币种折成人民币后直接归属，不再乘股价。例如总授予价值 800,000 元人民币、基准股价、4年匀速(25/25/25/25)，第 1 年股权是 200,000 元，与 20,000 股乘 40 元相同。' },
      { type: 'p', text: '归属曲线用「4年匀速(25/25/25/25)」「前低后高(15/25/30/30)」「1年悬崖+按季归属」或自定义 4 年比例。1 年悬崖是满一年先归属 25%，其后按季归属，按年看仍是每年 25%。' },
      { type: 'p', text: '股价情景可以一键拖到 -30%、基准、+30%、+50%。4 年可变现总包会按这个股价立刻重算。' },
      { type: 'p', text: '切到「初创公司(含期权)」后，填写授予股数、占股比例、行权价、最新轮次估值和行权等待期(Cliff)。等待期填 1 时，第 1 年仍按曲线归属；填 2 则第 1 年股权为 0，漏掉的比例补进第 2 年。稀释比例建议看 20%–40%，滑杆可以拖到 0%–80%。退出倍数只用「0.5x 保底」「1x 持平」「3x 稳健」「5x 上市」。净收益会先扣除行权成本。' },
    ],
  },
  {
    label: '防倒挂谈薪思路',
    blocks: [
      { type: 'p', text: '倒挂按同岗月薪比较：拟定月薪高于某位同岗同事，就计 1 人。最高倒挂是这些差额里最大的一笔，按月显示。其他职级不计入。' },
      { type: 'p', text: '若拟定月薪超过同岗最高薪或 P75，顶部会出现朱红预警，并建议改用签约奖或股权补齐差额。方案 B 的做法是压低固定月薪，用一次性签约奖把首年现金总包补齐。' },
      { type: 'p', text: 'CR 值是薪资渗透率，等于（拟定月薪 − P25）÷（P90 − P25）。月薪落在 P50 到 P75 之间、且没有倒挂时，红绿灯为翡翠绿。' },
      { type: 'p', text: `现金占比红线默认 60%。暖琥珀提示「${CASH_WARNING}」只在「初创公司(含期权)」里、并且首年现金占比低于红线时出现。上市公司方案即使股权较高，也不出现这句。` },
      { type: 'p', text: `「${UI.rules}」里的修改先是草稿。点「${UI.apply}」后才改变指标。若宽带基准表有与当前职级同名的一行，会把 P25 到 P90 写入主界面并重算；没有同名职级就保持手填值，并写明原因。点「${UI.abandon}」会立刻把草稿恢复成当前已生效规则。同岗模板和宽带模板都可以直接下载，不必先选一份已有文件。` },
    ],
  },
  {
    label: '常见问题 FAQ',
    blocks: [
      {
        type: 'q',
        text: '首年现金总包和年化全口径总包差在哪里？',
        answer: '首年现金总包是月薪乘发放月数、加上津贴、年终奖和当年签约奖，属于稳拿落袋。年化全口径总包在此之上加上第 1 年归属的股票或期权估值。',
      },
      {
        type: 'q',
        text: '公司真实年度总用工成本怎么算？',
        answer: '等于首年现金总包，加上月薪乘 12 再乘五险一金综合附加比例。签约奖按当年计入的部分摊进现金总包：一次发放算在第 1 年，分 2 年则每年一半。',
      },
      {
        type: 'q',
        text: '为什么方案 A 会倒挂，方案 B 却不会？',
        answer: '倒挂看的是固定月薪，不看签约奖和股权。把月薪从期望值降到同岗区间内，再用签约奖补齐首年现金，人数就会变成 0。',
      },
      {
        type: 'q',
        text: '股价或退出倍数变了，现金会变吗？',
        answer: '不会。情景只改变股票或期权的估值。左右两张图和年化全口径总包会跟着变，首年现金总包不变。',
      },
      {
        type: 'q',
        text: '导入时预览为什么要列出每一行？',
        answer: '避免合法月薪在导入前被截短或只显示前几行。逗号、小数和「万」都按完整数字读入。认不出的格子会保留原始内容。',
      },
      {
        type: 'q',
        text: '这些数字会离开这台电脑吗？',
        answer: '不会。岗位、方案、同岗月薪和规则保存在这台电脑的浏览器里。换电脑前可以导出规则 JSON 或测算表。',
      },
      {
        type: 'q',
        text: '结果可以直接写进录用通知吗？',
        answer: '不能。它用于内部定薪和谈薪准备，不构成录用承诺、税务意见或法律意见。对外文本以审批后的书面约定为准。',
      },
    ],
  },
]

export function collectCopyText(): string {
  return [
    GUIDE_TEXT,
    CASH_WARNING,
    HEALTH_TEXT,
    ...Object.values(UI),
    ...MODE_OPTIONS.map((item) => item.label),
    ...Object.values(SCHEME_META).flatMap((item) => [item.name, item.blurb]),
    ...VEST_OPTIONS.map((item) => item.label),
    ...EXIT_OPTIONS.map((item) => item.label),
    ...MANUAL.flatMap((tab) => [tab.label, ...tab.blocks.flatMap((block) => [block.text, block.answer ?? ''])]),
  ].join('\n')
}
