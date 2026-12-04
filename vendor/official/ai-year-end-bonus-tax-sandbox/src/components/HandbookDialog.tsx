import { useState } from 'react'

const TABS = ['3步上手', '模板与字段说明', '自定义本公司规则', '常见问题 FAQ'] as const
type Tab = (typeof TABS)[number]

interface HandbookDialogProps {
  onClose: () => void
  onOpenRules: () => void
  onDownloadTemplate: () => void
  onExportRules: () => void
  onImportRules: () => void
}

const COLUMNS: Array<{ name: string; need: string; example: string }> = [
  { name: '姓名', need: '必须填', example: '张三' },
  { name: '拟发年终奖', need: '必须填', example: '36500' },
  { name: '部门', need: '建议填', example: '销售部' },
  { name: '岗位', need: '建议填', example: '销售经理' },
  { name: '月薪', need: '建议填', example: '25000' },
  { name: '年度剩余应纳税所得额预估', need: '快捷测算建议填，可以为负', example: '-4000' },
  { name: '年应发工资', need: '精确测算时填写', example: '300000' },
  { name: '年度个人社保公积金', need: '精确测算时填写', example: '36000' },
  { name: '专项附加扣除', need: '精确测算时填合计', example: '24000' },
  { name: '子女教育、继续教育、住房贷款利息、住房租金、赡养老人、婴幼儿照护、个人养老金', need: '精确测算时可选，用来代替上面的合计', example: '12000' },
  { name: '年度已预缴个税', need: '可选，用来估算汇算清缴补退', example: '8000' },
]

