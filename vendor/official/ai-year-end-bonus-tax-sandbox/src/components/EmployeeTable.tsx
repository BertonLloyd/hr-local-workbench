import { useEffect, useRef, useState } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery.ts'
import { cx, formatNumber, formatSignedYuan, formatYuan } from '../lib/format.ts'
import { maskName } from '../lib/name.ts'
import {
  effectiveTaxable,
  isSoftDead,
  rowPlan,
  resolveBonusEdit,
  showsCrimsonPit,
  visiblePeople,
  type PersonRecord,
} from '../lib/payroll.ts'
import { disambiguateMasked } from '../lib/name.ts'
import type { TaxRules } from '../lib/rules.ts'
import { statusOf, STATUS_LABEL, type PitStatus, type PlanView } from '../lib/tax.ts'

interface EmployeeTableProps {
  people: PersonRecord[]
  applied: Record<string, PlanView>
  rules: TaxRules
  onBonus: (id: string, bonus: number) => void
  onLock: (id: string, locked: boolean) => void
}

function badgeOf(person: PersonRecord, rules: TaxRules): { text: string; className: string } {
  if (isSoftDead(person, rules)) {
    return { text: '低于阈值', className: 'bg-[#f6d4d4] text-crimson' }
  }
  const status: PitStatus = statusOf(person.bonus, effectiveTaxable(person, rules), rules)
  if (status === 'dead') return { text: STATUS_LABEL.dead, className: 'bg-crimson text-white' }
  if (status === 'merge') return { text: STATUS_LABEL.merge, className: 'bg-merge text-white' }
  return { text: STATUS_LABEL.safe, className: 'bg-jade text-white' }
}

function BonusInput({
  person,
  onBonus,
  onEditing,
}: {
  person: PersonRecord
  onBonus: (id: string, bonus: number) => void
  onEditing: (id: string | null) => void
}) {
  const [text, setText] = useState(formatNumber(person.bonus))
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) setText(formatNumber(person.bonus))
  }, [person.bonus])

  return (
    <input
      aria-label={`${maskName(person.name)}的拟发年终奖`}
      inputMode="decimal"
      disabled={person.locked}
      className="w-[7.6rem] rounded-lg border border-line bg-white px-2 py-1.5 text-right text-[16px] font-semibold tabular-nums text-navy disabled:bg-[#f3f0ea]"
      value={text}
      onFocus={() => {
        focused.current = true
        onEditing(person.id)
        setText(String(person.bonus))
      }}
      onBlur={() => {
        if (!focused.current) return
        focused.current = false
        const next = resolveBonusEdit('blur', text, person.bonus)
        onBonus(person.id, next.bonus)
        setText(formatNumber(next.bonus))
        onEditing(null)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          const next = resolveBonusEdit('escape', text, person.bonus)
          focused.current = false
          setText(formatNumber(next.bonus))
          onEditing(null)
          event.currentTarget.blur()
          return
        }
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      onChange={(event) => setText(event.target.value)}
    />
  )
}

function incomeLine(person: PersonRecord, rules: TaxRules): string {
  const salary = `月薪 ${formatNumber(person.monthlySalary)} 元`
  if (rules.mode === 'precise') {
    if (person.annualGross === null) return `${salary} · 缺少年应发工资，暂用预估`
    return `${salary} · 测算应纳税所得额 ${formatNumber(effectiveTaxable(person, rules))} 元`
  }
  return `${salary} · 综合所得预估 ${formatNumber(person.annualTaxableIncome)} 元`
}

