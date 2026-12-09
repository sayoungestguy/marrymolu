export const ITEM_STATUSES = ["idea", "quoted", "booked", "paid", "not_needed"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export const STATUS_LABEL: Record<ItemStatus, string> = {
  idea: "Idea", quoted: "Quoted", booked: "Booked", paid: "Paid", not_needed: "Not needed",
};

export type PaymentDTO = {
  externalId: string;
  label: string;
  amount: number; // cents
  dueDate: string | null; // YYYY-MM-DD
  isPaid: boolean;
  paidOn: string | null;
  paidBy: string | null;
};

export type ItemDTO = {
  externalId: string;
  categoryExternalId: string;
  name: string;
  quantityNote: string | null;
  estimate: number | null; // cents
  quoted: number | null; // cents, before tax
  taxRate: number; // percent, e.g. 9 for GST
  status: ItemStatus;
  vendor: string | null;
  notes: string | null;
  payments: PaymentDTO[];
};

export type CategoryDTO = { externalId: string; name: string; sortOrder: number };

/** Ang bao / gift estimate: groups of guests giving an average amount each. */
export type GiftLine = { label: string; guests: number; amount: number }; // amount in cents
export type GiftScenario = { name: string; lines: GiftLine[] };

export type BudgetSettings = { total: number | null; currency: string; scenarios: GiftScenario[] | null };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const one = (v: unknown): Row | null => (Array.isArray(v) ? (v[0] ?? null) : ((v as Row) ?? null));
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export function toPaymentDTO(r: Row): PaymentDTO {
  return {
    externalId: r.external_id,
    label: r.label,
    amount: Number(r.amount_cents),
    dueDate: r.due_date ?? null,
    isPaid: Boolean(r.is_paid),
    paidOn: r.paid_on ?? null,
    paidBy: r.paid_by ?? null,
  };
}

export function toItemDTO(r: Row): ItemDTO {
  return {
    externalId: r.external_id,
    categoryExternalId: one(r.category)?.external_id,
    name: r.name,
    quantityNote: r.quantity_note ?? null,
    estimate: num(r.estimate_cents),
    quoted: num(r.quoted_cents),
    taxRate: Number(r.tax_rate ?? 0),
    status: r.status,
    vendor: r.vendor ?? null,
    notes: r.notes ?? null,
    payments: ((r.payments ?? []) as Row[]).map(toPaymentDTO).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")),
  };
}

export function toCategoryDTO(r: Row): CategoryDTO {
  return { externalId: r.external_id, name: r.name, sortOrder: Number(r.sort_order ?? 0) };
}
