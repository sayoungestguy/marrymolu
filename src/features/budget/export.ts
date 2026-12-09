import type { Cell } from "@/lib/spreadsheet";
import { balanceOf, byCategory, itemTotal, paidOf } from "./calc";
import { STATUS_LABEL, type CategoryDTO, type ItemDTO } from "./types";

export const BUDGET_EXPORT_COLUMNS = ["Category", "Item", "Quantity", "Budget", "Quoted Actual Cost", "Tax %", "Total incl. tax", "Paid", "Balance", "Status", "Vendor", "Notes"] as const;
export const BUDGET_EXPORT_WIDTHS = [22, 32, 10, 12, 16, 8, 14, 12, 12, 12, 18, 28];

const amt = (c: number | null) => (c === null ? "" : c / 100);

/** Budget as a sheet, grouped by category; re-imports cleanly (Quoted, Budget, Notes columns). */
export function budgetExportRows(categories: CategoryDTO[], items: ItemDTO[]): Cell[][] {
  return [
    [...BUDGET_EXPORT_COLUMNS],
    ...byCategory(categories, items).flatMap((g) =>
      g.items.map((i) => [
        g.category.name, i.name, i.quantityNote ?? "", amt(i.estimate), amt(i.quoted), i.taxRate || "",
        amt(itemTotal(i)), amt(paidOf(i)), amt(balanceOf(i)), STATUS_LABEL[i.status], i.vendor ?? "", i.notes ?? "",
      ]),
    ),
  ];
}
