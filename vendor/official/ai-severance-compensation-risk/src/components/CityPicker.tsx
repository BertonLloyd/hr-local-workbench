import { useMemo, useState } from "react";
import { cityOptionLabel, filterCities, groupCities, tripleCap } from "../engine/cities";
import { formatYuan } from "../engine/money";
import type { CityRule } from "../engine/types";
import { Input } from "./ui";

export function CityPicker({
  cities,
  value,
  onChange,
}: {
  cities: CityRule[];
  value: string;
  onChange: (cityId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = cities.find((city) => city.id === value) ?? cities[0];
  const groups = useMemo(() => groupCities(filterCities(cities, query)), [cities, query]);

  return (
    <div className="relative">
      <button
        type="button"
        className="flex h-10 w-full items-center justify-between rounded-lg border border-[#d9d0c3] bg-white px-3 text-left text-sm text-[#243044]"
        onClick={() => setOpen((item) => !item)}
        aria-expanded={open}
        aria-label="选择城市"
      >
        <span className="min-w-0 truncate">{current ? cityOptionLabel(current) : "选择城市"}</span>
        <span className="ml-2 shrink-0 text-xs text-[#6d6256]">{open ? "收起" : "搜索"}</span>
      </button>
      {open ? (
        <div className="absolute z-30 mt-1 w-full min-w-[240px] rounded-xl border border-[#e4dccf] bg-white p-2 shadow-card">
          <Input
            value={query}
            placeholder="按省份或城市名搜索"
            aria-label="搜索城市"
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="mt-2 max-h-64 overflow-y-auto">
            {groups.length === 0 ? <p className="px-2 py-3 text-sm text-[#6d6256]">没有匹配的城市。</p> : null}
            {groups.map((group) => (
              <div key={group.province} className="mb-2">
                <p className="px-2 py-1 text-xs font-semibold text-[#1E3A5F]">{group.province}</p>
                {group.cities.map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    className={`block w-full rounded-lg px-2 py-1.5 text-left text-sm ${city.id === value ? "bg-[#1E3A5F] text-white" : "text-[#243044] hover:bg-[#F8F6F1]"}`}
                    onClick={() => {
                      onChange(city.id);
                      setOpen(false);
                    }}
                  >
                    {cityOptionLabel(city)}
                    {city.wageScope !== "inapplicable" ? (
                      <span className={`ml-2 text-xs ${city.id === value ? "text-white/80" : "text-[#6d6256]"}`}>
                        {city.year}年 · 三倍 {formatYuan(tripleCap(city.monthlyAverage))}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
