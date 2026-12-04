import { useState } from "react";
import { GUIDE_SECTIONS } from "../content/guide.ts";
import { Modal } from "./Modal.tsx";

export function GuideDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [active, setActive] = useState(GUIDE_SECTIONS[0]!.id);
  const section = GUIDE_SECTIONS.find((item) => item.id === active) ?? GUIDE_SECTIONS[0]!;

  return (
    <Modal open={open} title="使用手册" onClose={onClose} wide>
      <div className="grid gap-4 md:grid-cols-[200px_1fr]">
        <div className="flex gap-2 overflow-x-auto md:flex-col">
          {GUIDE_SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(item.id)}
              className={`shrink-0 rounded-lg border border-ink px-3 py-2 text-left text-sm ${item.id === section.id ? "bg-jade text-paper" : "bg-paper text-ink"}`}
            >
              {item.title}
            </button>
          ))}
        </div>
        <div className="space-y-3 text-sm leading-6">
          <h3 className="text-base font-semibold">{section.title}</h3>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 24)}>{paragraph}</p>
          ))}
        </div>
      </div>
    </Modal>
  );
}
