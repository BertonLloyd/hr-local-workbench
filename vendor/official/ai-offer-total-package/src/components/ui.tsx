import { useEffect, useRef, useState, type ReactNode } from 'react'
import { parseSalary } from '../domain/parse.ts'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function Button({
  children,
  onClick,
  variant = 'solid',
  disabled,
  type = 'button',
  pressed,
  wrap = false,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'solid' | 'line' | 'ghost' | 'danger'
  disabled?: boolean
  type?: 'button' | 'submit'
  pressed?: boolean
  wrap?: boolean
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'inline-flex h-10 items-center justify-center rounded-md px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50',
        wrap ? 'whitespace-normal text-left leading-5' : 'whitespace-nowrap',
        variant === 'solid' && 'bg-navy text-white',
        variant === 'line' && 'border border-line bg-card text-ink',
        variant === 'ghost' && 'text-ink',
        variant === 'danger' && 'bg-alert text-white',
      )}
    >
      {children}
    </button>
  )
}

const controlClass =
  'h-10 w-full min-w-0 rounded-md border border-line bg-white px-3 text-sm text-ink outline-none'

export function TextField({
  label,
  value,
  onChange,
  compact = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  compact?: boolean
}) {
  if (compact) {
    return (
      <input
        aria-label={label}
        className={controlClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="whitespace-nowrap text-xs text-ink/70">{label}</span>
      <input className={controlClass} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  onFocus,
  onBlur,
  skipCommit,
  compact = false,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  suffix?: string
  onFocus?: () => void
  onBlur?: () => void
  skipCommit?: { current: boolean }
  compact?: boolean
}) {
  const [text, setText] = useState(String(value))
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(String(value))
  }, [focused, value])
  const input = (
        <input
          aria-label={label}
          className={controlClass}
          inputMode="decimal"
          value={focused ? text : String(value)}
          onFocus={() => {
            setFocused(true)
            setText(String(value))
            onFocus?.()
          }}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => {
            setFocused(false)
            if (skipCommit?.current) {
              setText(String(value))
              onBlur?.()
              return
            }
            const parsed = parseSalary(text)
            if (parsed.ok && parsed.value != null) onChange(parsed.value)
            else setText(String(value))
            onBlur?.()
          }}
        />
  )
  if (compact) return input
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="whitespace-nowrap text-xs text-ink/70">{label}</span>
      <span className="flex min-w-0 items-center gap-2">
        {input}
        {suffix ? <span className="whitespace-nowrap text-xs text-ink/60">{suffix}</span> : null}
      </span>
    </label>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="whitespace-nowrap text-xs text-ink/70">{label}</span>
      <select className={controlClass} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Modal({
  open,
  title,
  onClose,
  children,
  variant = 'sheet',
  footer,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  variant?: 'sheet' | 'drawer' | 'confirm'
  footer?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])
  if (!open) return null
  return (
    <dialog
      ref={ref}
      className={variant}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="shell">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="whitespace-nowrap text-lg font-semibold">{title}</h2>
          <Button variant="line" onClick={onClose}>
            关闭
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto px-4 py-4">{children}</div>
        {footer ? <footer className="flex flex-wrap gap-2 border-t border-line px-4 py-3">{footer}</footer> : null}
      </div>
    </dialog>
  )
}

export function Panel({
  title,
  extra,
  children,
}: {
  title: string
  extra?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="rounded-xl border border-line bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="whitespace-nowrap text-base font-semibold">{title}</h2>
        {extra}
      </div>
      {children}
    </section>
  )
}
