import { formatPct, formatYuan } from '../domain/format.ts'
import type { Dashboard } from '../domain/view.ts'

export function KpiRow({ view }: { view: Dashboard }) {
  const cards = [
    { id: 'cash', label: '候选人首年现金总包（稳拿落袋）', value: formatYuan(view.active.year1Cash), tone: 'navy' as const },
    { id: 'total', label: '候选人年化全口径总包（含首年归属股票/期权估值）', value: formatYuan(view.active.year1Total), tone: 'navy' as const },
    { id: 'cost', label: '公司真实年度总用工成本（含企业五险一金与签约奖摊销）', value: formatYuan(view.active.employerCost), tone: 'navy' as const },
    { id: 'light', label: '内部倒挂与宽带红绿灯', value: view.lightText, tone: view.lightTone },
  ]
  const toneClass = {
    navy: 'border-line bg-card text-navy',
    alert: 'border-alert bg-alert-soft text-alert',
    green: 'border-green bg-green-soft text-green',
    amber: 'border-amber bg-amber-soft text-amber',
  }
  return (
    <>
    <section aria-live="polite" className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <article key={card.id} data-testid={`kpi-${card.id}`} className={`rounded-xl border p-4 ${toneClass[card.tone]}`}>
          <h2 className="text-sm font-medium leading-6">{card.label}</h2>
          <p className="mt-2 text-2xl font-bold leading-snug tabular-nums">{card.value}</p>
        </article>
      ))}
    </section>
      <p className="text-sm leading-6">当前方案 CR（薪资渗透率）{formatPct(view.active.penetration, 1)}，按（月薪 − P25）÷（P90 − P25）计算。</p>
    </>
  )
}
