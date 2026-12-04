import { useEffect, useState } from "react";
import { BTN_DISCARD } from "../content/copy";
import { downloadText } from "../lib/download";
import {
  defaultRules,
  discardUnapplied,
  officerPercentText,
  parseRulesJson,
  prefixesToText,
  rulesFromForm,
  saveRules,
  type Rules,
} from "../lib/rules";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";

type FormState = {
  minSpan: string;
  maxSpan: string;
  maxDepth: string;
  prefixesText: string;
  officerPercent: string;
};

function toForm(rules: Rules): FormState {
  return {
    minSpan: String(rules.minSpan),
    maxSpan: String(rules.maxSpan),
    maxDepth: String(rules.maxDepth),
    prefixesText: prefixesToText(rules.managerPrefixes),
    officerPercent: officerPercentText(rules.officerRatioLimit),
  };
}

export function RulesDialog({
  open,
  rules,
  onOpenChange,
  onApply,
}: {
  open: boolean;
  rules: Rules;
  onOpenChange: (open: boolean) => void;
  onApply: (rules: Rules) => void;
}) {
  const [form, setForm] = useState<FormState>(() => toForm(rules));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setForm(toForm(rules));
      setMessage("");
      setError("");
    }
  }, [open, rules]);

  const update = (patch: Partial<FormState>) => {
    setForm((current) => ({ ...current, ...patch }));
    setMessage("");
    setError("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="诊断红线配置" description="未点「保存并生效」的修改只留在表单里，不会改变当前诊断。">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = rulesFromForm(form);
          if (!parsed.ok) {
            setError(parsed.message);
            return;
          }
          saveRules(parsed.rules);
          onApply(parsed.rules);
          setForm(toForm(parsed.rules));
          setError("");
          setMessage("已保存，当前诊断已按新红线重算。");
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            管理幅度健康下限（人）
            <input data-testid="rules-min" className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-white px-3" value={form.minSpan} onChange={(event) => update({ minSpan: event.target.value })} />
          </label>
          <label className="text-sm">
            管理幅度健康上限（人）
            <input data-testid="rules-max" className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-white px-3" value={form.maxSpan} onChange={(event) => update({ maxSpan: event.target.value })} />
          </label>
          <label className="text-sm">
            最大健康层级（层）
            <input data-testid="rules-depth" className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-white px-3" value={form.maxDepth} onChange={(event) => update({ maxDepth: event.target.value })} />
          </label>
          <label className="text-sm">
            官兵比红线（%）
            <input data-testid="rules-officer" className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-white px-3" value={form.officerPercent} onChange={(event) => update({ officerPercent: event.target.value })} />
          </label>
        </div>
        <label className="block text-sm">
          管理者职级前缀识别词
          <input data-testid="rules-prefixes" className="mt-1 h-10 w-full rounded-md border border-ink/20 bg-white px-3" value={form.prefixesText} onChange={(event) => update({ prefixesText: event.target.value })} placeholder="M/经理/主管/总监" />
        </label>
        <p className="text-xs leading-5 text-ink/65">
          默认下限 3 人、上限 12 人、最大健康层级 5 层、识别词 M/经理/主管/总监、官兵比红线 18%。拉丁字母按职级开头匹配，中文词只要出现在职级里即算管理者。JSON 里的官兵比请写 0.18，写成 18 也会按 18% 读入。
        </p>
        {error ? <p className="text-sm text-seal">{error}</p> : null}
        {message ? <p className="text-sm text-jade" data-testid="rules-message">{message}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="jade">保存并生效</Button>
          <Button
            data-testid="rules-discard"
            onClick={() => {
              setForm(toForm(discardUnapplied(rules)));
              setError("");
              setMessage("已恢复为当前生效规则");
            }}
          >
            {BTN_DISCARD}
          </Button>
          <Button
            onClick={() => {
              setForm(toForm(defaultRules()));
              setError("");
              setMessage("已填入默认红线，尚未生效");
            }}
          >
            恢复默认
          </Button>
          <Button
            onClick={() => {
              const parsed = rulesFromForm(form);
              if (!parsed.ok) {
                setError(parsed.message);
                return;
              }
              downloadText("诊断红线配置.json", JSON.stringify(parsed.rules, null, 2));
            }}
          >
            导出 JSON
          </Button>
          <label className="inline-flex h-10 cursor-pointer items-center rounded-md border border-ink/20 bg-card px-3 text-sm">
            导入 JSON
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                const parsed = parseRulesJson(await file.text());
                if (!parsed.ok) {
                  setError(parsed.message);
                  return;
                }
                setForm(toForm(parsed.rules));
                setError("");
                setMessage("已读入文件，点保存并生效后才会用于诊断");
              }}
            />
          </label>
        </div>
      </form>
    </Dialog>
  );
}
