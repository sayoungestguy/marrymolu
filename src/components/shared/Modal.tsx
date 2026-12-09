"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Bottom sheet on phones, centred dialog on larger screens.
 * If the user has typed or changed anything inside, closing by tapping outside, Escape or ✕
 * first asks "Discard changes?". Submitting a form inside counts as saved. Code that calls `onClose` itself is not interrupted.
 * Pass `confirmDiscard={false}` for dialogs whose inputs aren't worth guarding.
 */
export function Modal({
  title, onClose, children, confirmDiscard = true,
}: { title: string; onClose: () => void; children: React.ReactNode; confirmDiscard?: boolean }) {
  const dirty = useRef(false);
  const [asking, setAsking] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);

  const requestClose = useCallback(() => {
    if (confirmDiscard && dirty.current) setAsking(true);
    else onClose();
  }, [confirmDiscard, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (asking) setAsking(false);
      else requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asking, requestClose]);

  useEffect(() => { if (asking) keepRef.current?.focus(); }, [asking]);

  const markDirty = () => { dirty.current = true; };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={requestClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onInput={markDirty}
        onChange={markDirty}
        onSubmit={() => { dirty.current = false; }}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold">{title}</h2>
          <button type="button" onClick={requestClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-foreground/5">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>

      {asking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={(e) => { e.stopPropagation(); setAsking(false); }}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="discard-title"
            aria-describedby="discard-body"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-line bg-surface p-5 shadow-xl"
          >
            <h3 id="discard-title" className="font-display text-2xl font-semibold">Discard changes?</h3>
            <p id="discard-body" className="mt-1 text-sm text-muted">You have unsaved changes in “{title}”. If you leave now they’ll be lost.</p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 font-medium text-danger transition hover:bg-danger/10">
                Discard
              </button>
              <button ref={keepRef} type="button" onClick={() => setAsking(false)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 font-bold text-primary-foreground transition hover:opacity-90">
                Keep editing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
