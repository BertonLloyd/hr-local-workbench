import { useEffect, useState } from 'react'
import { parseMoney } from '../lib/money.ts'
import {
  DEFAULT_RULES,
  DISCLAIMER,
  RULES_PERIOD_NOTE,
  type AnnualBracket,
  type MonthlyBracket,
  type TaxRules,
  type ZoneConfig,
} from '../lib/rules.ts'
import { recomputeDeadZones } from '../lib/tax.ts'

interface RulesDrawerProps {
  open: boolean
  rules: TaxRules
  onClose: () => void
  onChange: (rules: TaxRules) => void
  onExportRules: () => void
  onImportRules: () => void
}

function Field({
  label,
  value,
  onCommit,
  allowEmpty = false,
}: {
  label: string
  value: number | null
  onCommit: (value: number | null) => void
  allowEmpty?: boolean
}) {
  return <FieldInput key={`${label}:${value ?? 'empty'}`} label={label} value={value} onCommit={onCommit} allowEmpty={allowEmpty} />
}

function FieldInput({
  label,
  value,
  onCommit,
  allowEmpty = false,
}: {
  label: string
  value: number | null
  onCommit: (value: number | null) => void
  allowEmpty?: boolean
}) {
  const [text, setText] = useState(value === null ? '' : String(value))
  return (
    <label className="block text-[12px] text-mist">
      {label}
      <input
        aria-label={label}
        inputMode="decimal"
        className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-2 text-[15px] font-semibold text-navy"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          if (text.trim() === '' && allowEmpty) {
            onCommit(null)
            return
          }
          const parsed = parseMoney(text)
          const next = parsed === null ? (allowEmpty ? null : 0) : parsed
          onCommit(next)
          setText(next === null ? '' : String(next))
        }}
      />
    </label>
  )
}

function PercentField({ label, value, onCommit }: { label: string; value: number; onCommit: (rate: number) => void }) {
  const shown = Math.round(value * 10000) / 100
  return <PercentInput key={`${label}:${shown}`} label={label} shown={shown} onCommit={onCommit} />
}

function PercentInput({ label, shown, onCommit }: { label: string; shown: number; onCommit: (rate: number) => void }) {
  const [text, setText] = useState(String(shown))
  return (
    <label className="block text-[12px] text-mist">
      {label}
      <input
        aria-label={label}
        inputMode="decimal"
        className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-2 text-[15px] font-semibold text-navy"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const parsed = parseMoney(text)
          const percent = parsed === null ? shown : parsed
          onCommit(percent / 100)
          setText(String(percent))
        }}
      />
    </label>
  )
}

