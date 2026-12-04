export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

function fail(error: string): ParseResult<never> {
  return { ok: false, error };
}

interface ReadOptions {
  allowNegative: boolean;
  strip: "plain" | "amount" | "days" | "rate";
}

function readNumber(raw: unknown, options: ReadOptions): ParseResult<number> {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return fail("不是有效数字");
    return { ok: true, value: raw };
  }
  if (typeof raw !== "string") return fail("不是有效数字");
  const original = raw.trim();
  if (original === "") return fail("不能为空");
  let text = original.replace(/,/g, "").replace(/，/g, "").replace(/\s+/g, "");
  if (options.strip === "amount") {
    if (/[万亿]/.test(text)) {
      return fail(`「${original}」请直接填写元，不要带单位，原值未改`);
    }
    text = text.replace(/^[￥¥]/, "").replace(/元$/, "");
  } else if (options.strip === "days") {
    text = text.replace(/天$/, "");
  } else if (options.strip === "rate") {
    text = text.replace(/%$|％$/, "");
  }
  const pattern = options.allowNegative ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/;
  if (!pattern.test(text)) {
    return fail(`「${original}」不是有效数字，未改成其他数字`);
  }
  const value = Number(text);
  if (!Number.isFinite(value)) return fail("不是有效数字");
  return { ok: true, value };
}

function bound(
  value: number,
  min: number,
  max: number,
  integer: boolean,
): ParseResult<number> {
  if (integer && !Number.isInteger(value)) {
    return fail(`须为整数，原值 ${value} 未取整、也未改成其他数字`);
  }
  if (value < min || value > max) {
    return fail(`超出可接受范围，原值 ${value} 未改成其他数字`);
  }
  return { ok: true, value };
}

export function parseAmount(raw: unknown): ParseResult<number> {
  const read = readNumber(raw, { allowNegative: false, strip: "amount" });
  if (!read.ok) return read;
  return bound(read.value, 0, 1_000_000_000_000_000, false);
}

export function parseHeadcount(raw: unknown): ParseResult<number> {
  const read = readNumber(raw, { allowNegative: false, strip: "plain" });
  if (!read.ok) return read;
  return bound(read.value, 0, 1_000_000_000, true);
}

export function parseDays(raw: unknown): ParseResult<number> {
  const read = readNumber(raw, { allowNegative: false, strip: "days" });
  if (!read.ok) return read;
  return bound(read.value, 0, 100_000, false);
}

export function parseRate(raw: unknown): ParseResult<number> {
  const read = readNumber(raw, { allowNegative: false, strip: "rate" });
  if (!read.ok) return read;
  return bound(read.value, 0, 100, false);
}

export function parseTarget(raw: unknown): ParseResult<number> {
  const read = readNumber(raw, { allowNegative: true, strip: "rate" });
  if (!read.ok) return read;
  return bound(read.value, -100, 1000, false);
}

export function parseTenureMonth(raw: unknown): ParseResult<number> {
  const read = readNumber(raw, { allowNegative: false, strip: "plain" });
  if (!read.ok) return read;
  return bound(read.value, 0, 1200, true);
}

export function parseReviewYear(raw: unknown): ParseResult<number> {
  const read = readNumber(raw, { allowNegative: false, strip: "plain" });
  if (!read.ok) return read;
  return bound(read.value, 1990, 2100, true);
}

export function parseMonth(raw: unknown): ParseResult<number> {
  if (typeof raw === "number") return bound(raw, 1, 12, true);
  if (typeof raw !== "string") return fail("月份无法识别");
  const original = raw.trim();
  if (original === "") return fail("不能为空");
  const ym = original.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (ym) return bound(Number(ym[2]), 1, 12, true);
  const mon = original.match(/^(\d{1,2})\s*月?$/);
  if (mon) return bound(Number(mon[1]), 1, 12, true);
  return fail(`「${original}」不是 1 到 12 的月份，未改成其他数字`);
}

export function parseIsoDate(raw: unknown): ParseResult<string> {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return fail("日期无法识别");
    const y = raw.getUTCFullYear();
    const m = raw.getUTCMonth() + 1;
    const d = raw.getUTCDate();
    return { ok: true, value: formatChecked(y, m, d) };
  }
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 20000 || raw > 80000) {
      return fail("日期无法识别，未改成其他数字");
    }
    const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(raw) * 86400000);
    return {
      ok: true,
      value: formatChecked(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate()),
    };
  }
  if (typeof raw !== "string") return fail("日期无法识别");
  const original = raw.trim();
  if (original === "") return fail("不能为空");
  const matched = original.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (!matched) return fail(`「${original}」日期格式应为年-月-日，未改成其他日期`);
  return finishDate(Number(matched[1]), Number(matched[2]), Number(matched[3]), original);
}

function formatChecked(year: number, month: number, day: number): string {
  const result = finishDate(year, month, day, `${year}-${month}-${day}`);
  return result.ok ? result.value : `${year}-${pad2(month)}-${pad2(day)}`;
}

function finishDate(year: number, month: number, day: number, original: string): ParseResult<string> {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return fail(`「${original}」不是有效日期，未改成其他日期`);
  }
  const iso = `${year}-${pad2(month)}-${pad2(day)}`;
  const check = new Date(`${iso}T00:00:00Z`);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return fail(`「${original}」不是有效日期，未改成其他日期`);
  }
  return { ok: true, value: iso };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function parseLeaveType(raw: unknown): ParseResult<"主动" | "被动" | null> {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const text = String(raw).trim();
  if (text === "" || text === "在职" || text === "无" || text === "—" || text === "-") {
    return { ok: true, value: null };
  }
  if (["主动", "辞职", "自离", "个人原因"].includes(text)) return { ok: true, value: "主动" };
  if (["被动", "辞退", "协商解除", "公司劝退", "优化"].includes(text)) {
    return { ok: true, value: "被动" };
  }
  return fail(`「${text}」无法对应主动或被动，未改成其他类型`);
}

export function commitCycleText(
  current: number | null,
  text: string,
): { cycle: number | null; error: string | null } {
  if (text.trim() === "") return { cycle: null, error: null };
  const parsed = parseDays(text);
  if (!parsed.ok) return { cycle: current, error: parsed.error };
  return { cycle: parsed.value, error: null };
}
