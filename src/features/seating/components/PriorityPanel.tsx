"use client";

import { BarChart3 } from "lucide-react";
import { useState } from "react";
import { fmtSeats, keptTotals, PRIORITY_LABEL, priorityBreakdown, tablesNeeded, type EventCounts, type PriorityKey } from "../headcount";
import type { GuestDTO } from "../types";
import type { KidRule } from "@/features/projects/types";
import { HelpTip } from "@/components/shared/HelpTip";

const KEYS: PriorityKey[] = ["A", "B", "C", "none"];
const LABEL: Record<PriorityKey, string> = { A: `A · ${PRIORITY_LABEL.A}`, B: `B · ${PRIORITY_LABEL.B}`, C: `C · ${PRIORITY_LABEL.C}`, none: "Not rated" };

function EventTable({ title, counts, keep, onToggle, kidRule, perTable }: {
  title: string; counts: EventCounts; keep: Set<PriorityKey>; onToggle: (k: PriorityKey) => void; kidRule: KidRule | null; perTable?: number;
}) {
  const kept = keptTotals(counts, keep);
  const all = keptTotals(counts, new Set(KEYS));
  return (
    <div className="min-w-0 flex-1">
      <h3 className="mb-2 font-display text-xl font-semibold">{title}</h3>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted">
          <tr><th className="py-1 font-normal">Keep</th><th className="font-normal">Priority</th><th className="text-right font-normal">Guests</th>{perTable !== undefined && <th className="text-right font-normal">Seats</th>}</tr>
        </thead>
        <tbody>
          {KEYS.map((k) => (
            <tr key={k} className={`border-t border-line ${keep.has(k) ? "" : "text-muted line-through"}`}>
              <td className="py-1.5">
                <input type="checkbox" checked={keep.has(k)} onChange={() => onToggle(k)} aria-label={`Keep ${title} ${LABEL[k]}`} className="h-5 w-5 accent-primary" />
              </td>
              <td>{LABEL[k]}</td>
              <td className="text-right tabular-nums">{counts[k].guests}{kidRule && counts[k].kids > 0 && <span className="text-xs text-muted"> ({counts[k].kids}👶)</span>}</td>
              {perTable !== undefined && <td className="text-right tabular-nums">{fmtSeats(counts[k].seats)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 rounded-lg bg-blush px-3 py-2 text-sm">
        <b className="font-display text-2xl tabular-nums">{kept.guests}</b> guests
        {kept.guests !== all.guests && <span className="text-muted"> (−{all.guests - kept.guests} from {all.guests})</span>}
        {perTable !== undefined && (
          <div className="text-xs text-muted">
            {kidRule && kept.kids > 0 ? `${kept.guests - kept.kids} adults + ${kept.kids} young children = ` : ""}
            <b className="text-foreground">{fmtSeats(kept.seats)} seats</b> · about <b className="text-foreground">{tablesNeeded(kept.seats, perTable)}</b> tables of {perTable}
          </div>
        )}
      </div>
    </div>
  );
}

/** "What if?" headcounts by invitation priority, with toggles to see the effect of dropping a level. */
export function PriorityPanel({ guests, kidRule, hasChurch, seatsPerTable }: { guests: GuestDTO[]; kidRule: KidRule | null; hasChurch: boolean; seatsPerTable: number }) {
  const { church, banquet } = priorityBreakdown(guests, kidRule);
  const [keepChurch, setKeepChurch] = useState<Set<PriorityKey>>(new Set(KEYS));
  const [keepBanquet, setKeepBanquet] = useState<Set<PriorityKey>>(new Set(KEYS));
  const [perTable, setPerTable] = useState(seatsPerTable);
  const flip = (set: Set<PriorityKey>, k: PriorityKey) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); return n; };
  return (
    <details className="rounded-xl border border-line bg-surface p-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium">
        <BarChart3 className="h-5 w-5 text-primary dark:text-foreground" /> Numbers by priority · what if?
        <HelpTip topic="priority" className="-my-2" />
      </summary>
      <p className="mb-3 mt-1 text-sm text-muted">Untick a priority to see the headcount without those guests. Nothing is changed or deleted. Declined guests aren&rsquo;t counted.</p>
      <div className="flex flex-col gap-6 md:flex-row">
        {hasChurch && <EventTable title="Church" counts={church} keep={keepChurch} onToggle={(k) => setKeepChurch((s) => flip(s, k))} kidRule={kidRule} />}
        <EventTable title="Banquet" counts={banquet} keep={keepBanquet} onToggle={(k) => setKeepBanquet((s) => flip(s, k))} kidRule={kidRule} perTable={perTable} />
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-muted">
        Seats per banquet table
        <input type="number" min={1} max={50} value={perTable} onChange={(e) => setPerTable(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} inputMode="numeric" className="w-20 rounded-lg border border-line bg-surface px-2 py-1.5 text-base" />
      </label>
    </details>
  );
}
