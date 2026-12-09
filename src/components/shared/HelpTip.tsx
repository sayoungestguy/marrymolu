"use client";

import { Info, X } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HELP, type HelpTopic } from "@/lib/help";

const SEEN_KEY = "mml-help-seen";
const readSeen = (): string[] => {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"); } catch { return []; }
};

/**
 * Small ⓘ button that explains a part of the app. Popover on larger screens, bottom sheet on phones.
 * Shows a pulsing dot until the user has opened that topic once (remembered in localStorage).
 */
export function HelpTip({ topic, className = "" }: { topic: HelpTopic; className?: string }) {
  const tip = HELP[topic];
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(true); // assume seen until we can read storage (avoids hydration mismatch)
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const wrap = useRef<HTMLSpanElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => setSeen(readSeen().includes(topic)), [topic]);

  const close = useCallback(() => setOpen(false), []);
  const show = () => {
    setPos(null);
    setOpen(true);
    if (!seen) {
      setSeen(true);
      try { localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...readSeen(), topic])])); } catch { /* private mode */ }
    }
  };

  // Phones (< 640px) get a bottom sheet. Larger screens get a card placed next to the button,
  // kept fully inside the viewport (flips above when there's no room below; scrolls if still too tall).
  const place = useCallback(() => {
    const btn = wrap.current?.getBoundingClientRect();
    const el = card.current;
    if (!btn || !el || window.innerWidth < 640) { setPos(null); return; }
    const m = 8, vw = window.innerWidth, vh = window.innerHeight;
    const width = Math.min(320, vw - m * 2);
    const left = Math.min(Math.max(m, btn.left), vw - width - m);
    const h = el.offsetHeight;
    const below = vh - btn.bottom - m, above = btn.top - m;
    const top = h <= below || below >= above ? btn.bottom + 4 : Math.max(m, btn.top - 4 - Math.min(h, above));
    setPos({ top, left, width, maxHeight: Math.max(below, above) - 4 });
  }, []);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);

  useEffect(() => {
    if (!open) return;
    card.current?.focus();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!wrap.current?.contains(t) && !card.current?.contains(t)) close();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, close, place]);

  return (
    <span ref={wrap} className={`relative inline-flex align-middle print:hidden ${className}`}>
      <button
        type="button"
        onClick={() => (open ? close() : show())}
        aria-label={`Help: ${tip.title}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className="relative grid h-11 w-11 place-items-center rounded-full text-muted transition hover:bg-foreground/5 hover:text-primary dark:hover:text-foreground"
      >
        <Info className="h-[18px] w-[18px]" />
        {!seen && (
          <span aria-hidden className="absolute right-2 top-2 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
          </span>
        )}
      </button>
      {open && createPortal(
        <>
          <span className="fixed inset-0 z-40 bg-black/30 sm:hidden" aria-hidden />
          <div
            ref={card}
            id={id}
            role="dialog"
            aria-label={tip.title}
            tabIndex={-1}
            style={pos ?? undefined}
            className={`fixed z-50 overflow-y-auto overscroll-contain border border-line bg-surface font-sans text-base font-normal not-italic text-foreground shadow-xl outline-none ${
              pos ? "rounded-xl p-4" : "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            }`}
          >
            <div className="mb-2 flex items-start gap-2 border-l-4 border-accent pl-3">
              <p className="flex-1 font-display text-xl font-semibold leading-tight">{tip.title}</p>
              <button type="button" onClick={close} aria-label="Close help" className="-mr-2 -mt-2 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-foreground/5">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-muted">{tip.body}</p>
            {"steps" in tip && tip.steps && (
              <ol className="mt-3 space-y-1.5 text-sm">
                {tip.steps.map((s, i) => (
                  <li key={s} className="flex gap-2">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-blush text-xs font-bold text-accent">{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            )}
            <button type="button" onClick={close} className="mt-4 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground sm:w-auto">
              Got it
            </button>
          </div>
        </>,
        document.body,
      )}
    </span>
  );
}
