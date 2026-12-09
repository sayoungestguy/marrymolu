"use client";

import { Gift, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { saveGiftScenarios } from "../actions";
import { scenarioResult } from "../calc";
import { centsToInput, formatMoney, parseMoney } from "../money";
import type { GiftScenario } from "../types";
import { HelpTip } from "@/components/shared/HelpTip";
import { Spinner } from "@/components/shared/Spinner";
import { ui } from "@/lib/ui";

/** Low / Mid / High gift scenarios against the expected cost. Editable; saved for everyone on the project. */
export function GiftPanel({ pid, initial, cost, currency, canEdit, banquetGuests }: {
  pid: string; initial: GiftScenario[]; cost: number; currency: string; canEdit: boolean; banquetGuests: number;
}) {
  const [scenarios, setScenarios] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const money = (c: number) => formatMoney(c, currency);
  const update = (si: number, li: number, patch: Partial<GiftScenario["lines"][number]>) => {
    setDirty(true);
    setScenarios((ss) => ss.map((s, i) => (i !== si ? s : { ...s, lines: s.lines.map((l, j) => (j === li ? { ...l, ...patch } : l)) })));
  };
  const addLine = (si: number) => { setDirty(true); setScenarios((ss) => ss.map((s, i) => (i === si && s.lines.length < 10 ? { ...s, lines: [...s.lines, { label: "Other guests", guests: 0, amount: 10000 }] } : s))); };
  const removeLine = (si: number, li: number) => { setDirty(true); setScenarios((ss) => ss.map((s, i) => (i === si && s.lines.length > 1 ? { ...s, lines: s.lines.filter((_, j) => j !== li) } : s))); };

  return (
    <details className="rounded-xl border border-line bg-surface p-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium">
        <Gift className="h-5 w-5 text-accent" /> Gift (ang bao) estimate
        <HelpTip topic="budgetGifts" className="-my-2" />
      </summary>
      <p className="mb-3 mt-1 text-sm text-muted">Compared with your expected cost of <b className="text-foreground">{money(cost)}</b>. You have {banquetGuests} banquet guests on the list.</p>
      <div className="grid gap-4 md:grid-cols-3">
        {scenarios.map((s, si) => {
          const r = scenarioResult(s, cost);
          return (
            <section key={si} className="rounded-lg border border-line p-3">
              <h3 className="font-display text-xl font-semibold">{s.name}</h3>
              <ul className="mt-2 space-y-2">
                {s.lines.map((l, li) => (
                  <li key={li} className="grid grid-cols-[1fr_auto] gap-1 text-sm">
                    <input value={l.label} onChange={(e) => update(si, li, { label: e.target.value.slice(0, 40) })} disabled={!canEdit} aria-label="Group" className="col-span-2 rounded border border-line bg-surface px-2 py-1.5 text-base" />
                    <span className="flex items-center gap-1">
                      <input value={l.guests} onChange={(e) => update(si, li, { guests: Math.max(0, Math.min(5000, Math.floor(Number(e.target.value) || 0))) })} disabled={!canEdit} inputMode="numeric" aria-label="Guests" className="w-16 rounded border border-line bg-surface px-2 py-1.5 text-base" />
                      × <input defaultValue={centsToInput(l.amount)} onChange={(e) => { const c = parseMoney(e.target.value); if (typeof c === "number" && c <= 10_000_00) update(si, li, { amount: c }); }} disabled={!canEdit} inputMode="decimal" aria-label="Average gift" className="w-20 rounded border border-line bg-surface px-2 py-1.5 text-base" />
                    </span>
                    {canEdit && s.lines.length > 1 && (
                      <button type="button" onClick={() => removeLine(si, li)} aria-label="Remove line" className="grid h-9 w-9 place-items-center rounded text-muted hover:bg-foreground/5"><X className="h-4 w-4" /></button>
                    )}
                  </li>
                ))}
              </ul>
              {canEdit && <button type="button" onClick={() => addLine(si)} className="mt-1 inline-flex min-h-9 items-center gap-1 text-sm text-accent"><Plus className="h-4 w-4" /> Add group</button>}
              <dl className="mt-3 space-y-0.5 border-t border-line pt-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Gifts</dt><dd className="tabular-nums">{money(r.gifts)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Net cost</dt><dd className={`font-bold tabular-nums ${r.net < 0 ? "text-primary dark:text-foreground" : ""}`}>{money(Math.abs(r.net))}{r.net < 0 ? " surplus" : ""}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Covered</dt><dd className="tabular-nums">{Math.round(r.recover * 100)}%</dd></div>
              </dl>
            </section>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      {canEdit && dirty && (
        <button type="button" disabled={pending} className={`${ui.btn} mt-3`}
          onClick={() => start(async () => {
            const r = await saveGiftScenarios(pid, scenarios).catch(() => ({ error: "Couldn't save. Check your connection." }));
            setError(r.error);
            if (!r.error) setDirty(false);
          })}>
          {pending && <Spinner />}{pending ? "Saving…" : "Save estimate"}
        </button>
      )}
    </details>
  );
}
