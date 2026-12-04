import { useMemo } from 'react'
import type { FieldSpec } from '../domain/columns.ts'
import { UI } from '../domain/copy.ts'
import { buildImportPreview } from '../domain/importPreview.ts'
import { Button, Modal } from './ui.tsx'

export function ColumnMapDialog({
  open,
  headers,
  rows,
  fields,
  mapping,
  onMapping,
  onClose,
  onConfirm,
  onTemplate,
}: {
  open: boolean
  headers: string[]
  rows: unknown[][]
  fields: FieldSpec[]
  mapping: Record<string, number | null>
  onMapping: (mapping: Record<string, number | null>) => void
  onClose: () => void
  onConfirm: () => void
  onTemplate: () => void
}) {
  const preview = useMemo(() => buildImportPreview(rows, mapping, fields), [rows, mapping, fields])
  const skipped = preview.filter((row) => row.errors.length > 0).length
  return (
    <Modal
      open={open}
      title={UI.mapTitle}
      onClose={onClose}
      footer={
        <>
          <Button disabled={preview.length - skipped === 0} onClick={onConfirm}>
            {UI.confirmImport}
          </Button>
          <Button variant="line" onClick={onTemplate}>
            {UI.downloadTemplate}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <p>共 {preview.length} 行，下面全部列出，不会截掉合法数字。可导入 {preview.length - skipped} 行，跳过 {skipped} 行。</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((field) => (
            <label key={field.key} className="flex min-w-0 flex-col gap-1">
              <span className="whitespace-nowrap text-xs text-ink/70">{field.label}</span>
              <select
                className="h-10 rounded-md border border-line bg-white px-3"
                value={mapping[field.key] ?? ''}
                onChange={(event) => onMapping({ ...mapping, [field.key]: event.target.value === '' ? null : Number(event.target.value) })}
              >
                <option value="">不映射</option>
                {headers.map((header, index) => (
                  <option key={`${header}-${index}`} value={index}>
                    {header || `第 ${index + 1} 列`}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="max-h-[50vh] overflow-auto rounded-lg border border-line">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead className="sticky top-0 bg-paper">
              <tr>
                <th className="whitespace-nowrap border-b border-line px-2 py-2">行号</th>
                {fields.map((field) => (
                  <th key={field.key} className="whitespace-nowrap border-b border-line px-2 py-2">
                    {field.label}
                  </th>
                ))}
                <th className="whitespace-nowrap border-b border-line px-2 py-2">说明</th>
              </tr>
            </thead>
            <tbody>
              {preview.map((row) => (
                <tr key={row.rowNumber} className={row.errors.length > 0 ? 'bg-alert-soft' : undefined}>
                  <td className="whitespace-nowrap px-2 py-2">{row.rowNumber}</td>
                  {fields.map((field) => (
                    <td key={field.key} className="whitespace-nowrap px-2 py-2">
                      {row.cells[field.key]?.value ?? row.cells[field.key]?.raw}
                    </td>
                  ))}
                  <td className="px-2 py-2">{row.errors.join(' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  )
}
