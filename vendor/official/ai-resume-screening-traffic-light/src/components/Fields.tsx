import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { parseOpenNumber, parseSalaryYuan, parseScoreLine } from "../engine/parse";
import { joinKeywords, splitKeywords } from "../engine/text";

type Kind = "salary" | "score" | "months" | "count" | "years" | "hopYears";

function parseKind(raw: string, kind: Kind): number | null {
  if (kind === "salary") {
    const value = parseSalaryYuan(raw);
    if (value == null || value > 100_000_000) return null;
    return value;
  }
  if (kind === "score") return parseScoreLine(raw);
  if (kind === "hopYears") return parseOpenNumber(raw, 30);
  if (kind === "count") return parseOpenNumber(raw, 50);
  if (kind === "months") return parseOpenNumber(raw, 240);
  return parseOpenNumber(raw, 60);
}

function invalidMessage(kind: Kind): string {
  if (kind === "salary") return "请填写不带单位的数字，例如 22000。";
  if (kind === "score") return "分数线请填写 0 到 100 的整数。";
  if (kind === "months") return "请填写 0 到 240 的月数。";
  if (kind === "hopYears") return "请填写 0 到 30 的年数。";
  if (kind === "count") return "请填写 0 到 50 的次数。";
  return "请填写 0 到 60 的年限。";
}

export function NumberField({
  label,
  value,
  kind,
  suffix,
  onCommit,
  onInvalid,
}: {
  label: string;
  value: number;
  kind: Kind;
  suffix?: string;
  onCommit: (value: number) => boolean;
  onInvalid?: (message: string) => void;
}) {
  const [text, setText] = useState(String(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(String(value));
  }, [value]);

  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <span className="flex items-center gap-2">
        <input
          className="w-full rounded-lg border border-line bg-white px-3 py-2"
          inputMode="decimal"
          value={text}
          onFocus={() => {
            focused.current = true;
          }}
          onChange={(event) => setText(event.target.value)}
          onBlur={(event) => {
            focused.current = false;
            if (event.currentTarget.dataset.escape === "1") {
              delete event.currentTarget.dataset.escape;
              setText(String(value));
              return;
            }
            const parsed = parseKind(text, kind);
            if (parsed == null) {
              setText(String(value));
              onInvalid?.(invalidMessage(kind));
              return;
            }
            const accepted = onCommit(parsed);
            setText(String(accepted ? parsed : value));
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.dataset.escape = "1";
              setText(String(value));
              event.currentTarget.blur();
            } else if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
        {suffix ? <span className="whitespace-nowrap text-muted">{suffix}</span> : null}
      </span>
    </label>
  );
}

export function KeywordField({
  label,
  value,
  hint,
  onCommit,
}: {
  label: string;
  value: string[];
  hint?: string;
  onCommit: (value: string[]) => void;
}) {
  const committed = joinKeywords(value);
  const [text, setText] = useState(committed);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(committed);
  }, [committed]);

  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      {hint ? <span className="mb-1 block text-xs leading-5 text-muted">{hint}</span> : null}
      <textarea
        className="min-h-16 w-full rounded-lg border border-line bg-white px-3 py-2"
        value={text}
        onFocus={() => {
          focused.current = true;
        }}
        onChange={(event) => setText(event.target.value)}
        onBlur={(event) => {
          focused.current = false;
          if (event.currentTarget.dataset.escape === "1") {
            delete event.currentTarget.dataset.escape;
            setText(committed);
            return;
          }
          onCommit(splitKeywords(text));
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.dataset.escape = "1";
            setText(committed);
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

export function TextCommit({
  label,
  value,
  multiline,
  onCommit,
}: {
  label?: string;
  value: string;
  multiline?: boolean;
  onCommit: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);
  const className = "w-full rounded-lg border border-line bg-white px-3 py-2";
  function onFocus() {
    focused.current = true;
  }
  function onChange(event: { target: { value: string } }) {
    setText(event.target.value);
  }
  function onBlur(event: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) {
    focused.current = false;
    if (event.currentTarget.dataset.escape === "1") {
      delete event.currentTarget.dataset.escape;
      setText(value);
      return;
    }
    onCommit(text.trim());
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.dataset.escape = "1";
    setText(value);
    event.currentTarget.blur();
  }
  return (
    <label className="block text-sm">
      {label ? <span className="mb-1 block text-muted">{label}</span> : null}
      {multiline ? (
        <textarea className={`${className} min-h-20`} value={text} onFocus={onFocus} onChange={onChange} onBlur={onBlur} onKeyDown={onKeyDown} />
      ) : (
        <input className={className} value={text} onFocus={onFocus} onChange={onChange} onBlur={onBlur} onKeyDown={onKeyDown} />
      )}
    </label>
  );
}
