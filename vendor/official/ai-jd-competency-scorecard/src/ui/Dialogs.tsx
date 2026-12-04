import { useMemo, useState } from "react";
import { MANUAL_SECTIONS } from "../content/copy";
import { CLASSIC_TRACKS, cloneTracks } from "../domain/catalog";
import { cloneConfig, createDefaultConfig, validateConfig } from "../domain/config";
import { buildPositionMap } from "../domain/materialize";
import {
  COMP_FIELDS,
  DUTY_FIELDS,
  POSITION_FIELDS,
  autoMapping,
  importSheets,
  positionsToSheets,
  readWorkbook,
  sheetsToWorkbook,
  type ParsedSheet,
  type SheetMapping,
  type SheetRole,
} from "../domain/transfer";
import type { AppConfig, CultureItem, LevelId, Position } from "../domain/types";
import { workbookToArray } from "../domain/workbook";
import { Dialog, PrimaryButton, TextField } from "./primitives";

function downloadBytes(filename: string, bytes: Blob | ArrayBuffer | string, type: string) {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ManualDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="使用手册" onClose={onClose}>
      <div className="space-y-6">
        {MANUAL_SECTIONS.map((section) => (
          <section key={section.title}>
            <h3 className="text-lg font-semibold text-navy">{section.title}</h3>
            <div className="mt-2 space-y-2 text-sm leading-7">
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
              {section.faqs?.map((faq) => (
                <details key={faq.q} className="rounded-lg border border-line bg-white px-3 py-2" open>
                  <summary className="cursor-pointer font-medium">{faq.q}</summary>
                  <p className="mt-1 text-navy/85">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

export function ConfigDialog({
  config,
  onClose,
  onSave,
}: {
  config: AppConfig;
  onClose: () => void;
  onSave: (config: AppConfig) => void;
}) {
  const [draft, setDraft] = useState(() => cloneConfig(config));
  const [error, setError] = useState("");
  const dirty = JSON.stringify(draft) !== JSON.stringify(config);

  function save() {
    const checked = validateConfig(draft);
    if (!checked.config || checked.error) {
      setError(checked.error ?? "无法保存");
      return;
    }
    onSave(checked.config);
    setDraft(cloneConfig(checked.config));
    setError("");
  }

  function updateCulture(index: number, partial: Partial<CultureItem>) {
    setDraft((current) => ({
      ...current,
      cultures: current.cultures.map((item, itemIndex) => (itemIndex === index ? { ...item, ...partial } : item)),
    }));
  }

  return (
    <Dialog title="职级与素质词典配置" onClose={onClose}>
      <p className={`text-sm ${dirty ? "text-amber" : "text-emerald"}`}>{dirty ? "有未生效修改" : "当前草稿与已生效规则一致"}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <PrimaryButton onClick={save}>保存并生效</PrimaryButton>
        <PrimaryButton
          tone="ghost"
          onClick={() => {
            setDraft(cloneConfig(config));
            setError("");
          }}
        >
          放弃未生效修改
        </PrimaryButton>
        <PrimaryButton tone="ghost" onClick={() => setDraft(createDefaultConfig())}>
          恢复默认
        </PrimaryButton>
        <PrimaryButton
          tone="navy"
          onClick={() => downloadBytes("职级与素质词典配置.json", JSON.stringify(draft, null, 2), "application/json")}
        >
          导出 JSON
        </PrimaryButton>
        <label className="inline-flex cursor-pointer items-center rounded-lg bg-navy px-3 py-2 text-sm font-medium text-paper">
          导入 JSON
          <input
            className="hidden"
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void file.text().then((raw) => {
                try {
                  const checked = validateConfig(JSON.parse(raw) as AppConfig);
                  if (!checked.config || checked.error) {
                    setError(checked.error ?? "无法读取配置");
                    return;
                  }
                  setDraft(checked.config);
                  setError("已放入草稿。点保存并生效后才会用于打分。");
                } catch {
                  setError("这个 JSON 无法读取。");
                }
              });
            }}
          />
        </label>
      </div>
      {error ? <p className="mt-2 text-sm text-alert">{error}</p> : null}
      <p className="mt-3 text-sm leading-6 text-navy/75">关闭窗口不会自动保存。点「放弃未生效修改」会立刻回到已经生效的规则。</p>

      <h3 className="mt-5 font-semibold">本公司职级命名</h3>
      <p className="mt-1 text-sm text-navy/75">四档可以改成 P4–P7、M1–M4 或 T3–T6 中你正在使用的那一段。</p>
      <div className="mt-3 space-y-3">
        {draft.levels.map((level, index) => (
          <div key={level.id} className="grid gap-2 sm:grid-cols-2">
            <TextField
              label={`${index + 1} 档名称`}
              value={level.ladderName}
              onChange={(ladderName) =>
                setDraft((current) => ({
                  ...current,
                  levels: current.levels.map((item, itemIndex) => (itemIndex === index ? { ...item, ladderName } : item)),
                }))
              }
            />
            <TextField
              label="编码"
              value={level.code}
              onChange={(code) =>
                setDraft((current) => ({
                  ...current,
                  levels: current.levels.map((item, itemIndex) => (itemIndex === index ? { ...item, code } : item)),
                }))
              }
            />
          </div>
        ))}
      </div>

      <h3 className="mt-5 font-semibold">面试 / 晋升通过分数线</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">建议通过分数线（匹配）</span>
          <input
            className="w-full rounded-lg border border-line px-3 py-2"
            inputMode="decimal"
            value={String(draft.thresholds.pass)}
            onChange={(event) => setDraft((current) => ({ ...current, thresholds: { ...current.thresholds, pass: Number(event.target.value) } }))}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">待观察分数线</span>
          <input
            className="w-full rounded-lg border border-line px-3 py-2"
            inputMode="decimal"
            value={String(draft.thresholds.watch)}
            onChange={(event) => setDraft((current) => ({ ...current, thresholds: { ...current.thresholds, watch: Number(event.target.value) } }))}
          />
        </label>
      </div>

      <h3 className="mt-5 font-semibold">企业文化价值观素质词条</h3>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.useCultureForGeneral}
          onChange={(event) => setDraft((current) => ({ ...current, useCultureForGeneral: event.target.checked }))}
        />
        评分卡通用素质优先使用公司词条
      </label>
      <div className="mt-3 space-y-4">
        {draft.cultures.map((item, index) => (
          <div key={item.id} className="rounded-xl border border-line bg-white p-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={item.enabled} onChange={(event) => updateCulture(index, { enabled: event.target.checked })} />
              启用并按顺序写入通用素质
            </label>
            <div className="mt-2 space-y-2">
              <TextField label="词条名称" value={item.name} onChange={(name) => updateCulture(index, { name })} />
              <TextField label="定义" value={item.definition} multiline onChange={(definition) => updateCulture(index, { definition })} />
              <TextField label="1 分行为" value={item.s1} multiline onChange={(s1) => updateCulture(index, { s1 })} />
              <TextField label="3 分行为" value={item.s3} multiline onChange={(s3) => updateCulture(index, { s3 })} />
              <TextField label="5 分行为" value={item.s5} multiline onChange={(s5) => updateCulture(index, { s5 })} />
              <TextField label="行为面试追问" value={item.question} multiline onChange={(question) => updateCulture(index, { question })} />
              <TextField label="追问要点" value={item.probes} multiline onChange={(probes) => updateCulture(index, { probes })} />
            </div>
            <div className="mt-2">
              <PrimaryButton
                tone="alert"
                onClick={() => setDraft((current) => ({ ...current, cultures: current.cultures.filter((_, itemIndex) => itemIndex !== index) }))}
              >
                删除这条词条
              </PrimaryButton>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <PrimaryButton
          tone="ghost"
          onClick={() =>
            setDraft((current) => ({
              ...current,
              cultures: [
                ...current.cultures,
                {
                  id: `culture-${Date.now()}`,
                  name: "",
                  definition: "",
                  s1: "",
                  s3: "",
                  s5: "",
                  question: "",
                  probes: "",
                  enabled: true,
                },
              ],
            }))
          }
        >
          添加一条素质词条
        </PrimaryButton>
      </div>
    </Dialog>
  );
}

const ROLE_FIELDS: Record<Exclude<SheetRole, "skip">, readonly string[]> = {
  position: POSITION_FIELDS,
  duty: DUTY_FIELDS,
  competency: COMP_FIELDS,
};

export function ImportDialog({
  levels,
  positions,
  onClose,
  onImport,
}: {
  levels: { id: LevelId; code: string }[];
  positions: Position[];
  onClose: () => void;
  onImport: (positions: Position[], warnings: string[]) => void;
}) {
  const [sheets, setSheets] = useState<ParsedSheet[] | null>(null);
  const [mappings, setMappings] = useState<SheetMapping[]>([]);
  const [message, setMessage] = useState("");

  const preview = useMemo(() => (sheets ? importSheets(sheets, mappings, levels) : null), [sheets, mappings, levels]);

  function downloadTemplate() {
    const classic = Object.values(buildPositionMap(cloneTracks(CLASSIC_TRACKS), createDefaultConfig()));
    const book = sheetsToWorkbook(positionsToSheets(classic));
    downloadBytes("标准岗位库模板.xlsx", workbookToArray(book), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }

  function downloadCurrent() {
    const book = sheetsToWorkbook(positionsToSheets(positions));
    downloadBytes("本公司岗位库.xlsx", workbookToArray(book), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }

  return (
    <Dialog title="智能列映射" onClose={onClose} wide>
      <div className="flex flex-wrap gap-2">
        <PrimaryButton onClick={downloadTemplate}>📥 下载标准岗位库模板</PrimaryButton>
        <PrimaryButton tone="navy" onClick={downloadCurrent}>
          导出当前岗位库
        </PrimaryButton>
        <label className="inline-flex cursor-pointer items-center rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium">
          选择表格
          <input
            className="hidden"
            type="file"
            accept=".xlsx,.xls,.xlsm"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void file.arrayBuffer().then((buffer) => {
                try {
                  const parsed = readWorkbook(buffer);
                  setSheets(parsed);
                  setMappings(autoMapping(parsed));
                  setMessage(`已读入 ${parsed.reduce((sum, sheet) => sum + sheet.rows.length, 0)} 行，预览列出全部行。`);
                } catch {
                  setMessage("这个文件无法读取。请使用模板，或确认它是 Excel 表格。");
                }
              });
            }}
          />
        </label>
      </div>
      <p className="mt-3 text-sm leading-6 text-navy/80">
        先下载模板，按表头填写后再上传。系统按原文字和原权重导入，不会因为句子长或权重带小数就截断。预览中的每一行都会导入。
      </p>
      {message ? <p className="mt-2 text-sm text-navy">{message}</p> : null}
      {preview?.error ? <p className="mt-2 text-sm text-alert">{preview.error}</p> : null}
      {preview && !preview.error && preview.warnings.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber">
          {preview.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}
      {sheets?.map((sheet, sheetIndex) => {
        const mapping = mappings[sheetIndex];
        const fields = mapping && mapping.role !== "skip" ? ROLE_FIELDS[mapping.role] : [];
        return (
          <section key={`${sheet.name}-${sheetIndex}`} className="mt-4 rounded-xl border border-line bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{sheet.name}</h3>
              <label className="text-sm">
                这张表是
                <select
                  className="ml-2 rounded-lg border border-line bg-white px-2 py-1"
                  value={mapping?.role ?? "skip"}
                  onChange={(event) => {
                    const role = event.target.value as SheetRole;
                    setMappings((current) =>
                      current.map((item, index) => {
                        if (index !== sheetIndex) return item;
                        if (role === "skip") return { role, columns: {} };
                        const columns = Object.fromEntries(
                          ROLE_FIELDS[role].map((field) => {
                            const headerIndex = sheet.headers.findIndex((header) => header.trim() === field);
                            return [field, headerIndex >= 0 ? headerIndex : null];
                          }),
                        );
                        return { role, columns };
                      }),
                    );
                  }}
                >
                  <option value="position">岗位主表</option>
                  <option value="duty">职责明细</option>
                  <option value="competency">胜任力明细</option>
                  <option value="skip">不导入</option>
                </select>
              </label>
            </div>
            {fields.length ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {fields.map((field) => (
                  <label key={field} className="text-sm">
                    <span className="mb-1 block">{field}</span>
                    <select
                      className="w-full rounded-lg border border-line bg-white px-2 py-1"
                      value={mapping.columns[field] ?? ""}
                      onChange={(event) => {
                        const value = event.target.value === "" ? null : Number(event.target.value);
                        setMappings((current) =>
                          current.map((item, index) =>
                            index === sheetIndex ? { ...item, columns: { ...item.columns, [field]: value } } : item,
                          ),
                        );
                      }}
                    >
                      <option value="">不导入此列</option>
                      {sheet.headers.map((header, headerIndex) => (
                        <option key={`${header}-${headerIndex}`} value={headerIndex}>
                          {header || `第 ${headerIndex + 1} 列`}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            ) : null}
            <p className="mt-3 text-sm text-emerald">共 {sheet.rows.length} 行，以下全部列出</p>
            <div className="mt-2 max-h-80 overflow-auto rounded-lg border border-line">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-navy text-paper">
                  <tr>
                    {sheet.headers.map((header, headerIndex) => (
                      <th key={`${header}-${headerIndex}`} className="px-2 py-1 font-medium">
                        {header || `第 ${headerIndex + 1} 列`}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-t border-line align-top">
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className="max-w-xs whitespace-pre-wrap break-words px-2 py-1">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      <div className="mt-4">
        <PrimaryButton
          onClick={() => {
            if (!preview || preview.error || !preview.positions.length) {
              setMessage(preview?.error ?? "请先选择表格并完成列映射。");
              return;
            }
            onImport(preview.positions, preview.warnings);
            onClose();
          }}
        >
          按预览导入
        </PrimaryButton>
      </div>
    </Dialog>
  );
}
