"use client";

import { CalendarDays } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { fromDMY, maskDMY, toDMY } from "@/lib/dates";
import { ui } from "@/lib/ui";

/**
 * Date input shown as dd/mm/yyyy (typed, with slashes added automatically) plus a calendar button that opens
 * the device's date picker. Submits ISO yyyy-mm-dd under `name`, so server actions are unchanged.
 */
export function DateField({
  name, defaultValue = "", label, required, id, onChange,
}: { name: string; defaultValue?: string | null; label: string; required?: boolean; id?: string; onChange?: (iso: string) => void }) {
  const [text, setText] = useState(toDMY(defaultValue));
  const [iso, setIso] = useState(defaultValue ?? "");
  const [touched, setTouched] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const autoId = useId();
  const inputId = id ?? autoId;
  const parsed = fromDMY(text);
  const invalid = touched && parsed === null;

  useEffect(() => { if (parsed !== null) { setIso(parsed); onChange?.(parsed); } }, [parsed]); // eslint-disable-line react-hooks/exhaustive-deps

  const openPicker = () => {
    const el = picker.current;
    if (!el) return;
    try { el.showPicker(); } catch { el.focus(); el.click(); }
  };

  return (
    <div>
      <div className="relative">
        <input
          id={inputId}
          value={text}
          onChange={(e) => setText(maskDMY(e.target.value))}
          onBlur={() => setTouched(true)}
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/yyyy"
          maxLength={10}
          required={required}
          aria-label={label}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${inputId}-err` : undefined}
          className={`${ui.input} pr-12 ${invalid ? "border-danger" : ""}`}
        />
        <button type="button" onClick={openPicker} aria-label={`Pick ${label.toLowerCase()} from a calendar`}
          className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-primary">
          <CalendarDays className="h-5 w-5" />
        </button>
        {/* Hidden native picker; its value flows back into the dd/mm/yyyy text. */}
        <input
          ref={picker}
          type="date"
          tabIndex={-1}
          aria-hidden
          value={iso}
          onChange={(e) => { setText(toDMY(e.target.value)); setTouched(true); }}
          className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
        />
      </div>
      <input type="hidden" name={name} value={parsed ?? text} />
      {invalid && <p id={`${inputId}-err`} className="mt-1 text-xs text-danger">Use dd/mm/yyyy, e.g. 18/09/2027</p>}
    </div>
  );
}
