import { useEffect, useState } from "react";
import { formToRules, formsEqual, rulesToForm } from "../engine/rules";
import type { BucketForm, Rules, RulesForm } from "../engine/types";
import { COST_ITEM_LABELS, RECRUIT_TRAIN_LABEL, THRESHOLD_FIELDS } from "../engine/types";
import { CommitInput } from "./CommitInput";

export function RulesDrawer({
  open,
  applied,
  draft,
  onDraft,
  onSave,
  onDiscard,
  onFactory,
  onClose,
  onExportRules,
  onImportRules,
}: {
  open: boolean;
  applied: Rules;
  draft: RulesForm;
  onDraft: (draft: RulesForm) => void;
  onSave: () => void;
  onDiscard: () => void;
  onFactory: () => void;
  onClose: () => void;
  onExportRules: () => void;
  onImportRules: (text: string) => string | null;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const [importNote, setImportNote] = useState("");
  if (!open) return null;
  const parsed = formToRules(draft);
  const dirty = !formsEqual(draft, rulesToForm(applied));
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30">
      <aside className="flex h-full w-full max-w-xl flex-col bg-paper shadow-card">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold">规则配置</h2>
            <p className="text-xs text-mute">{dirty ? "有尚未生效的修改" : "草稿与当前生效规则一致"}</p>
          </div>
          <button type="button" className="biz-btn light" onClick={onClose}>
            关闭
          </button>
        </header>
        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">红线与目标</legend>
            {THRESHOLD_FIELDS.map((field) => (
              <label key={field.key} className="block text-sm">
                <span className="keep">{field.label}</span>
                <CommitInput
                  ariaLabel={field.label}
                  value={draft.thresholds[field.key]}
                  onCommit={(text) =>
                    onDraft({ ...draft, thresholds: { ...draft.thresholds, [field.key]: text } })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-3"
                />
                <span className="text-xs text-mute">{field.hint}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">离职率口径</legend>
            {(
              [
                ["期末在职人数法", "期间主动离职人数 ÷ 期末在职人数"],
                ["期初期末平均人数法", "期间主动离职人数 ÷（（期初在职人数 + 期末在职人数）÷ 2）"],
              ] as const
            ).map(([value, hint]) => (
              <label key={value} className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="basis"
                  className="mt-1"
                  checked={draft.turnoverBasis === value}
                  onChange={() => onDraft({ ...draft, turnoverBasis: value })}
                />
                <span>
                  <span className="keep">{value}</span>
                  <span className="block text-xs text-mute">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">人工成本包含项</legend>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.costItems.recruit || draft.costItems.training}
                onChange={() => {
                  const next = !(draft.costItems.recruit || draft.costItems.training);
                  onDraft({
                    ...draft,
                    costItems: { ...draft.costItems, recruit: next, training: next },
                  });
                }}
              />
              <span className="keep">{RECRUIT_TRAIN_LABEL}</span>
            </label>
            {COST_ITEM_LABELS.map((item) => (
              <label key={item.key} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.costItems[item.key]}
                  onChange={() =>
                    onDraft({
                      ...draft,
                      costItems: { ...draft.costItems, [item.key]: !draft.costItems[item.key] },
                    })
                  }
                />
                <span className="keep">{item.label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">司龄分段</legend>
            {draft.tenureBuckets.map((bucket) => (
              <BucketEditor
                key={bucket.id}
                bucket={bucket}
                onChange={(next) =>
                  onDraft({
                    ...draft,
                    tenureBuckets: draft.tenureBuckets.map((item) => (item.id === bucket.id ? next : item)),
                  })
                }
                onRemove={() =>
                  onDraft({
                    ...draft,
                    tenureBuckets: draft.tenureBuckets.filter((item) => item.id !== bucket.id),
                  })
                }
              />
            ))}
            <button
              type="button"
              className="biz-btn light"
              onClick={() =>
                onDraft({
                  ...draft,
                  tenureBuckets: [
                    ...draft.tenureBuckets.slice(0, -1),
                    { id: `n${Date.now()}`, label: "", startText: "", endText: "" },
                    ...draft.tenureBuckets.slice(-1),
                  ],
                })
              }
            >
              添加分段
            </button>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">品牌与汇报</legend>
            {(
              [
                ["companyName", "脱敏公司简称"],
                ["reportTitle", "汇报主标题"],
                ["subtitle", "副标题"],
                ["presenter", "汇报人"],
                ["footerNote", "页脚说明"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block text-sm">
                <span className="keep">{label}</span>
                <CommitInput
                  ariaLabel={label}
                  value={draft.brand[key]}
                  onCommit={(text) => onDraft({ ...draft, brand: { ...draft.brand, [key]: text } })}
                  className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-3"
                />
              </label>
            ))}
          </fieldset>
          {!parsed.ok ? (
            <ul className="space-y-1 text-sm text-signal">
              {parsed.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : null}
        </div>
        <footer className="flex flex-col gap-2 border-t border-line p-4">
          <button type="button" className="biz-btn" disabled={!parsed.ok} onClick={onSave}>
            保存并生效
          </button>
          <button type="button" className="biz-btn light" onClick={onDiscard}>
            放弃未生效修改
          </button>
          <button type="button" className="biz-btn light" onClick={onExportRules}>
            导出本公司规则
          </button>
          <label className="biz-btn light text-center">
            导入规则
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void file.text().then((text) => {
                  const error = onImportRules(text);
                  setImportNote(error ?? "规则已导入并生效。");
                });
              }}
            />
          </label>
          {importNote ? <p className="text-xs text-mute">{importNote}</p> : null}
          <button type="button" className="biz-btn light" onClick={onFactory}>
            恢复默认规则
          </button>
        </footer>
      </aside>
    </div>
  );
}

function BucketEditor({
  bucket,
  onChange,
  onRemove,
}: {
  bucket: BucketForm;
  onChange: (bucket: BucketForm) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 rounded-xl border border-line p-3">
      <label className="col-span-2 text-sm">
        名称
        <CommitInput
          ariaLabel="司龄分段名称"
          value={bucket.label}
          onCommit={(label) => onChange({ ...bucket, label })}
          className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-3"
        />
      </label>
      <label className="text-sm">
        起始月
        <CommitInput
          ariaLabel="起始月"
          value={bucket.startText}
          onCommit={(startText) => onChange({ ...bucket, startText })}
          className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-3"
        />
      </label>
      <label className="text-sm">
        结束月
        <CommitInput
          ariaLabel="结束月，空着表示不设上限"
          value={bucket.endText}
          onCommit={(endText) => onChange({ ...bucket, endText })}
          className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-3"
        />
      </label>
      <button type="button" className="biz-btn light col-span-2" onClick={onRemove}>
        删除这段
      </button>
    </div>
  );
}
