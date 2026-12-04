import { useRef, useState } from "react";
import type { ExposureFacts, SocialPayMode, WorkTimeSystem } from "../engine/types";
import { Input } from "./ui";

function OptionalNumber({
  label,
  value,
  onChange,
  suffix,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  suffix?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelRef = useRef(false);
  const shown = draft ?? (value == null ? "" : String(value));
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-sm leading-5 text-[#1E3A5F]">
        {label}
        {suffix ? <span className="ml-1 text-xs font-normal text-[#8b8175]">{suffix}</span> : null}
      </span>
      <Input
        inputMode="decimal"
        value={shown}
        placeholder="不填就不估算金额"
        aria-label={label}
        onFocus={() => setDraft(value == null ? "" : String(value))}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (cancelRef.current) {
            cancelRef.current = false;
            setDraft(null);
            return;
          }
          const text = (draft ?? "").trim();
          setDraft(null);
          if (text === "") {
            onChange(null);
            return;
          }
          if (!/^\d+(\.\d+)?$/.test(text)) return;
          onChange(Number(text));
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            cancelRef.current = true;
            setDraft(null);
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

const SOCIAL: { id: SocialPayMode; label: string }[] = [
  { id: "actual", label: "按实发或约定工资缴" },
  { id: "minimum", label: "按当地最低工资缴" },
  { id: "unpaid", label: "未缴" },
];

const WORKTIME: { id: WorkTimeSystem; label: string }[] = [
  { id: "standard", label: "标准工时" },
  { id: "comprehensive", label: "综合计算工时" },
  { id: "irregular", label: "不定时工时" },
];

export function ExposurePanel({ value, onChange }: { value: ExposureFacts; onChange: (next: ExposureFacts) => void }) {
  function patch(partial: Partial<ExposureFacts>) {
    onChange({ ...value, ...partial });
  }

  return (
    <section className="rounded-2xl border border-[#e4dccf] bg-white p-4 shadow-card">
      <h2 className="text-base font-semibold text-[#1E3A5F]">4. 缴费、加班和其他谈判情形</h2>
      <p className="mt-1 text-xs leading-5 text-[#6d6256]">
        默认按合规缴纳、没有加班、没有私发、足额个税。只选模式、不填金额时，风险灯和谈判建议会变，但不会编出一笔补缴或加班费。书面解除通知仍用上面的证据链，这里不另设开关。
      </p>

      <div className="mt-4 space-y-2">
        <p className="text-sm font-medium text-[#1E3A5F]">社保公积金</p>
        <div className="flex flex-wrap gap-2">
          {SOCIAL.map((item) => (
            <label key={item.id} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${value.socialMode === item.id ? "border-[#1E3A5F] bg-[#1E3A5F]/5" : "border-[#e4dccf]"}`}>
              <input type="radio" className="mr-2" name="social-mode" checked={value.socialMode === item.id} onChange={() => patch({ socialMode: item.id })} />
              {item.label}
            </label>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <OptionalNumber label="社保应缴与实缴差额" suffix="元" value={value.socialGap} onChange={(socialGap) => patch({ socialGap })} />
          <OptionalNumber label="公积金应缴与实缴差额" suffix="元" value={value.housingGap} onChange={(housingGap) => patch({ housingGap })} />
        </div>
        <p className="text-xs leading-5 text-[#6d6256]">不知道当地比例就填差额，不要指望这里代算费率。未缴或按最低工资缴，又有辞职信时，主动辞职可能按第三十八条改成支付 N。</p>
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-sm font-medium text-[#1E3A5F]">工时制</p>
        <div className="flex flex-wrap gap-2">
          {WORKTIME.map((item) => (
            <label key={item.id} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${value.workTime === item.id ? "border-[#1E3A5F] bg-[#1E3A5F]/5" : "border-[#e4dccf]"}`}>
              <input type="radio" className="mr-2" name="work-time" checked={value.workTime === item.id} onChange={() => patch({ workTime: item.id })} />
              {item.label}
            </label>
          ))}
        </div>
        <p className="text-xs leading-5 text-[#6d6256]">不定时工时不按 150%、200%、300% 直接算加班费。综合计算工时只按你填的超出部分计入，并提示须经批准。</p>
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-sm font-medium text-[#1E3A5F]">加班（不填工时或金额就不估算）</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <OptionalNumber label="工作日延时小时" value={value.weekdayHours} onChange={(weekdayHours) => patch({ weekdayHours })} />
          <OptionalNumber label="或直接填工作日加班费" suffix="元" value={value.weekdayAmount} onChange={(weekdayAmount) => patch({ weekdayAmount })} />
          <OptionalNumber label="休息日小时" value={value.restdayHours} onChange={(restdayHours) => patch({ restdayHours })} />
          <OptionalNumber label="或直接填休息日加班费" suffix="元" value={value.restdayAmount} onChange={(restdayAmount) => patch({ restdayAmount })} />
          <OptionalNumber label="法定节假日小时" value={value.holidayHours} onChange={(holidayHours) => patch({ holidayHours })} />
          <OptionalNumber label="或直接填节假日加班费" suffix="元" value={value.holidayAmount} onChange={(holidayAmount) => patch({ holidayAmount })} />
        </div>
        <label className="flex items-center gap-2 text-sm text-[#1E3A5F]">
          <input type="checkbox" checked={value.restdayCompensated} onChange={(event) => patch({ restdayCompensated: event.target.checked })} />
          休息日已安排补休
        </label>
        <label className="flex items-center gap-2 text-sm text-[#1E3A5F]">
          <input type="checkbox" checked={value.includeOvertimeInBase} onChange={(event) => patch({ includeOvertimeInBase: event.target.checked })} />
          把已算出的未付加班费按 12 个月分摊计入补偿基数
        </label>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <OptionalNumber label="个人卡、微信或现金私发合计" suffix="近 12 个月，元" value={value.privatePayTotal} onChange={(privatePayTotal) => patch({ privatePayTotal })} />
        <OptionalNumber label="个税少扣金额" suffix="元，不是处罚决定" value={value.taxShortfall} onChange={(taxShortfall) => patch({ taxShortfall })} />
        <OptionalNumber label="克扣或拖欠工资" suffix="元" value={value.wageArrears} onChange={(wageArrears) => patch({ wageArrears })} />
        <OptionalNumber label="押金或保证金" suffix="元" value={value.depositAmount} onChange={(depositAmount) => patch({ depositAmount })} />
      </div>
      <label className="mt-3 flex items-start gap-2 text-sm text-[#1E3A5F]">
        <input type="checkbox" className="mt-1" checked={value.unilateralPayCut} onChange={(event) => patch({ unilateralPayCut: event.target.checked })} />
        调岗降薪未经协商（不是「不能胜任必须先调岗」那一项）
      </label>
      <label className="mt-2 flex items-start gap-2 text-sm text-[#1E3A5F]">
        <input type="checkbox" className="mt-1" checked={value.documentWithheld} onChange={(event) => patch({ documentWithheld: event.target.checked })} />
        扣押证件或档案
      </label>

      <div className="mt-4 space-y-2">
        <label className="flex items-center gap-2 text-sm font-medium text-[#1E3A5F]">
          <input type="checkbox" checked={value.nonCompete} onChange={(event) => patch({ nonCompete: event.target.checked })} />
          约定了竞业限制
        </label>
        {value.nonCompete ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <OptionalNumber label="约定月补偿" suffix="元" value={value.nonCompeteAgreedMonthly} onChange={(nonCompeteAgreedMonthly) => patch({ nonCompeteAgreedMonthly })} />
            <OptionalNumber label="实付月补偿" suffix="元" value={value.nonCompetePaidMonthly} onChange={(nonCompetePaidMonthly) => patch({ nonCompetePaidMonthly })} />
            <OptionalNumber label="不足月数" value={value.nonCompeteShortMonths} onChange={(nonCompeteShortMonths) => patch({ nonCompeteShortMonths })} />
          </div>
        ) : null}
        <p className="text-xs leading-5 text-[#6d6256]">三个数没填全，就不乘出竞业补偿差额。不到位时，员工可能主张不再履行竞业，各地宽限期不同。</p>
      </div>
    </section>
  );
}
