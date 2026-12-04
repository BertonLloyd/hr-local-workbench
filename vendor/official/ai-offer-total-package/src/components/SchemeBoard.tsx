import type { SchemeMetrics } from '../domain/calc.ts'
import { CASH_WARNING, EXIT_OPTIONS, SCHEME_META, UI, VEST_OPTIONS, triggerText } from '../domain/copy.ts'
import { HEALTH_TEXT } from '../domain/copy.ts'
import { formatPct, formatYuan } from '../domain/format.ts'
import type { CompanyMode, SchemeInput } from '../domain/types.ts'
import { Button, NumberField, SelectField } from './ui.tsx'

export function SchemeBoard({
  mode,
  schemes,
  metrics,
  activeId,
  onActive,
  onChange,
  onScript,
  onBoss,
}: {
  mode: CompanyMode
  schemes: SchemeInput[]
  metrics: SchemeMetrics[]
  activeId: SchemeInput['id']
  onActive: (id: SchemeInput['id']) => void
  onChange: (id: SchemeInput['id'], patch: Partial<SchemeInput>) => void
  onScript: (id: SchemeInput['id']) => void
  onBoss: (id: SchemeInput['id']) => void
}) {
  return (
    <section className="grid gap-3 lg:grid-cols-3">
      {schemes.map((scheme) => {
        const current = metrics.find((item) => item.id === scheme.id)
        if (!current) return null
        const meta = SCHEME_META[scheme.id]
        const active = scheme.id === activeId
        const light = current.inversionCount > 0 ? triggerText(current.inversionCount) : current.inHealthZone ? HEALTH_TEXT : ''
        return (
          <article key={scheme.id} className={active ? 'rounded-xl border-2 border-navy bg-card p-3' : 'rounded-xl border border-line bg-card p-3'}>
            <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-base font-semibold leading-6">{meta.name}</h2>
              {active ? (
                <span className="whitespace-nowrap rounded-full bg-navy px-2 py-1 text-xs text-white">{UI.current}</span>
              ) : (
                <Button variant="line" onClick={() => onActive(scheme.id)}>
                  {UI.setActive}
                </Button>
              )}
            </div>
            <p className="mb-2 text-sm leading-6">{meta.blurb}</p>
            <p className="mb-2 text-sm font-semibold">首年现金 {formatYuan(current.year1Cash)} 元</p>
            <p className="mb-2 text-sm">CR（薪资渗透率）{formatPct(current.penetration, 1)}</p>
            {light ? <p className={current.inversionCount > 0 ? 'mb-2 text-sm font-semibold text-alert' : 'mb-2 text-sm font-semibold text-green'}>{light}</p> : null}
            {current.cashWarning ? <p className="mb-2 text-sm text-amber">{CASH_WARNING}</p> : null}
            <div className="grid gap-2">
              <NumberField label="固定月薪" suffix="元" value={scheme.monthly} onChange={(value) => onChange(scheme.id, { monthly: value })} />
              <SelectField
                label="发放月数"
                value={String(scheme.payMonths)}
                onChange={(value) => onChange(scheme.id, { payMonths: Number(value) })}
                options={[12, 13, 14, 15, 16].map((item) => ({ value: String(item), label: `${item} 薪` }))}
              />
              <NumberField label="浮动绩效/年终奖预估" suffix="元" value={scheme.bonus} onChange={(value) => onChange(scheme.id, { bonus: value })} />
              <NumberField label="固定津贴" suffix="元/月" value={scheme.allowanceMonthly} onChange={(value) => onChange(scheme.id, { allowanceMonthly: value })} />
              <NumberField label="签约奖" suffix="元" value={scheme.signOn} onChange={(value) => onChange(scheme.id, { signOn: value })} />
              <SelectField
                label="签约奖发放"
                value={scheme.signOnMode}
                onChange={(value) => onChange(scheme.id, { signOnMode: value as SchemeInput['signOnMode'] })}
                options={[
                  { value: 'once', label: '1 次性发放' },
                  { value: 'twoYears', label: '分 2 年发放' },
                ]}
              />
              {mode === 'listed' ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    <Button variant={scheme.equityMode === 'shares' ? 'solid' : 'line'} pressed={scheme.equityMode === 'shares'} onClick={() => onChange(scheme.id, { equityMode: 'shares' })}>
                      授予股数
                    </Button>
                    <Button variant={scheme.equityMode === 'value' ? 'solid' : 'line'} pressed={scheme.equityMode === 'value'} onClick={() => onChange(scheme.id, { equityMode: 'value' })}>
                      总授予价值
                    </Button>
                  </div>
                  {scheme.equityMode === 'value' ? (
                    <NumberField label="总授予价值" suffix="元" value={scheme.grantValue} onChange={(value) => onChange(scheme.id, { equityMode: 'value', grantValue: value })} />
                  ) : (
                    <NumberField label="限制性股票(RSU)授予股数" suffix="股" value={scheme.grantShares} onChange={(value) => onChange(scheme.id, { equityMode: 'shares', grantShares: value })} />
                  )}
                  <NumberField label="当前参考股价" suffix="元" value={scheme.sharePrice} onChange={(value) => onChange(scheme.id, { sharePrice: value })} />
                  <SelectField
                    label="报价币种"
                    value={scheme.quoteCurrency}
                    onChange={(value) => onChange(scheme.id, { quoteCurrency: value as SchemeInput['quoteCurrency'] })}
                    options={[
                      { value: 'CNY', label: '人民币' },
                      { value: 'HKD', label: '港币' },
                      { value: 'USD', label: '美元' },
                    ]}
                  />
                  <SelectField
                    label="归属曲线"
                    value={scheme.vestId}
                    onChange={(value) => onChange(scheme.id, { vestId: value as SchemeInput['vestId'] })}
                    options={VEST_OPTIONS.map((item) => ({ value: item.id, label: item.label }))}
                  />
                  {scheme.vestId === 'custom'
                    ? scheme.customVest.map((item, index) => (
                        <NumberField
                          key={`vest-${index}`}
                          label={`第${index + 1}年比例`}
                          suffix="%"
                          value={Math.round(item * 10000) / 100}
                          onChange={(value) => {
                            const next = [...scheme.customVest] as SchemeInput['customVest']
                            next[index] = value / 100
                            onChange(scheme.id, { customVest: next })
                          }}
                        />
                      ))
                    : null}
                </>
              ) : null}
              {mode === 'startup' ? (
                <>
                  <NumberField label="授予期权股数" suffix="股" value={scheme.optionShares} onChange={(value) => onChange(scheme.id, { optionShares: value })} />
                  <NumberField label="占股比例" suffix="%" value={Math.round(scheme.ownershipPct * 10000) / 100} onChange={(value) => onChange(scheme.id, { ownershipPct: value / 100 })} />
                  <NumberField label="行权价" suffix="元" value={scheme.strike} onChange={(value) => onChange(scheme.id, { strike: value })} />
                </>
              ) : null}
            </div>
            <div className="mt-3 flex flex-col gap-2">
              <Button wrap variant="line" onClick={() => onScript(scheme.id)}>
                {UI.candidateScript}
              </Button>
              <Button wrap variant="line" onClick={() => onBoss(scheme.id)}>
                {UI.bossSummary}
              </Button>
            </div>
          </article>
        )
      })}
    </section>
  )
}

export function scenarioHint(mode: CompanyMode): string {
  if (mode === 'startup') return EXIT_OPTIONS.map((item) => item.label).join(' / ')
  return ''
}
