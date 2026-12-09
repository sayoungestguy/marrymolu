"use client";

import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteItem, deletePayment, saveItem, savePayment, setPaymentPaid } from "../actions";
import { balanceOf, itemTotal, paidOf } from "../calc";
import { centsToInput, formatMoney } from "../money";
import { ITEM_STATUSES, STATUS_LABEL, type ItemDTO, type PaymentDTO } from "../types";
import { DateField } from "@/components/shared/DateField";
import { Modal } from "@/components/shared/Modal";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { formatDate, todayISO } from "@/lib/dates";
import { ui } from "@/lib/ui";

const TAX_PRESETS = [{ label: "None", v: 0 }, { label: "GST 9%", v: 9 }, { label: "Service + GST 19.9%", v: 19.9 }];

export function ItemDialog({
  pid, item, categoryName, categories, payers, currency, canEdit, onClose,
}: {
  pid: string; item?: ItemDTO; categoryName?: string; categories: string[]; payers: string[]; currency: string; canEdit: boolean; onClose: () => void;
}) {
  const [state, formAction] = useActionState(saveItem.bind(null, pid, item?.externalId ?? null), undefined);
  const [busy, start] = useTransition();
  const [tax, setTax] = useState(String(item?.taxRate ?? 0));
  useEffect(() => { if (state?.message && !item) onClose(); }, [state, item, onClose]);
  const money = (c: number) => formatMoney(c, currency);

  return (
    <Modal title={item ? item.name : "Add budget item"} onClose={onClose}>
      <form action={formAction} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <label><span className={ui.label}>Category</span>
          <input name="category" required list="budget-categories" maxLength={60} defaultValue={categoryName ?? ""} placeholder="e.g. Banquet venue" disabled={!canEdit} className={ui.input} />
          <datalist id="budget-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist></label>
        <label><span className={ui.label}>Item</span>
          <input name="name" required maxLength={120} defaultValue={item?.name} placeholder="e.g. Hotel ballroom" disabled={!canEdit} className={ui.input} /></label>
        <label><span className={ui.label}>Budget</span>
          <input name="estimate" inputMode="decimal" defaultValue={centsToInput(item?.estimate)} placeholder="0" disabled={!canEdit} className={ui.input} /></label>
        <label><span className={ui.label}>Quoted price (before tax)</span>
          <input name="quoted" inputMode="decimal" defaultValue={centsToInput(item?.quoted)} placeholder="Leave blank until quoted" disabled={!canEdit} className={ui.input} /></label>
        <div className="sm:col-span-2">
          <span className={ui.label}>Tax / service charge</span>
          <div className="flex flex-wrap items-center gap-2">
            {TAX_PRESETS.map((p) => (
              <button key={p.v} type="button" disabled={!canEdit} onClick={() => setTax(String(p.v))} aria-pressed={Number(tax) === p.v}
                className={`min-h-10 rounded-full border px-3 text-sm ${Number(tax) === p.v ? "border-primary bg-primary text-primary-foreground" : "border-line"}`}>{p.label}</button>
            ))}
            <label className="flex items-center gap-1 text-sm">
              <input name="taxRate" value={tax} onChange={(e) => setTax(e.target.value)} inputMode="decimal" aria-label="Tax percent" disabled={!canEdit} className="w-20 rounded-lg border border-line bg-surface px-2 py-2 text-base" />%
            </label>
          </div>
        </div>
        <label><span className={ui.label}>Status</span>
          <select name="status" defaultValue={item?.status ?? "idea"} disabled={!canEdit} className={ui.input}>
            {ITEM_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select></label>
        <label><span className={ui.label}>Quantity</span>
          <input name="quantityNote" maxLength={40} defaultValue={item?.quantityNote ?? ""} placeholder="e.g. 200 pax, 5" disabled={!canEdit} className={ui.input} /></label>
        <label><span className={ui.label}>Vendor</span>
          <input name="vendor" maxLength={100} defaultValue={item?.vendor ?? ""} placeholder="e.g. TakePikChua" disabled={!canEdit} className={ui.input} /></label>
        <label><span className={ui.label}>Notes</span>
          <input name="notes" maxLength={500} defaultValue={item?.notes ?? ""} disabled={!canEdit} className={ui.input} /></label>
        {canEdit && (
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <SubmitButton className={ui.btn} pendingLabel="Saving…">{item ? "Save item" : "Add item"}</SubmitButton>
            {item && (
              <button type="button" disabled={busy} className={`${ui.btnDanger} ml-auto`}
                onClick={() => confirm(`Delete "${item.name}" and its payments?`) && start(async () => { await deleteItem(pid, item.externalId); onClose(); })}>
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </div>
        )}
      </form>

      {item && (
        <section className="mt-6 border-t border-line pt-5">
          <h3 className="font-display text-xl font-semibold">Payments</h3>
          <p className="mb-3 text-sm text-muted">
            {itemTotal(item) !== null
              ? <>Total {money(itemTotal(item)!)}{item.taxRate ? ` incl. ${item.taxRate}%` : ""} · paid {money(paidOf(item))} · <b className="text-foreground">{money(balanceOf(item))} to pay</b></>
              : <>Add a quoted price to track the balance. Paid so far: {money(paidOf(item))}</>}
          </p>
          <Payments pid={pid} item={item} payers={payers} currency={currency} canEdit={canEdit} />
        </section>
      )}
    </Modal>
  );
}

function Payments({ pid, item, payers, currency, canEdit }: { pid: string; item: ItemDTO; payers: string[]; currency: string; canEdit: boolean }) {
  const [editing, setEditing] = useState<PaymentDTO | "new" | null>(null);
  const [, start] = useTransition();
  const today = todayISO();
  return (
    <div className="space-y-2">
      {item.payments.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {item.payments.map((p) => (
            <li key={p.externalId} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <b>{p.label}</b> · {formatMoney(p.amount, currency)}
                <span className="block text-xs text-muted">
                  {p.isPaid ? `Paid${p.paidOn ? ` ${formatDate(p.paidOn)}` : ""}${p.paidBy ? ` by ${p.paidBy}` : ""}` : p.dueDate ? `Due ${formatDate(p.dueDate)}` : "No due date"}
                  {!p.isPaid && p.dueDate && p.dueDate < today && <b className="ml-1 text-accent">overdue</b>}
                </span>
              </span>
              {canEdit && (
                <>
                  <button type="button" onClick={() => start(async () => { await setPaymentPaid(pid, p.externalId, !p.isPaid, today); })} aria-pressed={p.isPaid}
                    className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-3 ${p.isPaid ? "border-primary bg-primary text-primary-foreground" : "border-line"}`}>
                    {p.isPaid ? <><Check className="h-4 w-4" /> Paid</> : "Mark paid"}
                  </button>
                  <button type="button" onClick={() => setEditing(p)} aria-label={`Edit ${p.label}`} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-foreground/5"><Pencil className="h-4 w-4" /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (editing ? (
        <PaymentForm key={editing === "new" ? "new" : editing.externalId} pid={pid} item={item} payment={editing === "new" ? undefined : editing} payers={payers} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" onClick={() => setEditing("new")} className={`${ui.btnGhost} w-full`}><Plus className="h-4 w-4" /> Add payment</button>
      ))}
    </div>
  );
}

function PaymentForm({ pid, item, payment, payers, onDone }: { pid: string; item: ItemDTO; payment?: PaymentDTO; payers: string[]; onDone: () => void }) {
  const [state, formAction] = useActionState(savePayment.bind(null, pid, item.externalId, payment?.externalId ?? null), undefined);
  const [paid, setPaid] = useState(payment?.isPaid ?? false);
  const [, start] = useTransition();
  useEffect(() => { if (state?.message) onDone(); }, [state, onDone]);
  const suggested = payment ? centsToInput(payment.amount) : centsToInput(balanceOf(item) || null);
  return (
    <form action={formAction} className="grid gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <label><span className={ui.label}>Label</span>
        <input name="label" list="payment-labels" maxLength={40} defaultValue={payment?.label ?? (item.payments.length ? "Balance" : "Deposit")} className={ui.input} />
        <datalist id="payment-labels"><option value="Deposit" /><option value="2nd instalment" /><option value="Balance" /></datalist></label>
      <label><span className={ui.label}>Amount</span>
        <input name="amount" required inputMode="decimal" defaultValue={suggested} className={ui.input} /></label>
      <div><span className={ui.label}>Due date</span><DateField name="dueDate" defaultValue={payment?.dueDate ?? ""} label="Due date" /></div>
      <label className="flex min-h-11 items-center gap-2 self-end text-sm">
        <input type="checkbox" name="isPaid" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="h-5 w-5 accent-primary" /> Already paid
      </label>
      {paid && (
        <>
          <div><span className={ui.label}>Paid on</span><DateField name="paidOn" defaultValue={payment?.paidOn ?? todayISO()} label="Paid on" /></div>
          <label><span className={ui.label}>Paid by</span>
            <input name="paidBy" list="payers" maxLength={40} defaultValue={payment?.paidBy ?? ""} placeholder="e.g. Joanne" className={ui.input} />
            <datalist id="payers">{payers.map((p) => <option key={p} value={p} />)}</datalist></label>
        </>
      )}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <SubmitButton className={ui.btn} pendingLabel="Saving…">{payment ? "Save payment" : "Add payment"}</SubmitButton>
        <button type="button" onClick={onDone} className={ui.btnGhost}>Cancel</button>
        {payment && (
          <button type="button" className={`${ui.btnDanger} ml-auto`}
            onClick={() => confirm("Delete this payment?") && start(async () => { await deletePayment(pid, payment.externalId); onDone(); })}>
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        )}
      </div>
    </form>
  );
}