export function EmployeeTable({ people, applied, rules, onBonus, onLock }: EmployeeTableProps) {
  const [onlyPit, setOnlyPit] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const wide = useMediaQuery('(min-width: 900px)')
  const ordered = visiblePeople(people, onlyPit, editingId, rules)
  const labels = new Map(people.map((person, index) => [person.id, disambiguateMasked(people.map((item) => item.name))[index]]))
  const dead = people.filter((person) => showsCrimsonPit(person, rules)).length
  const merge = people.filter(
    (person) => !person.locked && statusOf(person.bonus, effectiveTaxable(person, rules), rules) === 'merge',
  ).length

  return (
    <section className="rounded-2xl border border-line bg-card p-3 shadow-[0_8px_24px_rgba(30,58,95,0.04)]">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-bold text-navy">员工年终奖明细</h2>
          <p className="mt-1 text-[12px] text-mist">
            共 {people.length} 人 · 踩盲区 {dead} 人 · 建议合并计税 {merge} 人
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-[13px] font-medium text-navy">
          <input
            type="checkbox"
            className="size-4 accent-crimson"
            checked={onlyPit}
            onChange={(event) => setOnlyPit(event.target.checked)}
          />
          仅看踩坑员工
        </label>
      </div>

      {ordered.length === 0 ? (
        <p className="mt-4 rounded-xl bg-paper px-3 py-6 text-center text-[14px] text-mist">
          {onlyPit ? '当前没有踩坑员工。' : '名单是空的。'}
        </p>
      ) : wide ? (
        <div className="mt-3 overflow-x-auto">
          <table className="keep-words w-max min-w-full border-collapse text-left text-[13px]">
            <thead className="text-[12px] text-mist">
              <tr>
                <th className="whole px-2 py-2 font-medium">姓名</th>
                <th className="whole px-2 py-2 font-medium">部门</th>
                <th className="whole px-2 py-2 font-medium">岗位</th>
                <th className="whole px-2 py-2 font-medium">拟发年终奖</th>
                <th className="whole px-2 py-2 font-medium">状态</th>
                <th className="whole px-2 py-2 font-medium">原税后到手</th>
                <th className="whole px-2 py-2 font-medium">优化建议</th>
                <th className="whole px-2 py-2 font-medium">优化后多到手</th>
                <th className="whole px-2 py-2 font-medium">锁定</th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((person) => {
                const plan = rowPlan(person, applied[person.id], rules)
                const badge = badgeOf(person, rules)
                return (
                  <tr
                    key={person.id}
                    className={cx(
                      'border-t border-line align-top',
                      badge.text === '踩盲区' && 'bg-[#fff6f5]',
                      badge.text === '建议合并计税' && 'bg-[#f4f8fb]',
                    )}
                  >
                    <td className="px-2 py-3 font-semibold text-navy">
                      {labels.get(person.id) ?? maskName(person.name)}
                      <span className="mt-1 block text-[12px] font-normal text-mist">{incomeLine(person, rules)}</span>
                    </td>
                    <td className="whole px-2 py-3">{person.department}</td>
                    <td className="whole px-2 py-3">{person.role}</td>
                    <td className="px-2 py-3">
                      <BonusInput person={person} onBonus={onBonus} onEditing={setEditingId} />
                    </td>
                    <td className="px-2 py-3">
                      <span className={cx('whole inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-semibold', badge.className)}>
                        {badge.text}
                      </span>
                    </td>
                    <td className="px-2 py-3 tabular-nums">{formatYuan(plan.takeHomeBefore)}</td>
                    <td className="px-2 py-3 leading-snug">{plan.advice}</td>
                    <td className={cx('px-2 py-3 font-bold tabular-nums', plan.extraTakeHome > 0 ? 'text-jade' : 'text-mist')}>
                      {formatSignedYuan(plan.extraTakeHome)}
                    </td>
                    <td className="w-36 px-2 py-3">
                      <label className="flex items-start gap-1 text-[12px] leading-snug">
                        <input
                          type="checkbox"
                          checked={person.locked}
                          onChange={(event) => onLock(person.id, event.target.checked)}
                        />
                        🔒 锁定金额（特批不参与一键调优）
                      </label>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {ordered.map((person) => {
            const plan = rowPlan(person, applied[person.id], rules)
            const badge = badgeOf(person, rules)
            return (
              <article
                key={person.id}
                className={cx(
                  'rounded-2xl border p-3',
                  badge.text === '踩盲区' && 'border-crimson/40 bg-[#fff6f5]',
                  badge.text === '建议合并计税' && 'border-merge/30 bg-[#f4f8fb]',
                  badge.text === '安全' && 'border-line bg-white',
                  badge.text === '低于阈值' && 'border-[#f0c9c9] bg-white',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[18px] font-bold text-navy">{labels.get(person.id) ?? maskName(person.name)}</p>
                    <p className="text-[13px] text-mist">
                      {person.department} · {person.role}
                    </p>
                    <p className="mt-1 text-[12px] text-mist">{incomeLine(person, rules)}</p>
                  </div>
                  <span className={cx('shrink-0 rounded-full px-2 py-1 text-[12px] font-semibold', badge.className)}>
                    {badge.text}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="text-[12px] text-mist">
                    拟发年终奖
                    <span className="mt-1 block">
                      <BonusInput person={person} onBonus={onBonus} onEditing={setEditingId} />
                    </span>
                  </label>
                  <div>
                    <p className="text-[12px] text-mist">原税后到手</p>
                    <p className="mt-1 text-[18px] font-bold tabular-nums text-navy">{formatYuan(plan.takeHomeBefore)}</p>
                  </div>
                </div>
                <p className="mt-3 text-[12px] text-mist">优化建议</p>
                <p className="mt-1 text-[14px] leading-snug text-navy">{plan.advice}</p>
                <p className="mt-3 text-[12px] text-mist">优化后多到手</p>
                <p className={cx('text-[22px] font-bold tabular-nums', plan.extraTakeHome > 0 ? 'text-jade' : 'text-mist')}>
                  {formatSignedYuan(plan.extraTakeHome)}
                </p>
                <label className="mt-3 flex items-start gap-2 text-[13px] leading-snug text-navy">
                  <input
                    type="checkbox"
                    className="mt-1 size-4"
                    checked={person.locked}
                    onChange={(event) => onLock(person.id, event.target.checked)}
                  />
                  🔒 锁定金额（特批不参与一键调优）
                </label>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
