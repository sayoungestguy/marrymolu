import type { CategoryDTO, GiftScenario, ItemDTO, PaymentDTO } from "./types";

/** Quoted price including tax/service charge, or null if there's no quote yet. */
export const itemTotal = (i: Pick<ItemDTO, "quoted" | "taxRate">) =>
  i.quoted === null ? null : Math.round(i.quoted * (1 + i.taxRate / 100));

/** What this item is expected to cost: the quote (with tax) if there is one, otherwise the estimate. */
export const expectedCost = (i: ItemDTO) => (i.status === "not_needed" ? 0 : (itemTotal(i) ?? i.estimate ?? 0));

export const paidOf = (i: Pick<ItemDTO, "payments">) => i.payments.filter((p) => p.isPaid).reduce((n, p) => n + p.amount, 0);

/** Still to pay on a quoted item: quote (with tax) minus what's been paid. Never negative. */
export const balanceOf = (i: ItemDTO) => {
  const total = itemTotal(i);
  return i.status === "not_needed" || total === null ? 0 : Math.max(total - paidOf(i), 0);
};

export type Totals = { estimate: number; committed: number; expected: number; paid: number; toPay: number; items: number };

export function totalsOf(items: ItemDTO[]): Totals {
  const t: Totals = { estimate: 0, committed: 0, expected: 0, paid: 0, toPay: 0, items: 0 };
  for (const i of items) {
    if (i.status === "not_needed") continue;
    t.items++;
    t.estimate += i.estimate ?? 0;
    t.committed += itemTotal(i) ?? 0;
    t.expected += expectedCost(i);
    t.paid += paidOf(i);
    t.toPay += balanceOf(i);
  }
  return t;
}

/** Items grouped by category (category order, then name), with each group's totals. */
export function byCategory(categories: CategoryDTO[], items: ItemDTO[]) {
  const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  return sorted
    .map((c) => {
      const list = items.filter((i) => i.categoryExternalId === c.externalId);
      return { category: c, items: list, totals: totalsOf(list) };
    })
    .filter((g) => g.items.length > 0);
}

/** Who has paid how much ("Joanne", "Shen An", or "Not recorded"). */
export function payerSplit(items: ItemDTO[]): { payer: string; amount: number }[] {
  const m = new Map<string, number>();
  for (const i of items) for (const p of i.payments) if (p.isPaid) {
    const k = p.paidBy?.trim() || "Not recorded";
    m.set(k, (m.get(k) ?? 0) + p.amount);
  }
  return [...m.entries()].map(([payer, amount]) => ({ payer, amount })).sort((a, b) => b.amount - a.amount);
}

export type UpcomingPayment = PaymentDTO & { itemName: string; itemExternalId: string; overdue: boolean };

/** Unpaid payments with a due date, soonest first; overdue ones are flagged. */
export function upcomingPayments(items: ItemDTO[], today: string, withinDays?: number): UpcomingPayment[] {
  const limit = withinDays === undefined ? null : addDays(today, withinDays);
  return items
    .filter((i) => i.status !== "not_needed")
    .flatMap((i) => i.payments.filter((p) => !p.isPaid && p.dueDate).map((p) => ({ ...p, itemName: i.name, itemExternalId: i.externalId, overdue: p.dueDate! < today })))
    .filter((p) => limit === null || p.dueDate! <= limit)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
}

function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export const giftTotal = (s: GiftScenario) => s.lines.reduce((n, l) => n + l.guests * l.amount, 0);

/** Net cost after gifts, and the share of the cost the gifts cover. */
export function scenarioResult(s: GiftScenario, cost: number) {
  const gifts = giftTotal(s);
  return { gifts, net: cost - gifts, recover: cost > 0 ? gifts / cost : 0 };
}

/** Starting scenarios when the couple hasn't set any: one line each, using the banquet headcount. */
export function defaultScenarios(banquetGuests: number): GiftScenario[] {
  const g = Math.max(banquetGuests, 0);
  return [
    { name: "Low", lines: [{ label: "Banquet guests", guests: g, amount: 10000 }] },
    { name: "Mid", lines: [{ label: "Banquet guests", guests: g, amount: 15000 }] },
    { name: "High", lines: [{ label: "Banquet guests", guests: g, amount: 20000 }] },
  ];
}
