import { useMemo, useState } from 'react'
import { COLUMN_FIELDS, type FieldKey, type SheetPreview } from '../lib/excel.ts'

type Choice = Partial<Record<FieldKey, number>>

export function ColumnMapDialog({
  preview,
  onCancel,
  onConfirm,
}: {
  preview: SheetPreview
  onCancel: () => void
  onConfirm: (mapping: Choice) => void
}) {
  const [mapping, setMapping] = useState<Choice>({ ...preview.suggested })
  const headers = preview.headers
    .map((header, index) => ({ header: header || `第${index + 1}列`, index }))
    .filter((item) => item.header.trim() !== '')
  const duplicate = useMemo(() => {
    const seen = new Map<number, number>()
    Object.values(mapping).forEach((index) => {
      if (index === undefined || index < 0) return
      seen.set(index, (seen.get(index) ?? 0) + 1)
    })
    return [...seen.values()].some((count) => count > 1)
  }, [mapping])
  const ready = mapping.name !== undefined && mapping.name >= 0 && mapping.bonus !== undefined && mapping.bonus >= 0 && !duplicate

  return (
    <div className="fixed inset-0 z-[60] flex bg-navy/45 min-[900px]:items-center min-[900px]:justify-center min-[900px]:p-6">
      <button type="button" className="absolute inset-0" aria-label="取消导入" onClick={onCancel} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="column-map-title"
        className="relative flex h-full w-full max-w-[720px] flex-col overflow-hidden bg-paper shadow-2xl min-[900px]:h-[min(760px,92vh)] min-[900px]:rounded-3xl"
      >
        <div className="border-b border-line px-4 py-3">
          <h2 id="column-map-title" className="text-[20px] font-bold text-navy">
            智能列映射
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-mist">
            请核对工资表里的每一列对应哪一项。已经自动对上的可以改。确认后才开始测算。
          </p>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
          {COLUMN_FIELDS.map((field) => (
            <label key={field.key} className="grid grid-cols-1 items-center gap-1 rounded-xl bg-white px-3 py-2 min-[900px]:grid-cols-[1.1fr_1.4fr] min-[900px]:gap-3">
              <span className="text-[14px] font-semibold text-navy">
                {field.label}
                {field.required ? <span className="ml-1 text-crimson">必填</span> : null}
              </span>
              <select
                aria-label={field.label}
                className="w-full rounded-lg border border-line bg-paper px-2 py-2 text-[14px] text-navy"
                value={mapping[field.key] ?? -1}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  setMapping((current) => ({ ...current, [field.key]: next }))
                }}
              >
                <option value={-1}>不使用此列</option>
                {headers.map((item) => (
                  <option key={item.index} value={item.index}>
                    {item.header}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {duplicate ? <p className="text-[13px] text-crimson">同一列不能同时对应两项，请改一下下拉。</p> : null}
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-line px-4 py-3">
          <button type="button" className="rounded-xl border border-navy/20 bg-white py-3 text-[15px] font-semibold text-navy" onClick={onCancel}>
            取消导入
          </button>
          <button
            type="button"
            className="rounded-xl bg-navy py-3 text-[15px] font-semibold text-white disabled:opacity-40"
            disabled={!ready}
            onClick={() => onConfirm(mapping)}
          >
            确认并开始测算
          </button>
        </div>
      </div>
    </div>
  )
}
