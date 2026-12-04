import { useEffect, useRef, useState } from "react";

export function CommitInput({
  value,
  ariaLabel,
  onCommit,
  className,
}: {
  value: string;
  ariaLabel: string;
  onCommit: (text: string) => void;
  className?: string;
}) {
  const [text, setText] = useState(value);
  const origin = useRef(value);
  const skipBlur = useRef(false);

  useEffect(() => {
    origin.current = value;
    setText(value);
  }, [value]);

  return (
    <input
      aria-label={ariaLabel}
      value={text}
      className={className}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        skipBlur.current = true;
        setText(origin.current);
        event.currentTarget.blur();
      }}
      onBlur={() => {
        if (skipBlur.current) {
          skipBlur.current = false;
          setText(origin.current);
          return;
        }
        if (text !== origin.current) onCommit(text);
      }}
    />
  );
}
