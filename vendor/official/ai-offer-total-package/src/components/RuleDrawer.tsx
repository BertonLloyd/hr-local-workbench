import { useEffect, useRef, useState } from 'react'
import { UI } from '../domain/copy.ts'
import { formatPct } from '../domain/format.ts'
import { abandonRules, defaultRules, rulesEqual, validateRules } from '../domain/rules.ts'
import type { BandRow, Rules } from '../domain/types.ts'
import { Button, Modal, NumberField } from './ui.tsx'

function percentValue(rate: number): number {
  return Math.round(rate * 10000) / 100
}

export function RuleDrawer({
  open,
  applied,
  draft,
  onDraft,
  onApply,
  onClose,
  onExport,
  onImportJson,
  onImportBands,
  onDownloadBand,
}: {
  open: boolean
  applied: Rules
  draft: Rules
  onDraft: (rules: Rules) => void
  onApply: (rules: Rules) => void
  onClose: () => void
  onExport: () => void
  onImportJson: () => void
  onImportBands: () => void
  onDownloadBand: () => void
}) {
  const errors = validateRules(draft)
  const dirty = !rulesEqual(applied, draft)
  const [formKey, setFormKey] = useState(0)
  const skipCommit = useRef(false)
  useEffect(() => {
    skipCommit.current = false
  })
  function restore(next: Rules) {
    skipCommit.current = true
    onDraft(structuredClone(next))
    setFormKey((value) => value + 1)
  }
  function patchBand(index: number, patch: Partial<BandRow>) {
    const bands = draft.bands.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row))
    onDraft({ ...draft, bands })
  }
  return (
    <Modal
      open={open}
      title={UI.rules}
      variant="drawer"
      onClose={onClose}
      footer={
        <>
          <Button disabled={errors.length > 0} onClick={() => onApply(draft)}>
            {UI.apply}
          </Button>
          <Button variant="line" onClick={() => restore(abandonRules(applied))}>
            {UI.abandon}
          </Button>
          <Button variant="ghost" onClick={() => restore(defaultRules())}>
            {UI.reset}
          </Button>
        </>
      }
    >
      <div key={formKey} className="space-y-4 text-sm leading-6">
        <p className={dirty ? 'text-amber' : 'text-green'}>
          {dirty ? '有未生效修改。点「应用规则」后，指标和两张图才会按新口径重算。' : '草稿与当前已生效规则一致。'}
        </p>
        {errors.map((error) => (
          <p key={error} className="text-alert">
            {error}
          </p>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button variant="line" onClick={onExport}>
            {UI.exportRules}
          </Button>
          <Button variant="line" onClick={onImportJson}>
            {UI.importRules}
          </Button>
          <Button variant="line" onClick={onImportBands}>
            导入岗位宽带
          </Button>
          <Button variant="line" onClick={onDownloadBand}>
            下载宽带模板
          </Button>
        </div>
        <p>五险一金综合附加比例常见区间是 30%–35%。现金占比红线默认 60%。</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField skipCommit={skipCommit} label="五险一金综合附加比例" suffix="%" value={percentValue(draft.siRate)} onChange={(value) => onDraft({ ...draft, siRate: value / 100 })} />
          <NumberField skipCommit={skipCommit} label="现金占比红线" suffix="%" value={percentValue(draft.cashRedLine)} onChange={(value) => onDraft({ ...draft, cashRedLine: value / 100 })} />
          <NumberField skipCommit={skipCommit} label="美元汇率" value={draft.usdRate} onChange={(value) => onDraft({ ...draft, usdRate: value })} />
          <NumberField skipCommit={skipCommit} label="港币汇率" value={draft.hkdRate} onChange={(value) => onDraft({ ...draft, hkdRate: value })} />
          <NumberField skipCommit={skipCommit} label="倒挂预警容忍阈值" suffix="元/月" value={draft.inversionTolerance} onChange={(value) => onDraft({ ...draft, inversionTolerance: value })} />
        </div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">岗位宽带基准表</h3>
          <Button
            variant="line"
            onClick={() => onDraft({ ...draft, bands: [...draft.bands, { grade: '新职级', p25: 10000, p50: 15000, p75: 20000, p90: 25000 }] })}
          >
            增加一行
          </Button>
        </div>
        <p>当前红线参考 {formatPct(draft.cashRedLine, 0)}。宽带按月薪填写。</p>
        {draft.bands.map((row, index) => (
          <div key={`${row.grade}-${index}`} className="grid gap-2 rounded-lg border border-line p-2 sm:grid-cols-5">
            <label className="flex flex-col gap-1">
              <span className="whitespace-nowrap text-xs">职级</span>
              <input className="h-10 rounded-md border border-line px-2" value={row.grade} onChange={(event) => patchBand(index, { grade: event.target.value })} />
            </label>
            <NumberField skipCommit={skipCommit} label="P25" value={row.p25} onChange={(value) => patchBand(index, { p25: value })} />
            <NumberField skipCommit={skipCommit} label="P50" value={row.p50} onChange={(value) => patchBand(index, { p50: value })} />
            <NumberField skipCommit={skipCommit} label="P75" value={row.p75} onChange={(value) => patchBand(index, { p75: value })} />
            <NumberField skipCommit={skipCommit} label="P90" value={row.p90} onChange={(value) => patchBand(index, { p90: value })} />
          </div>
        ))}
      </div>
    </Modal>
  )
}