export function RulesDrawer({ open, rules, onClose, onChange, onExportRules, onImportRules }: RulesDrawerProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const patchSeparate = (index: number, patch: Partial<MonthlyBracket>) => {
    const separateBrackets = rules.separateBrackets.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item))
    onChange({
      ...rules,
      separateBrackets,
      deadZones: recomputeDeadZones(separateBrackets),
    })
  }
  const patchAnnual = (index: number, patch: Partial<AnnualBracket>) => {
    onChange({
      ...rules,
      annualBrackets: rules.annualBrackets.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    })
  }
  const patchZone = (index: number, patch: Partial<ZoneConfig>) => {
    onChange({
      ...rules,
      deadZones: rules.deadZones.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex bg-navy/45 min-[900px]:items-center min-[900px]:justify-center min-[900px]:p-6">
      <button type="button" className="absolute inset-0" aria-label="关闭规则配置" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-title"
        className="relative flex h-full w-full max-w-[760px] flex-col overflow-hidden bg-paper shadow-2xl min-[900px]:h-[min(760px,92vh)] min-[900px]:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 id="rules-title" className="text-[20px] font-bold text-navy">⚙️ 规则配置</h2>
          <button type="button" className="rounded-lg bg-navy px-3 py-2 text-[14px] font-semibold text-white" onClick={onClose}>
            完成
          </button>
        </div>
        <div className="space-y-5 overflow-y-auto px-4 py-4">
          <section>
            <h3 className="text-[15px] font-bold text-navy">计税方式</h3>
            <div className="mt-2 grid gap-2">
              <label className="rounded-xl border border-line bg-white p-3 text-[14px] leading-relaxed">
                <span className="flex items-center gap-2 font-semibold">
                  <input
                    type="radio"
                    name="tax-mode"
                    checked={rules.mode === 'quick'}
                    onChange={() => onChange({ ...rules, mode: 'quick' })}
                  />
                  快捷模式
                </span>
                <span className="mt-1 block text-[13px] text-mist">
                  直接使用每名员工的年度剩余应纳税所得额预估（可以为负数），比较单独计税和并入综合所得。
                </span>
              </label>
              <label className="rounded-xl border border-line bg-white p-3 text-[14px] leading-relaxed">
                <span className="flex items-center gap-2 font-semibold">
                  <input
                    type="radio"
                    name="tax-mode"
                    checked={rules.mode === 'precise'}
                    onChange={() => onChange({ ...rules, mode: 'precise' })}
                  />
                  精确模式
                </span>
                <span className="mt-1 block text-[13px] text-mist">
                  年度剩余应纳税所得额 = 年应发工资 − 基本减除费用 − 年度个人社保公积金 − 专项附加扣除。已预缴税额不改变两种方式的差额，只用于估算汇算清缴应补退。
                </span>
              </label>
            </div>
            <div className="mt-3 max-w-[220px]">
              <Field
                label="基本减除费用（元）"
                value={rules.basicDeduction}
                onCommit={(value) => onChange({ ...rules, basicDeduction: value ?? 60000 })}
              />
            </div>
          </section>

          <section>
            <h3 className="text-[15px] font-bold text-navy">超临界点零头处理方案</h3>
            <p className="mt-1 text-[13px] text-mist">选中的方案会写进优化建议。名称可以改成你们公司的口径。</p>
            <div className="mt-2 space-y-2">
              {rules.excessOptions.map((option) => (
                <div key={option.id} className="flex items-center gap-2 rounded-xl border border-line bg-white p-2">
                  <input
                    type="radio"
                    name="excess-option"
                    aria-label={option.label}
                    checked={rules.excessOptionId === option.id}
                    onChange={() => onChange({ ...rules, excessOptionId: option.id })}
                  />
                  <input
                    aria-label={`${option.label}的名称`}
                    className="w-full rounded-lg border border-line px-2 py-2 text-[15px] text-navy"
                    value={option.label}
                    onChange={(event) =>
                      onChange({
                        ...rules,
                        excessOptions: rules.excessOptions.map((item) =>
                          item.id === option.id ? { ...item, label: event.target.value } : item,
                        ),
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="grid gap-3 min-[900px]:grid-cols-2">
            <Field
              label="公司年终奖总预算红线（元，留空表示不设）"
              value={rules.budgetLimit}
              allowEmpty
              onCommit={(value) => onChange({ ...rules, budgetLimit: value })}
            />
            <Field
              label="个税盲区容忍阈值（元）"
              value={rules.deadZoneTolerance}
              onCommit={(value) => onChange({ ...rules, deadZoneTolerance: Math.max(0, value ?? 0) })}
            />
          </section>
          <p className="text-[12px] leading-relaxed text-mist">
            拟发总额超过红线时，页面顶部会出现红色提醒。少到手金额低于容忍阈值的员工仍会标出，但不计入红色预警，也不会被一键调优改掉。
          </p>

          <section>
            <h3 className="text-[15px] font-bold text-navy">单独计税月度税率</h3>
            <p className="mt-1 text-[12px] leading-relaxed text-mist">{RULES_PERIOD_NOTE}上限含本数，恰好落在上限用本档。</p>
            <div className="mt-2 space-y-2">
              {rules.separateBrackets.map((bracket, index) => (
                <div key={`sep-${index}`} className="grid grid-cols-3 gap-2 rounded-xl bg-white p-2">
                  {index === rules.separateBrackets.length - 1 ? (
                    <p className="self-end pb-2 text-[14px] font-semibold text-navy">以上</p>
                  ) : (
                    <Field
                      label="月度上限"
                      value={bracket.maxMonthly}
                      onCommit={(value) => patchSeparate(index, { maxMonthly: value })}
                    />
                  )}
                  <PercentField label="税率（%）" value={bracket.rate} onCommit={(rate) => patchSeparate(index, { rate })} />
                  <Field
                    label="速算扣除"
                    value={bracket.quickDeduction}
                    onCommit={(value) => patchSeparate(index, { quickDeduction: value ?? 0 })}
                  />
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-[15px] font-bold text-navy">综合所得年度税率</h3>
            <div className="mt-2 space-y-2">
              {rules.annualBrackets.map((bracket, index) => (
                <div key={`year-${index}`} className="grid grid-cols-3 gap-2 rounded-xl bg-white p-2">
                  {index === rules.annualBrackets.length - 1 ? (
                    <p className="self-end pb-2 text-[14px] font-semibold text-navy">以上</p>
                  ) : (
                    <Field
                      label="全年上限"
                      value={bracket.maxIncome}
                      onCommit={(value) => patchAnnual(index, { maxIncome: value })}
                    />
                  )}
                  <PercentField label="税率（%）" value={bracket.rate} onCommit={(rate) => patchAnnual(index, { rate })} />
                  <Field
                    label="速算扣除"
                    value={bracket.quickDeduction}
                    onCommit={(value) => patchAnnual(index, { quickDeduction: value ?? 0 })}
                  />
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-[15px] font-bold text-navy">个税盲区区间</h3>
            <p className="mt-1 text-[12px] leading-relaxed text-mist">改上面的月度税率或速算扣除数后，临界点和上界会按税额公式自动重算。</p>
            <div className="mt-2 space-y-2">
              {rules.deadZones.map((zone, index) => (
                <div key={`zone-${index}`} className="grid grid-cols-3 gap-2 rounded-xl bg-white p-2">
                  <Field label={`第${index + 1}档下限`} value={zone.min} onCommit={(value) => patchZone(index, { min: value ?? zone.min })} />
                  <Field label={`第${index + 1}档上限`} value={zone.max} onCommit={(value) => patchZone(index, { max: value ?? zone.max })} />
                  <Field
                    label="安全临界点"
                    value={zone.threshold}
                    onCommit={(value) => patchZone(index, { threshold: value ?? zone.threshold })}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-3">
            <h3 className="text-[15px] font-bold text-navy">把规则交给同事</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-mist">
              导出规则文件后发给同事，或拷到另一台电脑再导入。工资表不在这个文件里。
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className="rounded-xl bg-navy py-2 text-[14px] font-semibold text-white" onClick={onExportRules}>
                导出规则文件
              </button>
              <button
                type="button"
                className="rounded-xl border border-navy/20 py-2 text-[14px] font-semibold text-navy"
                onClick={onImportRules}
              >
                导入规则文件
              </button>
            </div>
          </section>
          <p className="rounded-xl bg-[#fff6f5] px-3 py-3 text-[13px] font-medium leading-relaxed text-crimson">{DISCLAIMER}</p>
          <button
            type="button"
            className="w-full rounded-xl border border-navy/20 bg-white py-3 text-[15px] font-semibold text-navy"
            onClick={() => onChange(structuredClone(DEFAULT_RULES))}
          >
            恢复现行标准
          </button>
        </div>
      </div>
    </div>
  )
}
