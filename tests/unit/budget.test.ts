import { describe, expect, it } from "vitest";
import { balanceOf, byCategory, defaultScenarios, expectedCost, itemTotal, payerSplit, scenarioResult, totalsOf, upcomingPayments } from "../../src/features/budget/calc";
import { budgetExportRows } from "../../src/features/budget/export";
import { budgetTemplateRows, mapBudgetRows } from "../../src/features/budget/import";
import { centsToInput, formatMoney, parseMoney } from "../../src/features/budget/money";
import { itemSchema, scenariosSchema } from "../../src/features/budget/schema";
import { toItemDTO, type ItemDTO, type PaymentDTO } from "../../src/features/budget/types";
import { assertNoInternalIds } from "../../src/lib/dto";

const pay = (o: Partial<PaymentDTO>): PaymentDTO => ({ externalId: crypto.randomUUID(), label: "Deposit", amount: 0, dueDate: null, isPaid: false, paidOn: null, paidBy: null, ...o });
const item = (o: Partial<ItemDTO>): ItemDTO => ({
  externalId: crypto.randomUUID(), categoryExternalId: "c1", name: "x", quantityNote: null, estimate: null, quoted: null,
  taxRate: 0, status: "idea", vendor: null, notes: null, payments: [], ...o,
});

describe("money", () => {
  it("parses and formats", () => {
    expect(parseMoney("1,234.50")).toBe(123450);
    expect(parseMoney("$70000")).toBe(7000000);
    expect(parseMoney("SGD 99")).toBe(9900);
    expect(parseMoney(1009.34)).toBe(100934);
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("-")).toBeNull();
    expect(parseMoney("abc")).toBeUndefined();
    expect(parseMoney(-5)).toBeUndefined();
    expect(centsToInput(123450)).toBe("1234.50");
    expect(centsToInput(7000000)).toBe("70000");
    expect(formatMoney(123450, "SGD")).toMatch(/1,234\.50/);
  });
});

describe("budget maths", () => {
  const rings = item({ estimate: 150000, quoted: 226200, taxRate: 9, status: "booked", payments: [pay({ amount: 109000, isPaid: true, paidBy: "Joanne" })] });
  const hotel = item({ estimate: 4200000, quoted: 4127824, status: "booked", payments: [pay({ amount: 500000, isPaid: true, paidBy: "Shen An" }), pay({ label: "Balance", amount: 3627824, dueDate: "2027-01-10" })] });
  const gown = item({ estimate: 230000 });
  const doorGift = item({ estimate: 50000, status: "not_needed" });

  it("adds tax to quotes and works out balances", () => {
    expect(itemTotal(rings)).toBe(246558);
    expect(balanceOf(rings)).toBe(246558 - 109000);
    expect(expectedCost(gown)).toBe(230000); // no quote: the estimate
    expect(expectedCost(doorGift)).toBe(0);
    expect(balanceOf(item({ quoted: 100, payments: [pay({ amount: 500, isPaid: true })] }))).toBe(0); // never negative
  });
  it("totals skip items that aren't needed", () => {
    const t = totalsOf([rings, hotel, gown, doorGift]);
    expect(t.items).toBe(3);
    expect(t.estimate).toBe(150000 + 4200000 + 230000);
    expect(t.committed).toBe(246558 + 4127824);
    expect(t.paid).toBe(609000);
    expect(t.toPay).toBe(246558 - 109000 + 4127824 - 500000);
  });
  it("groups by category and splits by payer", () => {
    const g = byCategory([{ externalId: "c1", name: "B", sortOrder: 2 }, { externalId: "c2", name: "A", sortOrder: 1 }], [rings, item({ categoryExternalId: "c2" })]);
    expect(g.map((x) => x.category.name)).toEqual(["A", "B"]);
    expect(payerSplit([rings, hotel])).toEqual([{ payer: "Shen An", amount: 500000 }, { payer: "Joanne", amount: 109000 }]);
  });
  it("lists upcoming and overdue payments", () => {
    const up = upcomingPayments([hotel, item({ status: "not_needed", payments: [pay({ amount: 1, dueDate: "2027-01-01" })] })], "2027-01-15");
    expect(up).toHaveLength(1);
    expect(up[0].overdue).toBe(true);
    expect(upcomingPayments([hotel], "2026-11-01", 30)).toHaveLength(0);
  });
  it("gift scenarios", () => {
    const s = { name: "High", lines: [{ label: "Family", guests: 200, amount: 20000 }, { label: "Friends", guests: 50, amount: 10000 }] };
    expect(scenarioResult(s, 7000000)).toEqual({ gifts: 4500000, net: 2500000, recover: 4500000 / 7000000 });
    expect(defaultScenarios(150)[2].lines[0]).toEqual({ label: "Banquet guests", guests: 150, amount: 20000 });
    expect(scenariosSchema.safeParse(defaultScenarios(10)).success).toBe(true);
  });
  it("validates item input and DTOs never leak ids", () => {
    expect(itemSchema.safeParse({ category: "Venue", name: "Hotel", estimate: "1,200", quoted: "", taxRate: "19.9" }).success).toBe(true);
    expect(itemSchema.safeParse({ category: "Venue", name: "=cmd()", estimate: "", quoted: "" }).success).toBe(false);
    expect(itemSchema.safeParse({ category: "Venue", name: "Hotel", estimate: "lots", quoted: "" }).success).toBe(false);
    const dto = toItemDTO({ id: 1, project_id: 2, category_id: 3, external_id: "i", name: "n", estimate_cents: 5, status: "idea", category: { id: 3, external_id: "c" },
      payments: [{ id: 4, item_id: 1, project_id: 2, external_id: "p", label: "Deposit", amount_cents: 5, is_paid: true }] });
    assertNoInternalIds(dto);
    assertNoInternalIds(dto.payments[0]);
  });
});

