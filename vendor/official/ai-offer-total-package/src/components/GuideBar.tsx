import { GUIDE_TEXT, UI } from '../domain/copy.ts'
import { Button } from './ui.tsx'

export function GuideBar({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div data-testid="guide-bar" className="rounded-xl border border-amber bg-amber-soft px-4 py-3 text-sm leading-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 flex-1">{GUIDE_TEXT}</p>
        <Button variant="line" onClick={onDismiss}>
          {UI.dismiss}
        </Button>
      </div>
    </div>
  )
}
