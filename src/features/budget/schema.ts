import { z } from "zod";
import { parseMoney } from "./money";
import { ITEM_STATUSES } from "./types";

const FORMULA_START = /^[=+\-@]/;
const text = (max: number, label: string) =>
  z.preprocess(
    (v) => v ?? "",
    z.string().trim().max(max, `${label} can be at most ${max} characters`).refine((v) => !FORMULA_START.test(v), `${label} can't start with =, +, - or @`),
  );
const optional = (max: number, label: string) => text(max, label).transform((v) => v || null);
const MAX_CENTS = 100_000_000_00; // 100 million

/** A money input ("1,234.50") -> cents or null. */
export const money = (label: string) =>
  z.preprocess(
    (v) => (v === undefined ? null : v),
    z.union([z.string(), z.number(), z.null()]).transform((v, ctx) => {
      const c = parseMoney(v);
      if (c === undefined || (c !== null && c > MAX_CENTS)) {
        ctx.addIssue({ code: "custom", message: `${label} must be an amount like 1200 or 1,200.50` });
        return z.NEVER;
      }
      return c;
    }),
  );
const date = z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Use dd/mm/yyyy").transform((v) => v || null);

export const itemSchema = z.object({
  category: text(60, "Category").pipe(z.string().min(1, "Pick or type a category")),
  name: text(120, "Item").pipe(z.string().min(1, "Item needs a name")),
  quantityNote: optional(40, "Quantity"),
  estimate: money("Budget"),
  quoted: money("Quoted price"),
  taxRate: z.coerce.number().min(0, "Tax is 0–100%").max(100, "Tax is 0–100%").default(0),
  status: z.enum(ITEM_STATUSES).default("idea"),
  vendor: optional(100, "Vendor"),
  notes: optional(500, "Notes"),
});
export type ItemInput = z.infer<typeof itemSchema>;

export const paymentSchema = z.object({
  label: text(40, "Label").transform((v) => v || "Payment"),
  amount: money("Amount").refine((v) => v !== null && v > 0, "Enter an amount above 0"),
  dueDate: date,
  isPaid: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  paidOn: date,
  paidBy: optional(40, "Paid by"),
});

const giftLine = z.object({
  label: z.string().trim().max(40).refine((v) => !FORMULA_START.test(v)),
  guests: z.number().int().min(0).max(5000),
  amount: z.number().int().min(0).max(10_000_00),
});
export const scenariosSchema = z.array(z.object({ name: z.string().trim().min(1).max(20), lines: z.array(giftLine).min(1).max(10) })).min(1).max(5);

export const settingsSchema = z.object({
  total: money("Total budget"),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code like SGD"),
});

export const MAX_BUDGET_ROWS = 500;
export const importItemSchema = z.object({
  category: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(120),
  quantityNote: z.string().trim().max(40).nullable(),
  estimate: z.number().int().min(0).max(MAX_CENTS).nullable(),
  quoted: z.number().int().min(0).max(MAX_CENTS).nullable(),
  status: z.enum(ITEM_STATUSES),
  notes: z.string().trim().max(500).nullable(),
  deposit: z.number().int().min(1).max(MAX_CENTS).nullable(),
  depositBy: z.string().trim().max(40).nullable(),
});
export type ImportItemInput = z.infer<typeof importItemSchema>;
export const importBudgetSchema = z.object({
  items: z.array(importItemSchema).min(1).max(MAX_BUDGET_ROWS),
  total: z.number().int().min(0).max(MAX_CENTS).nullable(),
});