export function HandbookDialog({
  onClose,
  onOpenRules,
  onDownloadTemplate,
  onExportRules,
  onImportRules,
}: HandbookDialogProps) {
  const [tab, setTab] = useState<Tab>('3步上手')

  return (
    <div className="fixed inset-0 z-[60] flex bg-navy/45 min-[900px]:items-center min-[900px]:justify-center min-[900px]:p-6">
      <button type="button" className="absolute inset-0" aria-label="关闭使用手册" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="handbook-title"
        className="relative flex h-full w-full max-w-[980px] flex-col overflow-hidden bg-paper shadow-2xl min-[900px]:h-[min(760px,92vh)] min-[900px]:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id="handbook-title" className="text-[18px] font-bold text-navy min-[900px]:text-[22px]">3 分钟极速上手手册</h2>
          <button type="button" className="rounded-lg bg-navy px-3 py-2 text-[14px] font-semibold text-white" onClick={onClose}>
            知道了
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1 border-b border-line px-3 py-2 min-[900px]:flex" role="tablist" aria-label="手册章节">
          {TABS.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={item === tab}
              className={
                item === tab
                  ? 'rounded-full bg-navy px-3 py-1.5 text-[13px] font-semibold text-white'
                  : 'rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-navy'
              }
              onClick={() => setTab(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="overflow-y-auto px-4 py-4">
          {tab === '3步上手' ? <Steps onDownloadTemplate={onDownloadTemplate} /> : null}
          {tab === '模板与字段说明' ? <Fields onDownloadTemplate={onDownloadTemplate} /> : null}
          {tab === '自定义本公司规则' ? (
            <RulesHelp onOpenRules={onOpenRules} onExportRules={onExportRules} onImportRules={onImportRules} />
          ) : null}
          {tab === '常见问题 FAQ' ? <Faq /> : null}
        </div>
      </div>
    </div>
  )
}

function Steps({ onDownloadTemplate }: { onDownloadTemplate: () => void }) {
  return (
    <div className="grid gap-3 min-[900px]:grid-cols-3">
      <article className="rounded-2xl border border-line bg-white p-4">
        <p className="text-[13px] font-semibold text-jade">第一步</p>
        <h3 className="mt-1 text-[16px] font-bold text-navy">加载演示数据</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-navy">
          打开页面就能看到 25 位虚构同事，用来熟悉红字盲区和绿色多到手。想看更大的练习名单，点顶部「加载100人演示数据」。这些人都是编出来的，不会连到任何公司系统。
        </p>
      </article>
      <article className="rounded-2xl border border-line bg-white p-4">
        <p className="text-[13px] font-semibold text-jade">第二步</p>
        <h3 className="mt-1 text-[16px] font-bold text-navy">下载模板并上传</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-navy">
          先下载标准工资表，删掉示例行，填入本公司数据，再点「导入Excel工资表」。导入后会先请您核对每一列对应哪一项，确认后才测算。表头不必逐字相同，例如「年终奖」和「拟发年终奖」会自动对上。
        </p>
        <button
          type="button"
          className="mt-3 rounded-xl bg-navy px-3 py-2 text-[14px] font-semibold text-white"
          onClick={onDownloadTemplate}
        >
          下载标准工资表
        </button>
      </article>
      <article className="rounded-2xl border border-line bg-white p-4">
        <p className="text-[13px] font-semibold text-jade">第三步</p>
        <h3 className="mt-1 text-[16px] font-bold text-navy">导出结果或带走规则</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-navy">
          核对无误后，点「导出优化后方案」，得到一份可交给薪酬同事的表格。如果改过本公司的红线、税率或零头处理方式，到「⚙️ 规则配置」导出规则文件，同事导入后就能用同一套口径。
        </p>
      </article>
    </div>
  )
}

function Fields({ onDownloadTemplate }: { onDownloadTemplate: () => void }) {
  return (
    <div>
      <p className="text-[14px] leading-relaxed text-navy">
        金额只写数字。不要写「元」「万」或货币符号。负数直接用减号，例如 -16000。不要把文字写进金额列。
      </p>
      <div className="mt-3 hidden min-[900px]:block">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-line text-mist">
              <th className="py-2 pr-3 font-medium">列名</th>
              <th className="py-2 pr-3 font-medium">是否必填</th>
              <th className="py-2 font-medium">填写示例</th>
            </tr>
          </thead>
          <tbody>
            {COLUMNS.map((column) => (
              <tr key={column.name} className="border-b border-line align-top">
                <td className="py-2 pr-3 font-semibold text-navy">{column.name}</td>
                <td className="py-2 pr-3">{column.need}</td>
                <td className="py-2 tabular-nums">{column.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 space-y-2 min-[900px]:hidden">
        {COLUMNS.map((column) => (
          <article key={column.name} className="rounded-xl border border-line bg-white p-3">
            <p className="text-[14px] font-semibold text-navy">{column.name}</p>
            <p className="mt-1 text-[13px] text-mist">{column.need}</p>
            <p className="mt-1 text-[13px] tabular-nums text-navy">示例：{column.example}</p>
          </article>
        ))}
      </div>
      <button
        type="button"
        className="mt-4 rounded-xl border border-navy/20 bg-white px-3 py-2 text-[14px] font-semibold text-navy"
        onClick={onDownloadTemplate}
      >
        下载标准工资表
      </button>
    </div>
  )
}

function RulesHelp({
  onOpenRules,
  onExportRules,
  onImportRules,
}: {
  onOpenRules: () => void
  onExportRules: () => void
  onImportRules: () => void
}) {
  return (
    <div className="grid gap-3 min-[900px]:grid-cols-2">
      <article className="rounded-2xl border border-line bg-white p-4 text-[14px] leading-relaxed text-navy">
        <h3 className="text-[16px] font-bold">打开「⚙️ 规则配置」</h3>
        <p className="mt-2">在这里改本公司口径，改完会留在这台电脑的浏览器里，下次打开还在。</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>预算红线：拟发总额超了，页面顶部会亮红字。</li>
          <li>税率和盲区区间：默认是执行到 2027 年底的现行标准，改错了可以恢复。</li>
          <li>计税方式：快捷模式用表里的应纳税所得额预估；精确模式按年应发工资扣掉基本减除、社保公积金和专项附加。</li>
          <li>零头处理：超出临界点的部分，写成转入次月薪资、拆入季度奖金或折算弹性福利，名称也能改。</li>
          <li>盲区容忍阈值：少到手金额太小的人只提示，不自动改奖金。</li>
        </ul>
        <button type="button" className="mt-3 rounded-xl bg-navy px-3 py-2 text-[14px] font-semibold text-white" onClick={onOpenRules}>
          去改规则
        </button>
      </article>
      <article className="rounded-2xl border border-line bg-white p-4 text-[14px] leading-relaxed text-navy">
        <h3 className="text-[16px] font-bold">把规则交给同事</h3>
        <p className="mt-2">
          导出一个规则文件（文件名以 .json 结尾）。同事打开同一个页面，导入这个文件，红线、税率和零头处理方式就对齐了。换电脑时也是这两步。
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="rounded-xl bg-navy px-3 py-2 text-[14px] font-semibold text-white" onClick={onExportRules}>
            导出规则文件
          </button>
          <button
            type="button"
            className="rounded-xl border border-navy/20 bg-white px-3 py-2 text-[14px] font-semibold text-navy"
            onClick={onImportRules}
          >
            导入规则文件
          </button>
        </div>
      </article>
    </div>
  )
}

function Faq() {
  const items = [
    {
      q: '工资表会上传服务器吗？（纯本地计算，断网可用）',
      a: '不会。名单不会离开这台电脑，断网也能打开和测算。请不要把真实工资发到公开场合。',
    },
    {
      q: '导入提示格式不对怎么办？',
      a: '请用下载的标准工资表。金额列只留数字，姓名和拟发年终奖不能空着。表头请放在前几行，不要插很多空行。若仍读不出来，看看是不是把说明文字留在了金额列。',
    },
    {
      q: '换电脑怎么迁移配置？',
      a: '在「⚙️ 规则配置」或本手册里导出规则文件，拷到新电脑，打开同一页面后再导入。工资表请单独保存，它不会写进规则文件。',
    },
    {
      q: '为什么有的人标红？',
      a: '年终奖落在计税盲区时，多发一截可能反而少到手。红色是提醒，一键避坑调优会把奖金调回安全临界点。',
    },
    {
      q: '锁定之后，一键调优还会改这个人吗？',
      a: '不会。锁定表示这笔金额已经特批，调优会跳过。点「重置原方案」会回到本次加载时的奖金，并取消锁定。',
    },
  ]
  return (
    <div className="grid gap-3 min-[900px]:grid-cols-2">
      {items.map((item) => (
        <article key={item.q} className="rounded-2xl border border-line bg-white p-4">
          <h3 className="text-[15px] font-bold text-navy">{item.q}</h3>
          <p className="mt-2 text-[14px] leading-relaxed text-navy">{item.a}</p>
        </article>
      ))}
    </div>
  )
}
