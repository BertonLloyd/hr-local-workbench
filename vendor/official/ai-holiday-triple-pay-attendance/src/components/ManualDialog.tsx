import { useState } from "react";
import { GUIDE_TEXT, MANUAL_SECTIONS } from "../content/copy.ts";
import { Dialog } from "./ui.tsx";

export function ManualDialog({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState(MANUAL_SECTIONS[0]?.id ?? "start");
  const section = MANUAL_SECTIONS.find((item) => item.id === tab) ?? MANUAL_SECTIONS[0];
  return (
    <Dialog title="使用手册" titleId="manual-title" onClose={onClose}>
      <p className="rounded-2xl bg-paper px-4 py-3 text-sm leading-6 text-navy ring-1 ring-navy/15">{GUIDE_TEXT}</p>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="使用手册">
        {MANUAL_SECTIONS.map((item) => {
          const selected = item.id === section?.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`manual-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`manual-panel-${item.id}`}
              className={`rounded-full px-3 py-1.5 text-sm ${selected ? "bg-navy text-paper" : "bg-paper text-navy ring-1 ring-navy/20"}`}
              onClick={() => setTab(item.id)}
            >
              {item.title}
            </button>
          );
        })}
      </div>
      {section ? (
        <section
          role="tabpanel"
          id={`manual-panel-${section.id}`}
          aria-labelledby={`manual-tab-${section.id}`}
          className="mt-4"
        >
          <h3 className="text-base font-semibold text-navy">{section.title}</h3>
          <div className="mt-2 space-y-3">
            {section.blocks.map((block) => (
              <div key={`${section.id}-${block.heading ?? block.text.slice(0, 12)}`}>
                {block.heading ? <p className="text-sm font-semibold text-navy">{block.heading}</p> : null}
                <p className="text-sm leading-6 text-navy/85">{block.text}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </Dialog>
  );
}
