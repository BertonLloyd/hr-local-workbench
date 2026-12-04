import { formatNumber, formatYuan } from '../lib/format.ts'
import type { Summary } from '../lib/payroll.ts'
import { worstCaseSentence } from '../lib/tax.ts'

export function KpiCards({ summary, realized }: { summary: Summary; realized: boolean }) {
  const worst = worstCaseSentence(summary.worst)
  return (
    <section className="grid grid-cols-2 gap-2.5 min-[900px]:grid-cols-4 min-[900px]:gap-4" aria-label="测算结果">
      <article className="flex flex-col rounded-2xl border border-line bg-card p-3 shadow-[0_8px_24px_rgba(30,58,95,0.05)]">
        <p className="text-[12px] font-medium text-mist">拟发年终奖总额</p>
        <p className="mt-2 text-[26px] font-bold leading-none tracking-tight text-navy min-[900px]:text-[32px]">
          {formatYuan(summary.totalBonus)}
        </p>
        <p className="mt-2 text-[12px] text-mist">共 {summary.headcount} 人</p>
      </article>

      <article
        className={
          summary.deadCount > 0
            ? 'col-span-2 flex flex-col rounded-2xl border border-[#f0c9c9] bg-[#fff6f5] p-3 shadow-[0_8px_24px_rgba(217,67,67,0.08)] min-[900px]:col-span-1'
            : 'col-span-2 flex flex-col rounded-2xl border border-[#c9e6d8] bg-[#f3faf6] p-3 min-[900px]:col-span-1'
        }
      >
        <p className={summary.deadCount > 0 ? 'text-[12px] font-medium text-crimson' : 'text-[12px] font-medium text-jade'}>
          落入个税盲区人数
        </p>
        <p className={`mt-1 font-bold leading-none ${summary.deadCount > 0 ? 'text-crimson' : 'text-jade'}`}>
          <span className="text-[42px]">
            {formatNumber(summary.deadCount)}
          </span>
          <span className="ml-1 text-[14px]">人</span>
        </p>
        {summary.deadCount > 0 ? (
          <p className="badge-pit mt-2 inline-flex w-fit whitespace-nowrap rounded-full bg-crimson px-2.5 py-1 text-[13px] font-semibold text-white">
            发现 {summary.deadCount} 人落入个税盲区！
          </p>
        ) : summary.softCount > 0 ? (
          <p className="mt-2 text-[13px] font-semibold leading-snug text-crimson">
            另有 {summary.softCount} 人仍在盲区内，损失低于容忍阈值
          </p>
        ) : (
          <p className="mt-2 inline-flex w-fit rounded-full bg-jade/10 px-2 py-1 text-[12px] font-semibold text-jade">
            当前没有员工落在盲区
          </p>
        )}
        {summary.lockedInZoneCount > 0 ? (
          <p className="mt-2 text-[12px] leading-snug text-mist">其中 {summary.lockedInZoneCount} 人已锁定，未参与本次调优</p>
        ) : null}
        {summary.softCount > 0 && summary.deadCount > 0 ? (
          <p className="mt-1 text-[12px] leading-snug text-mist">另有 {summary.softCount} 人低于容忍阈值</p>
        ) : null}
      </article>

      <article
        className={
          summary.wasted > 0
            ? 'flex flex-col rounded-2xl border border-[#f0c9c9] bg-[#fff8f7] p-3'
            : 'flex flex-col rounded-2xl border border-line bg-card p-3'
        }
      >
        <p className="text-[12px] font-medium text-mist">盲区无效多缴税额</p>
        <p className={`mt-2 text-[26px] font-bold leading-none tracking-tight min-[900px]:text-[32px] ${summary.wasted > 0 ? 'text-crimson' : 'text-navy'}`}>
          {formatYuan(summary.wasted)}
        </p>
        <p className="mt-3 text-[12px] font-medium text-mist">最多单人少到手</p>
        <p className="mt-1 text-[13px] font-semibold leading-snug text-navy">
          {summary.worst ? worst : summary.softCount > 0 ? `另有 ${summary.softCount} 人仍在盲区内，损失低于容忍阈值` : worst}
        </p>
      </article>

      <article className="flex flex-col rounded-2xl border border-[#c9e6d8] bg-[#f3faf6] p-3">
        <p className="text-[12px] font-medium text-jade">一键优化可省总税额</p>
        <p className="mt-2 text-[26px] font-bold leading-none tracking-tight text-jade min-[900px]:text-[32px]">
          {formatYuan(summary.taxSaved)}
        </p>
        <p className="mt-3 text-[12px] font-medium text-jade">员工合计多到手金额</p>
        <p className="mt-1 text-[22px] font-bold leading-none text-jade">
          {formatYuan(summary.extraTakeHome)}
        </p>
        <p className="mt-2 text-[12px] leading-snug text-mist">
          {realized ? '已按建议落实' : '按当前名单测算'}
          {summary.lockedCount > 0 ? '，已锁定人员未计入' : ''}
        </p>
      </article>
    </section>
  )
}
