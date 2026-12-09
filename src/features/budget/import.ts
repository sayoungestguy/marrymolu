import { cellText as text, normaliseHeader, type Cell } from "@/lib/spreadsheet";
import { parseMoney } from "./money";
import { MAX_BUDGET_ROWS, type ImportItemInput } from "./schema";
import type { ItemStatus } from "./types";

export type BudgetRowError = { line: number; message: string };

type Field = "category" | "name" | "quantity" | "estimate" | "quoted" | "deposit" | "depositBy" | "notes" | "status" | "ignore";
const ALIASES: Record<string, Field> = {
  category: "category", type: "category", section: "category",
  item: "name", items: "name", description: "name", name: "name", expense: "name",
  quantity: "quantity", qty: "quantity", pax: "quantity",
  budget: "estimate", estimate: "estimate", "budgeted cost": "estimate", "est cost": "estimate", estimated: "estimate",
  "quoted actual cost": "quoted", quoted: "quoted", quote: "quoted", "actual cost": "quoted", actual: "quoted", cost: "quoted", price: "quoted",
  deposit: "deposit", "deposit paid": "deposit", paid: "deposit",
  "deposit payment by": "depositBy", "paid by": "depositBy", payer: "depositBy",
  notes: "notes", note: "notes", remarks: "notes", tags: "notes", tag: "notes", vendor: "notes",
  status: "status",
  remainder: "ignore", balance: "ignore", total: "ignore",
};

export const BUDGET_COLUMNS = ["Category", "Item", "Quantity", "Budget", "Quoted Actual Cost", "Deposit", "Deposit Payment By", "Notes"] as const;
export const BUDGET_WIDTHS = [22, 32, 10, 12, 18, 12, 18, 24];
export const budgetTemplateRows = (): Cell[][] => [
  [...BUDGET_COLUMNS],
  ["Banquet venue", "Hotel ballroom", "20 tables", 42000, 41281, 5000, "Shen An", "Includes 19.9% service + GST"],
  ["Wedding bands", "Bride ring", "1", 1500, 2262, 1090, "Joanne", ""],
  ["", "Groom ring", "1", 1500, 1589, 1009.34, "Shen An", "Blank category = same as above"],
  ["Flowers", "Bridal bouquet", "2", 1300, "", "", "", ""],
  ["Gifts", "Door gifts", "", "-", "", "", "", "\"-\" means not needed"],
];

const STATUS_WORDS: Record<string, ItemStatus> = {
  idea: "idea", quoted: "quoted", booked: "booked", confirmed: "booked", paid: "paid", "not needed": "not_needed", "n a": "not_needed", cancelled: "not_needed",
};

/** Status from the row when not given: "-" = not needed; deposit = booked; quote = quoted; otherwise idea. */
function inferStatus(estimateCell: string, quotedCell: string, quoted: number | null, deposit: number | null): ItemStatus {
  if (estimateCell === "-" && (!quotedCell || quotedCell === "-")) return "not_needed";
  if (deposit) return quoted !== null && deposit >= quoted ? "paid" : "booked";
  return quoted !== null ? "quoted" : "idea";
}

/**
 * Spreadsheet → budget items. Understands the common planning-sheet layout: a blank Category means
 * "same as the row above", "-" means not needed, formula cells use their saved result, and a
 * "Total Budget" label anywhere with a number beside it becomes the overall budget.
 */
export function mapBudgetRows(table: unknown[][]): { rows: ImportItemInput[]; errors: BudgetRowError[]; total: number | null; unknownHeaders: string[] } {
  const headerIdx = table.findIndex((r) => r.some((c) => text(c) !== ""));
  if (headerIdx < 0) return { rows: [], errors: [{ line: 1, message: "The file is empty." }], total: null, unknownHeaders: [] };

  const cols = new Map<Field, number>();
  const unknownHeaders: string[] = [];
  let total: number | null = null;
  const header = table[headerIdx];
  header.forEach((h, i) => {
    const key = normaliseHeader(h);
    const f = ALIASES[key];
    if (f && !cols.has(f)) cols.set(f, i);
    else if (text(h) && key !== "total budget" && i < (cols.get("notes") ?? cols.get("depositBy") ?? 99) + 2) unknownHeaders.push(text(h));
  });
  // "Total Budget | 70000" anywhere on the sheet.
  for (const r of table) {
    r?.forEach((c, i) => {
      if (total === null && normaliseHeader(c) === "total budget") {
        const v = parseMoney(r[i + 1] as unknown);
        if (typeof v === "number") total = v;
      }
    });
  }
  if (!cols.has("name")) return { rows: [], errors: [{ line: headerIdx + 1, message: 'No "Item" column found. Use the template headers.' }], total, unknownHeaders };

  const get = (r: unknown[], f: Field) => (cols.has(f) ? text(r[cols.get(f)!]) : "");
  const raw = (r: unknown[], f: Field) => (cols.has(f) ? r[cols.get(f)!] : null);
  const rows: ImportItemInput[] = [];
  const errors: BudgetRowError[] = [];
  let category = "";
  for (let i = headerIdx + 1; i < table.length; i++) {
    const r = table[i] ?? [];
    const line = i + 1;
    const name = get(r, "name");
    if (get(r, "category")) category = get(r, "category").slice(0, 60);
    if (!name) {
      // A category-only row (e.g. "Misc." with an amount) becomes an item named after the category.
      if (get(r, "category") && (get(r, "estimate") || get(r, "quoted"))) {
        // fall through with the category as the name
      } else continue;
    }
    if (rows.length + errors.length >= MAX_BUDGET_ROWS) { errors.push({ line, message: `Only the first ${MAX_BUDGET_ROWS} rows can be imported at once.` }); break; }
    const itemName = (name || category).slice(0, 120);
    const estimate = parseMoney(raw(r, "estimate"));
    const quoted = parseMoney(raw(r, "quoted"));
    const deposit = parseMoney(raw(r, "deposit"));
    const statusWord = STATUS_WORDS[normaliseHeader(get(r, "status"))];
    const problems = [
      !category && "no category (fill in the first row of each group)",
      /^[=+\-@]/.test(itemName) && "item can't start with =, +, - or @",
      estimate === undefined && `budget "${get(r, "estimate")}" isn't an amount`,
      quoted === undefined && `quoted cost "${get(r, "quoted")}" isn't an amount`,
      deposit === undefined && `deposit "${get(r, "deposit")}" isn't an amount`,
      get(r, "status") && !statusWord && `unknown status "${get(r, "status")}"`,
    ].filter(Boolean) as string[];
    if (problems.length) { errors.push({ line, message: problems.join("; ") }); continue; }
    rows.push({
      category,
      name: itemName,
      quantityNote: get(r, "quantity").slice(0, 40) || null,
      estimate: estimate ?? null,
      quoted: quoted ?? null,
      status: statusWord ?? inferStatus(get(r, "estimate"), get(r, "quoted"), quoted ?? null, deposit ?? null),
      notes: get(r, "notes").slice(0, 500) || null,
      deposit: deposit || null,
      depositBy: get(r, "depositBy").slice(0, 40) || null,
    });
  }
  return { rows, errors, total, unknownHeaders };
}
