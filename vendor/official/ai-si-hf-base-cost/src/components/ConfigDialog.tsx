import { useEffect, useState } from "react";
import { abandonUnappliedChanges, defaultRules, parseRulesJson, validateRules } from "../lib/cities.ts";
import { RULES_FILENAME } from "../lib/excel.ts";
import type { CityParams, RetroMonths, Rules } from "../types.ts";
import { Button } from "./Button.tsx";
import { Modal } from "./Modal.tsx";

type NumKey =
  | "siOldLower"
  | "siOldUpper"
  | "siNewLower"
  | "siNewUpper"
  | "hfOldLower"
  | "hfOldUpper"
  | "hfNewLower"
  | "hfNewUpper"
  | "pensionEr"
  | "pensionEe"
  | "medicalEr"
  | "medicalEe"
  | "criticalEr"
  | "criticalEe"
  | "unempEr"
  | "unempEe"
  | "injuryEr"
  | "hfEr"
  | "hfEe";

const FIELDS: Array<[NumKey, string]> = [
  ["siOldLower", "社保旧下限"],
  ["siOldUpper", "社保旧上限"],
  ["siNewLower", "社保新下限"],
  ["siNewUpper", "社保新上限"],
  ["hfOldLower", "公积金旧下限"],
  ["hfOldUpper", "公积金旧上限"],
  ["hfNewLower", "公积金新下限"],
  ["hfNewUpper", "公积金新上限"],
  ["pensionEr", "养老企业比例(%)"],
  ["pensionEe", "养老个人比例(%)"],
  ["medicalEr", "医疗企业比例(%)，含生育"],
  ["medicalEe", "医疗个人比例(%)"],
  ["criticalEr", "大病企业定额(元/月)"],
  ["criticalEe", "大病个人定额(元/月)"],
  ["unempEr", "失业企业比例(%)"],
  ["unempEe", "失业个人比例(%)"],
  ["injuryEr", "工伤企业比例(%)，0.2–1.9"],
  ["hfEr", "公积金企业比例(%)，5–12"],
  ["hfEe", "公积金个人比例(%)，5–12"],
];

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState(String(value));
  return (
    <label className="block text-xs">
      <span className="mb-1 block text-ink">{label}</span>
      <input
        value={text}
        inputMode="decimal"
        className="w-full rounded-lg border border-ink bg-paper px-2 py-1.5 text-sm"
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const normalized = next.replace(/,/g, "").trim();
          const parsed = Number(normalized);
          onChange(normalized === "" || !Number.isFinite(parsed) ? Number.NaN : parsed);
        }}
      />
    </label>
  );
}

export function ConfigDialog({
  open,
  rules,
  onClose,
  onConfirm,
}: {
  open: boolean;
  rules: Rules;
  onClose: () => void;
  onConfirm: (rules: Rules) => void;
}) {
  const [draft, setDraft] = useState(rules);
  const [cityId, setCityId] = useState(rules.activeCityId);
  const [resetKey, setResetKey] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const city = draft.cities.find((item) => item.id === cityId) ?? draft.cities[0];

  useEffect(() => {
    if (!open) return;
    setDraft(structuredClone(rules));
    setCityId(rules.activeCityId);
    setResetKey((value) => value + 1);
    setErrors([]);
    setMessage("");
  }, [open, rules]);

  function patch(partial: Partial<CityParams>) {
    if (!city) return;
    setDraft((current) => ({
      ...current,
      cities: current.cities.map((item) => (item.id === city.id ? { ...item, ...partial } : item)),
    }));
  }

  function abandon() {
    const restored = abandonUnappliedChanges(rules);
    setDraft(restored);
    setCityId(restored.activeCityId);
    setResetKey((value) => value + 1);
    setErrors([]);
    setMessage("已放弃未生效修改，表单已恢复为当前生效规则。");
  }

  function restore() {
    const next = defaultRules();
    next.activeCityId = cityId || next.activeCityId;
    setDraft(next);
    setResetKey((value) => value + 1);
    setErrors([]);
    setMessage("草稿已填回内置参考值，尚未替换正在使用的规则。点「保存并生效」后才会全员重算。");
  }

  function confirm() {
    const found = validateRules(draft);
    setErrors(found);
    if (found.length) {
      setMessage("");
      return;
    }
    onConfirm(draft);
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = RULES_FILENAME;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    const parsed = parseRulesJson(await file.text());
    if (!parsed.rules) {
      setErrors(parsed.errors);
      setMessage("");
      return;
    }
    setDraft(parsed.rules);
    setCityId(parsed.rules.activeCityId);
    setResetKey((value) => value + 1);
    setErrors([]);
    setMessage("已读入配置备份，尚未生效。请核对后点「保存并生效」；若要放弃，点「放弃未生效修改」。");
  }

  return (
    <Modal
      open={open}
      title="城市基数与比例配置"
      onClose={onClose}
      wide
      footer={
        <>
          {message ? <p className="mb-2 text-sm text-jade">{message}</p> : null}
          {errors.length ? (
            <ul className="mb-2 list-disc space-y-1 pl-5 text-sm text-cinnabar">
              {errors.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={confirm}>
              保存并生效
            </Button>
            <Button variant="navy" onClick={abandon}>
              放弃未生效修改
            </Button>
            <Button onClick={restore}>恢复默认</Button>
            <Button onClick={exportJson}>导出配置</Button>
            <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-ink bg-paper px-3 py-2 text-sm font-medium text-ink">
              导入配置
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void importJson(file);
                }}
              />
            </label>
          </div>
          <p className="mt-2 text-xs text-ink">导出配置、导入配置是规则备份，换一台电脑也能再读入，不必先学文件格式。</p>
        </>
      }
    >
      <p className="mb-3 text-sm leading-6">
        这里改的是草稿，首屏数字不会跟着变。点「保存并生效」后，顶栏城市和全员测算才改用新规则。点「放弃未生效修改」会立刻回到已生效规则。仅供演示，请按本地最新文件改上下限和比例。
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        {draft.cities.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCityId(item.id)}
            className={`rounded-full border border-ink px-3 py-1 text-sm ${item.id === city?.id ? "bg-ink text-paper" : "bg-paper text-ink"}`}
          >
            {item.name}
          </button>
        ))}
      </div>
      {city ? (
        <div key={`${city.id}-${resetKey}`} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FIELDS.map(([key, label]) => (
            <NumberField key={key} label={label} value={city[key]} onChange={(value) => patch({ [key]: value })} />
          ))}
        </div>
      ) : null}
      <div className="mt-4">
        <p className="mb-2 text-sm font-medium">追溯补缴月数</p>
        <div className="flex flex-wrap gap-2">
          {([0, 1, 2, 3] as RetroMonths[]).map((months) => (
            <button
              key={months}
              type="button"
              onClick={() => setDraft((current) => ({ ...current, retroMonths: months }))}
              className={`rounded-lg border border-ink px-3 py-1.5 text-sm ${draft.retroMonths === months ? "bg-amber text-paper" : "bg-paper text-ink"}`}
            >
              {months} 个月
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink">7 月发文追溯补缴 4–6 月差额时，选 3 个月。此项要「保存并生效」后才会替换当前追溯月数。</p>
      </div>
      {city ? <p className="mt-4 rounded-xl border border-ink bg-paper p-3 text-xs leading-5 text-ink">{city.sourceNote}</p> : null}
    </Modal>
  );
}
