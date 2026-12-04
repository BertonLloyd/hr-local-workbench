import { useRef, useState } from "react";
import { commitNumericDraft } from "../engine/money";
import { Input, Label } from "./ui";

interface NumericFieldProps {
  label: string;
  value: number;
  onCommit: (value: number) => void;
  hint?: string;
  suffix?: string;
}

export function NumericField({ label, value, onCommit, hint, suffix }: NumericFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelRef = useRef(false);
  const shown = draft ?? String(value);

  return (
    <label className="block min-w-0">
      <Label>
        {label}
        {suffix ? <span className="ml-1 text-xs font-normal text-[#8b8175]">{suffix}</span> : null}
      </Label>
      <Input
        inputMode="decimal"
        autoComplete="off"
        value={shown}
        aria-label={label}
        onFocus={() => setDraft(String(value))}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (cancelRef.current) {
            cancelRef.current = false;
            setDraft(null);
            return;
          }
          const next = commitNumericDraft(draft ?? String(value), value);
          setDraft(null);
          if (next !== value) onCommit(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            cancelRef.current = true;
            setDraft(null);
            event.currentTarget.blur();
          }
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      {hint ? <span className="mt-1 block text-xs leading-5 text-[#6d6256]">{hint}</span> : null}
    </label>
  );
}
