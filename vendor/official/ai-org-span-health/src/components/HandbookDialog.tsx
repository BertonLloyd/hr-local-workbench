import { useEffect, useState } from "react";
import { HANDBOOK } from "../content/handbook";
import { Dialog } from "./ui/dialog";

export function HandbookDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  const section = HANDBOOK[index] ?? HANDBOOK[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="使用手册" description="计算在这台电脑的浏览器里完成，花名册不会上传。">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="使用手册">
        {HANDBOOK.map((item, itemIndex) => {
          const active = itemIndex === index;
          return (
            <button
              key={item.title}
              type="button"
              role="tab"
              aria-selected={active}
              className={`rounded-md px-3 py-2 text-sm ${active ? "bg-jade text-paper" : "border border-ink/25 bg-paper text-ink"}`}
              onClick={() => setIndex(itemIndex)}
            >
              {item.title}
            </button>
          );
        })}
      </div>
      {section ? (
        <section className="mt-4 text-sm leading-7 text-ink/90" role="tabpanel">
          <h2 className="text-base font-semibold text-ink">{section.title}</h2>
          <div className="mt-2 space-y-3">
            {section.blocks.map((block, blockIndex) => {
              if (block.type === "p") return <p key={blockIndex}>{block.text}</p>;
              if (block.type === "ol") {
                return (
                  <ol key={blockIndex} className="list-decimal space-y-1 pl-5">
                    {block.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ol>
                );
              }
              if (block.type === "ul") {
                return (
                  <ul key={blockIndex} className="list-disc space-y-1 pl-5">
                    {block.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                );
              }
              if (block.type === "table") {
                return (
                  <div key={blockIndex} className="overflow-auto">
                    <table className="w-full min-w-[520px] border-collapse text-left">
                      <thead className="bg-paper">
                        <tr>
                          {block.headers.map((header) => (
                            <th key={header} className="border border-ink/20 px-2 py-1.5 font-medium">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.map((row) => (
                          <tr key={row.join("|")}>
                            {row.map((cell) => (
                              <td key={cell} className="border border-ink/20 px-2 py-1.5 align-top">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
              if (block.type !== "qa") return null;
              return (
                <div key={block.q}>
                  <p className="font-medium text-ink">{block.q}</p>
                  <p>{block.a}</p>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </Dialog>
  );
}
