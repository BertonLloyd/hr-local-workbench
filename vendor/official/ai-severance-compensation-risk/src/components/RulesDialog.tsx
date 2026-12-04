import { useMemo, useRef, useState } from "react";
import { cityOptionLabel, filterCities, groupCities, tripleCap } from "../engine/cities";
import { formatYuan } from "../engine/money";
import { cloneRules, defaultRules, sanitizeRules } from "../engine/rules";
import type { CityRule, Rules } from "../engine/types";
import { NumericField } from "./NumericField";
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, Input, Label, Switch } from "./ui";

export function RulesDialog({
  open,
  onOpenChange,
  draft,
  committed,
  onDraft,
  onCommit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: Rules;
  committed: Rules;
  onDraft: (rules: Rules) => void;
  onCommit: (rules: Rules) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customName, setCustomName] = useState("");
  const [customProvince, setCustomProvince] = useState("");
  const [customYear, setCustomYear] = useState(2025);
  const [customWage, setCustomWage] = useState(0);
  const matched = useMemo(() => filterCities(draft.cities, cityQuery), [draft.cities, cityQuery]);
  const groups = useMemo(() => groupCities(matched), [matched]);
  const editing = draft.cities.find((city) => city.id === editingId) ?? null;

  function patchCity(id: string, monthlyAverage: number, year?: number) {
    onDraft({
      ...draft,
      cities: draft.cities.map((city) => {
        if (city.id !== id || city.wageScope === "inapplicable") return city;
        const wageChanged = monthlyAverage !== city.monthlyAverage;
        return {
          ...city,
          monthlyAverage,
          year: year ?? city.year,
          wageScope: wageChanged ? "city" : city.wageScope,
          basis: wageChanged ? "本机录入的职工月平均工资参考值" : city.basis,
          sourceNote: wageChanged ? "本机手工修改，请与当地人社局最新公布核对。不是政务实时接口。" : city.sourceNote,
        };
      }),
    });
  }

  function addCustomCity() {
    const name = customName.trim();
    if (!name || !(customWage > 0)) {
      setMessage("新增城市需要名称，以及大于 0 的月平均工资。");
      return;
    }
    const city: CityRule = {
      id: `custom-${Date.now()}`,
      name,
      province: customProvince.trim() || "自定义",
      year: customYear,
      monthlyAverage: customWage,
      basis: "本机录入的职工月平均工资参考值",
      sourceNote: "本机新增城市，请与当地人社局最新公布核对。不是政务实时接口。",
      wageScope: "city",
    };
    onDraft({ ...draft, cities: [...draft.cities, city] });
    setEditingId(city.id);
    setCustomName("");
    setMessage(`已新增${name}，并写入本机。`);
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(cloneRules(draft), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "城市与规则.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    try {
      const text = await file.text();
      const next = sanitizeRules(JSON.parse(text), committed);
      onDraft(next);
      onCommit(next);
      setMessage("已导入并生效。无法识别的栏目仍保留原来的值。");
    } catch {
      setMessage("这个文件不是可用的规则。当前生效规则没有被改掉。");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent drawer>
        <div className="flex h-full min-h-0 flex-col">
          <div className="border-b border-[#e4dccf] px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <DialogTitle>城市与规则配置</DialogTitle>
                <DialogDescription>
                  全国地级市的月平均工资都是标明年度的参考值，不是政务实时接口。三倍线按月平均工资乘以 3 现算。没有市级公布数的，会写明暂用本省社平。开关一改就写入本机；数字离开输入框后写入。先搜索再改某一座城市，不必把全部城市展开。
                  {message ? ` ${message}` : ""}
                </DialogDescription>
              </div>
              <DialogClose asChild>
                <Button variant="outline" size="sm">
                  关闭
                </Button>
              </DialogClose>
            </div>
          </div>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <NumericField
                label="计薪天数"
                suffix="默认 21.75"
                value={draft.payDays}
                onCommit={(payDays) => onDraft({ ...draft, payDays })}
                hint="未休年假日工资 = 月薪 ÷ 这个天数。按 Esc 放弃刚敲的半截数字。"
              />
              <div className="grid grid-cols-2 gap-3">
                <NumericField
                  label="协商区间低档"
                  suffix="0 表示 N"
                  value={draft.negotiateLowExtra}
                  onCommit={(negotiateLowExtra) => onDraft({ ...draft, negotiateLowExtra })}
                />
                <NumericField
                  label="协商区间高档"
                  suffix="1 表示 N+1"
                  value={draft.negotiateHighExtra}
                  onCommit={(negotiateHighExtra) => onDraft({ ...draft, negotiateHighExtra })}
                />
              </div>
            </div>
            <div className="flex items-start justify-between gap-3 rounded-xl border border-[#e4dccf] bg-[#F8F6F1] p-3">
              <div>
                <Label className="mb-0">未通知工会视为高风险红线</Label>
                <p className="text-xs leading-5 text-[#6d6256]">关掉之后，缺少工会通知只作琥珀色程序提醒，不单独升为 2N。</p>
              </div>
              <Switch
                checked={draft.unionIsRedLine}
                onCheckedChange={(unionIsRedLine) => onDraft({ ...draft, unionIsRedLine })}
                aria-label="未通知工会视为高风险红线"
              />
            </div>
            <div className="space-y-3">
              <Input value={cityQuery} placeholder="搜索省份或城市，再改这一座" aria-label="搜索要修改的城市" onChange={(event) => setCityQuery(event.target.value)} />
              <p className="text-xs leading-5 text-[#6d6256]">
                {cityQuery.trim() ? `匹配 ${matched.length} 座，点名称后再改年度和月平均工资。` : "输入城市名或省份后再列出，避免一次展开全部编辑表。"}
              </p>
              {cityQuery.trim() ? (
                <div className="max-h-48 overflow-y-auto rounded-xl border border-[#e4dccf]">
                  {groups.map((group) => (
                    <div key={group.province}>
                      <p className="bg-[#F8F6F1] px-3 py-1 text-xs font-semibold text-[#1E3A5F]">{group.province}</p>
                      {group.cities.map((city) => (
                        <button
                          key={city.id}
                          type="button"
                          className={`block w-full px-3 py-1.5 text-left text-sm ${editingId === city.id ? "bg-[#1E3A5F] text-white" : "hover:bg-[#F8F6F1]"}`}
                          onClick={() => setEditingId(city.id)}
                        >
                          {cityOptionLabel(city)}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              ) : null}
              {editing ? (
                <div className="rounded-xl border border-[#e4dccf] p-3">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold text-[#1E3A5F]">
                      {editing.province} · {editing.name}
                    </p>
                    {editing.wageScope === "inapplicable" ? null : (
                      <p className="text-sm text-[#1F8A5B]">三倍参考线 {formatYuan(tripleCap(editing.monthlyAverage))}</p>
                    )}
                  </div>
                  {editing.wageScope === "inapplicable" ? (
                    <p className="text-sm leading-6 text-[#D94343]">{editing.sourceNote}</p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <NumericField label="参考年度" value={editing.year} onCommit={(year) => patchCity(editing.id, editing.monthlyAverage, Math.round(year))} />
                      <NumericField label="职工月平均工资" suffix="元" value={editing.monthlyAverage} onCommit={(monthlyAverage) => patchCity(editing.id, monthlyAverage)} />
                    </div>
                  )}
                  <p className="mt-2 text-xs leading-6 text-[#6d6256]">
                    {editing.year} 年 · {editing.basis}。{editing.sourceNote}
                  </p>
                </div>
              ) : null}
              <div className="rounded-xl border border-dashed border-[#d9d0c3] p-3">
                <p className="text-sm font-semibold text-[#1E3A5F]">新增自定义城市</p>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <label>
                    <span className="mb-1 block text-sm text-[#1E3A5F]">城市名称</span>
                    <Input value={customName} onChange={(event) => setCustomName(event.target.value)} aria-label="自定义城市名称" />
                  </label>
                  <label>
                    <span className="mb-1 block text-sm text-[#1E3A5F]">所在省份</span>
                    <Input value={customProvince} onChange={(event) => setCustomProvince(event.target.value)} aria-label="自定义城市省份" />
                  </label>
                  <NumericField label="参考年度" value={customYear} onCommit={setCustomYear} />
                  <NumericField label="职工月平均工资" suffix="元" value={customWage} onCommit={setCustomWage} />
                </div>
                <Button className="mt-3" variant="outline" onClick={addCustomCity}>
                  新增这座城市
                </Button>
              </div>
            </div>
            {message ? <p className="text-sm text-[#1E3A5F]">{message}</p> : null}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-[#e4dccf] px-5 py-3">
            <Button
              variant="outline"
              onClick={() => {
                const factory = defaultRules();
                onDraft(factory);
                onCommit(factory);
                setMessage("已恢复默认参考值并生效。");
              }}
            >
              恢复默认
            </Button>
            <Button variant="outline" onClick={exportJson}>
              导出规则(.json)
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              导入规则(.json)
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void importJson(file);
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
