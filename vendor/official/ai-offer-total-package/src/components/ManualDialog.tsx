import { useState } from 'react'
import { MANUAL, UI } from '../domain/copy.ts'
import { Button, Modal } from './ui.tsx'

export function ManualDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof MANUAL)[number]['label']>(MANUAL[0].label)
  const current = MANUAL.find((item) => item.label === tab) ?? MANUAL[0]
  return (
    <Modal open={open} title={UI.manual} onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2">
        {MANUAL.map((item) => (
          <Button key={item.label} wrap variant={item.label === tab ? 'solid' : 'line'} pressed={item.label === tab} onClick={() => setTab(item.label)}>
            {item.label}
          </Button>
        ))}
      </div>
      <div className="space-y-3 text-sm leading-7">
        {current.blocks.map((block, index) =>
          block.type === 'p' ? (
            <p key={index}>{block.text}</p>
          ) : (
            <div key={index} className="rounded-lg border border-line px-3 py-2">
              <h3 className="font-semibold">{block.text}</h3>
              <p className="mt-1">{block.answer}</p>
            </div>
          ),
        )}
      </div>
    </Modal>
  )
}
