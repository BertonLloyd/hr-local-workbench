import { formatYuan } from '../lib/format.ts'
import { excessLabel, type TaxRules } from '../lib/rules.ts'
import type { Summary } from '../lib/payroll.ts'

interface ActionBarProps {
  summary: Summary
  rules: TaxRules
  canRun: boolean
  realized: boolean
  onOptimize: () => void
  onReset: () => void
}

export function ActionBar({ summary, rules, canRun, realized, onOptimize, onReset }: ActionBarProps) {
  const handling = excessLabel(rules)
  const budget = formatYuan(summary.budgetSaved)
  const extra = formatYuan(summary.extraTakeHome)
  let hint = `把落在盲区的年终奖调到临界点，超出部分建议${handling}；单独计税更贵的员工改为并入综合所得。`
  if (realized && !canRun) {
    hint =
      summary.budgetSaved > 0
        ? `已按建议调整。公司年终奖预算少发 ${budget}，建议${handling}；员工合计多到手 ${extra}。`
        : `已按建议调整计税方式。员工合计多到手 ${extra}。`
  } else if (summary.budgetSaved > 0) {
    hint += `按当前名单，公司可少发年终奖 ${budget}。`
  } else if (summary.extraTakeHome > 0) {
    hint += `公司发放总额不必下调，节税来自计税方式调整，员工合计多到手 ${extra}。`
  }
  if (summary.lockedCount > 0) hint += `已锁定 ${summary.lockedCount} 人保持原金额。`
  if (rules.deadZoneTolerance > 0) hint += `少到手低于 ${formatYuan(rules.deadZoneTolerance)} 的盲区只作提示，不自动下调。`

  return (
    <section className="rounded-2xl border border-line bg-card p-3 shadow-[0_8px_24px_rgba(30,58,95,0.04)]">
      <div className="grid grid-cols-[1.4fr_0.8fr] gap-2 min-[900px]:flex">
        <button
          type="button"
          className="rounded-xl bg-navy px-4 py-3 text-[16px] font-bold text-white shadow-[0_8px_20px_rgba(30,58,95,0.25)] disabled:cursor-not-allowed disabled:opacity-45"
          onClick={onOptimize}
          disabled={!canRun}
        >
          ⚡ 一键避坑调优
        </button>
        <button
          type="button"
          className="rounded-xl border border-navy/20 bg-white px-4 py-3 text-[16px] font-bold text-navy"
          onClick={onReset}
        >
          重置原方案
        </button>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-mist" aria-live="polite">
        {hint}
      </p>
    </section>
  )
}
