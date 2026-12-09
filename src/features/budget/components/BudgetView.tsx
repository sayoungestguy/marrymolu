"use client";

import { AlertTriangle, Check, ChevronDown, Download, Plus, Search, Settings2, Wallet } from "lucide-react";
import { useActionState, useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { saveBudgetSettings, setPaymentPaid } from "../actions";
import { balanceOf, byCategory, defaultScenarios, expectedCost, itemTotal, paidOf, payerSplit, totalsOf, upcomingPayments } from "../calc";
import { BUDGET_EXPORT_WIDTHS, budgetExportRows } from "../export";
import { centsToInput, formatMoney } from "../money";
import { ITEM_STATUSES, STATUS_LABEL, type BudgetSettings, type CategoryDTO, type ItemDTO, type ItemStatus } from "../types";
import { GiftPanel } from "./GiftPanel";
import { ImportBudgetButton } from "./ImportBudgetDialog";
import { ItemDialog } from "./ItemDialog";
import { HelpTip } from "@/components/shared/HelpTip";
import { Modal } from "@/components/shared/Modal";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { formatDate, todayISO } from "@/lib/dates";
import { downloadCsv, downloadXlsx } from "@/lib/spreadsheet";
import { ui } from "@/lib/ui";

const STATUS_TONE: Record<ItemStatus, string> = {
  idea: "bg-foreground/5 text-muted",
  quoted: "bg-gold/20 text-foreground",
  booked: "bg-blush text-accent",
  paid: "bg-primary text-primary-foreground",
  not_needed: "bg-foreground/5 text-muted line-through",
};

type Dialog = { kind: "item"; item?: ItemDTO; category?: string } | { kind: "settings" } | null;

function Bar({ value, max, tone = "bg-primary" }: { value: number; max: number; tone?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10"><div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} /></div>;
}

export function BudgetView({
  pid, canEdit, categories, items, settings, banquetGuests,
}: {
  pid: string; canEdit: boolean; categories: CategoryDTO[]; items: ItemDTO[]; settings: BudgetSettings; banquetGuests: number;
}) {
  const currency = settings.currency;
  const money = useCallback((c: number) => formatMoney(c, currency), [currency]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [excluded, setExcluded] = useState<Set<string>>(new Set()); // what-if: categories left out of the totals
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ItemStatus | "">("");
  const [error, setError] = useState<string>();
  const [, start] = useTransition();
  const close = useCallback(() => setDialog(null), []);
  const today = todayISO();

  // Keep an open item dialog in sync with fresh server data (e.g. after adding a payment).
  const openItem = dialog?.kind === "item" && dialog.item ? items.find((i) => i.externalId === dialog.item!.externalId) : undefined;
  const catName = useMemo(() => new Map(categories.map((c) => [c.externalId, c.name])), [categories]);
  const counted = items.filter((i) => !excluded.has(i.categoryExternalId));
  const totals = totalsOf(counted);
  const allTotals = totalsOf(items);
  const budget = settings.total;
  const left = budget === null ? null : budget - totals.expected;
  const groups = byCategory(categories, items);
  const due = upcomingPayments(items, today, 60);
  const payers = payerSplit(items);
  const payerNames = payers.map((p) => p.payer).filter((p) => p !== "Not recorded");
  const needle = q.trim().toLowerCase();
  const shown = (i: ItemDTO) => (!status || i.status === status) && (!needle || [i.name, i.vendor, i.notes, catName.get(i.categoryExternalId)].some((v) => v?.toLowerCase().includes(needle)));

  const markPaid = (paymentId: string) => {
    setError(undefined);
    start(async () => {
      const r = await setPaymentPaid(pid, paymentId, true, today).catch(() => ({ error: "Couldn't save. Check your connection." }));
      if (r.error) setError(r.error);
    });
  };
  const toggleCategory = (id: string) => setExcluded((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const file = `marrymolu-budget-${today}`;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${ui.h1} flex items-center gap-1`}>Budget<HelpTip topic="budget" /></h1>
          <p className={ui.muted}>{allTotals.items} items · {categories.length} categories</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && <ImportBudgetButton pid={pid} currency={currency} hasItems={items.length > 0} />}
          {items.length > 0 && (
            <details className="relative">
              <summary className={`${ui.btnGhost} list-none`}><Download className="h-4 w-4" /> Export</summary>
              <div className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg">
                <button className="flex min-h-11 w-full items-center px-4 text-left text-sm hover:bg-foreground/5" onClick={() => void downloadXlsx(budgetExportRows(categories, items), `${file}.xlsx`, BUDGET_EXPORT_WIDTHS)}>Excel (.xlsx)</button>
                <button className="flex min-h-11 w-full items-center px-4 text-left text-sm hover:bg-foreground/5" onClick={() => downloadCsv(budgetExportRows(categories, items), `${file}.csv`)}>CSV</button>
              </div>
            </details>
          )}
          {canEdit && <button onClick={() => setDialog({ kind: "settings" })} className={ui.btnGhost} aria-label="Budget settings"><Settings2 className="h-4 w-4" /><span className="hidden sm:inline">Settings</span></button>}
          {canEdit && <button onClick={() => setDialog({ kind: "item" })} className={ui.btn}><Plus className="h-4 w-4" /> Item</button>}
        </div>
      </header>

      {/* Summary */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={ui.card}>
          <p className="text-sm text-muted">Total budget</p>
          <p className="font-display text-3xl font-semibold tabular-nums">{budget === null ? "–" : money(budget)}</p>
          {left !== null ? (
            <p className={`text-sm ${left < 0 ? "font-bold text-danger" : "text-muted"}`}>{left < 0 ? `${money(-left)} over` : `${money(left)} left`}</p>
          ) : canEdit && <button onClick={() => setDialog({ kind: "settings" })} className="text-sm text-accent underline">Set your budget</button>}
          {budget !== null && <Bar value={totals.expected} max={budget} tone={left !== null && left < 0 ? "bg-danger" : "bg-primary"} />}
        </div>
        <div className={ui.card}>
          <p className="text-sm text-muted">Expected cost</p>
          <p className="font-display text-3xl font-semibold tabular-nums">{money(totals.expected)}</p>
          <p className="text-sm text-muted">{money(totals.committed)} quoted · {money(totals.estimate)} budgeted</p>
        </div>
        <div className={ui.card}>
          <p className="text-sm text-muted">Paid</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-primary dark:text-foreground">{money(totals.paid)}</p>
          <Bar value={totals.paid} max={totals.paid + totals.toPay} />
        </div>
        <div className={ui.card}>
          <p className="text-sm text-muted">Still to pay</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-accent">{money(totals.toPay)}</p>
          <p className="text-sm text-muted">on quoted items</p>
        </div>
      </section>
      {excluded.size > 0 && (
        <p className="rounded-lg bg-gold/15 px-3 py-2 text-sm">
          What-if: leaving out {[...excluded].map((id) => catName.get(id)).join(", ")}. Expected cost with everything: {money(allTotals.expected)}.{" "}
          <button className="text-accent underline" onClick={() => setExcluded(new Set())}>Count everything</button>
        </p>
      )}

      {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      {(due.length > 0 || payers.length > 0) && (
        <section className="grid gap-3 md:grid-cols-[2fr_1fr]">
          {due.length > 0 && (
            <div className={ui.card}>
              <h2 className="mb-2 font-display text-xl font-semibold">Payments due</h2>
              <ul className="divide-y divide-line">
                {due.slice(0, 8).map((p) => (
                  <li key={p.externalId} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <span className={`w-24 shrink-0 ${p.overdue ? "font-bold text-accent" : "text-muted"}`}>
                      {p.overdue && <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />}{formatDate(p.dueDate)}
                    </span>
                    <span className="min-w-0 flex-1"><b>{p.itemName}</b> · {p.label}</span>
                    <span className="tabular-nums">{money(p.amount)}</span>
                    {canEdit && <button onClick={() => markPaid(p.externalId)} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line px-3"><Check className="h-4 w-4" /> Paid</button>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {payers.length > 0 && (
            <div className={ui.card}>
              <h2 className="mb-2 font-display text-xl font-semibold">Who has paid</h2>
              <ul className="space-y-2 text-sm">
                {payers.map((p) => (
                  <li key={p.payer}>
                    <div className="flex justify-between"><span>{p.payer}</span><b className="tabular-nums">{money(p.amount)}</b></div>
                    <Bar value={p.amount} max={totals.paid || 1} tone="bg-accent" />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items, vendors, notes" aria-label="Search budget" className={`${ui.input} pl-9`} />
          </label>
          <select value={status} onChange={(e) => setStatus(e.target.value as ItemStatus | "")} aria-label="Status" className={`${ui.input} w-auto`}>
            <option value="">All statuses</option>
            {ITEM_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </div>
      )}

      {items.length === 0 ? (
        <div className={`${ui.card} space-y-2 py-10 text-center`}>
          <Wallet className="mx-auto h-8 w-8 text-accent" />
          <p className="font-display text-2xl">Start your budget</p>
          <p className="text-sm text-muted">Import the budget sheet you already have, or add items one by one.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map(({ category, items: list, totals: t }) => {
            const visible = list.filter(shown);
            if (!visible.length) return null;
            const off = excluded.has(category.externalId);
            return (
              <details key={category.externalId} open className={`group rounded-xl border border-line bg-surface ${off ? "opacity-60" : ""}`}>
                <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180" />
                  <span className="min-w-0 flex-1 font-display text-xl font-semibold">{category.name}</span>
                  <span className="text-sm tabular-nums">
                    {money(t.expected)}
                    {t.estimate > 0 && t.committed > t.estimate && <span className="ml-1 text-xs text-danger">(+{money(t.committed - t.estimate)} vs budget)</span>}
                  </span>
                  <label className="flex items-center gap-1 text-xs text-muted" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={!off} onChange={() => toggleCategory(category.externalId)} className="h-4 w-4 accent-primary" /> Count
                  </label>
                </summary>
                <ul className="divide-y divide-line border-t border-line">
                  {visible.map((i) => {
                    const total = itemTotal(i);
                    const over = i.estimate !== null && total !== null && total > i.estimate;
                    return (
                      <li key={i.externalId}>
                        <button onClick={() => setDialog({ kind: "item", item: i, category: category.name })} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-foreground/5">
                          <span className="min-w-0">
                            <span className="font-medium">{i.name}</span>
                            <span className={`ml-2 inline-block rounded px-1.5 align-middle text-[11px] font-bold leading-5 ${STATUS_TONE[i.status]}`}>{STATUS_LABEL[i.status]}</span>
                            <span className="block text-xs text-muted">
                              {[i.quantityNote && `Qty ${i.quantityNote}`, i.vendor, i.estimate !== null && `Budget ${money(i.estimate)}`, i.taxRate ? `+${i.taxRate}%` : null].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          <span className="text-right text-sm tabular-nums">
                            <span className={`block font-bold ${over ? "text-danger" : ""}`}>{i.status === "not_needed" ? "–" : money(expectedCost(i))}</span>
                            {paidOf(i) > 0 && <span className="block text-xs text-primary dark:text-foreground">{money(paidOf(i))} paid</span>}
                            {balanceOf(i) > 0 && paidOf(i) > 0 && <span className="block text-xs text-accent">{money(balanceOf(i))} to pay</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {canEdit && (
                  <button onClick={() => setDialog({ kind: "item", category: category.name })} className="flex min-h-11 w-full items-center gap-1 border-t border-line px-4 text-sm text-accent hover:bg-foreground/5">
                    <Plus className="h-4 w-4" /> Add to {category.name}
                  </button>
                )}
              </details>
            );
          })}
          {groups.every(({ items: list }) => !list.some(shown)) && <p className={`${ui.card} py-8 text-center text-muted`}>No items match.</p>}
        </div>
      )}

      {items.length > 0 && (
        <GiftPanel pid={pid} initial={settings.scenarios ?? defaultScenarios(banquetGuests)} cost={totals.expected} currency={currency} canEdit={canEdit} banquetGuests={banquetGuests} />
      )}

      {dialog?.kind === "item" && (
        <ItemDialog
          pid={pid}
          item={openItem ?? dialog.item}
          categoryName={dialog.category}
          categories={categories.map((c) => c.name)}
          payers={payerNames}
          currency={currency}
          canEdit={canEdit}
          onClose={close}
        />
      )}
      {dialog?.kind === "settings" && <SettingsDialog pid={pid} settings={settings} onClose={close} />}
    </div>
  );
}

function SettingsDialog({ pid, settings, onClose }: { pid: string; settings: BudgetSettings; onClose: () => void }) {
  const [state, formAction] = useActionState(saveBudgetSettings.bind(null, pid), undefined);
  useEffect(() => { if (state?.message) onClose(); }, [state, onClose]);
  return (
    <Modal title="Budget settings" onClose={onClose}>
      <form action={formAction} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <label><span className={ui.label}>Total budget</span>
          <input name="total" inputMode="decimal" defaultValue={centsToInput(settings.total)} placeholder="e.g. 70000" autoFocus className={ui.input} /></label>
        <label><span className={ui.label}>Currency</span>
          <input name="currency" defaultValue={settings.currency} maxLength={3} autoCapitalize="characters" className={`${ui.input} uppercase`} /></label>
        <div className="sm:col-span-2"><SubmitButton className={ui.btn} pendingLabel="Saving…">Save</SubmitButton></div>
      </form>
    </Modal>
  );
}
