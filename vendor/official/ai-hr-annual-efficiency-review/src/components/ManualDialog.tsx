import { useEffect, useState } from "react";
import { MANUAL_TABS, type ManualTabId } from "../content/manual";

export function ManualDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<ManualTabId>("start");
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const current = MANUAL_TABS.find((item) => item.id === tab) ?? MANUAL_TABS[0];
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-3">
      <div className="mx-auto my-4 w-full max-w-3xl rounded-2xl bg-paper p-4 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">使用手册</h2>
          <button type="button" className="biz-btn light" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {MANUAL_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`keep rounded-full border border-line px-3 py-1 text-sm ${tab === item.id ? "bg-ink text-white" : "bg-card text-ink"}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-4">
          {current.blocks.map((block) => (
            <section key={block.heading ?? block.paragraphs?.[0]}>
              {block.heading ? <h3 className="text-base font-semibold">{block.heading}</h3> : null}
              {block.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="wrap mt-2 text-sm">
                  {paragraph}
                </p>
              ))}
              {block.steps ? (
                <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
                  {block.steps.map((step) => (
                    <li key={step} className="wrap">
                      {step}
                    </li>
                  ))}
                </ol>
              ) : null}
              {block.bullets ? (
                <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
                  {block.bullets.map((bullet) => (
                    <li key={bullet} className="wrap">
                      {bullet}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