describe("budget import", () => {
  it("reads the planning-sheet layout", () => {
    const { rows, errors, total } = mapBudgetRows([
      ["Category", "Item", "Quantity", "Budget", "Quoted Actual Cost", "Deposit", "Deposit Payment By", "Remainder", "Total ", "Tags", "", "Total Budget", 70000],
      ["Church Wedding Venue", "Church Venue", "1", 3700, 3700, 1000, "Joanne", "", "", "Church"],
      ["Wedding Bands", "Bride ring", "1", 1500, 2262, 1090, "Joanne", 1000, "", "Ring"],
      ["", "Groom ring", "1", 1500, 1589, 1009.34, "Shen An"],
      ["Gifts", "Door Gift (optional)", "-", "-", ""],
      ["", "", "", "", ""],
      ["Misc.", "", "", 200],
      ["Flowers", "Bouquet", "", "lots"],
    ]);
    expect(total).toBe(7000000);
    expect(errors).toEqual([{ line: 8, message: 'budget "lots" isn\'t an amount' }]);
    expect(rows.map((r) => [r.category, r.name, r.status, r.deposit, r.depositBy])).toEqual([
      ["Church Wedding Venue", "Church Venue", "booked", 100000, "Joanne"],
      ["Wedding Bands", "Bride ring", "booked", 109000, "Joanne"],
      ["Wedding Bands", "Groom ring", "booked", 100934, "Shen An"],
      ["Gifts", "Door Gift (optional)", "not_needed", null, null],
      ["Misc.", "Misc.", "idea", null, null],
    ]);
    expect(rows[1].notes).toBe("Ring");
  });
  it("round-trips the template and the export", () => {
    const t = mapBudgetRows(budgetTemplateRows());
    expect(t.errors).toEqual([]);
    expect(t.rows).toHaveLength(5);
    const items = [item({ name: "Hotel", estimate: 100000, quoted: 90000, taxRate: 9, notes: "n" })];
    const back = mapBudgetRows(budgetExportRows([{ externalId: "c1", name: "Venue", sortOrder: 0 }], items));
    expect(back.errors).toEqual([]);
    expect(back.rows[0]).toMatchObject({ category: "Venue", name: "Hotel", estimate: 100000, quoted: 90000 });
  });
});
