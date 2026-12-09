/** Money helpers. Amounts are whole cents everywhere in the app. */

/** "1,234.50", "$1234.5", " 1 234 " -> 123450 cents. Blank -> null. Not a number / negative -> undefined. */
export function parseMoney(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) : undefined;
  const s = String(v).trim().replace(/^(?:[A-Za-z]{1,3}\s?\$|[A-Za-z]{3}\s+|\$)/, "").replace(/[,\s]/g, "");
  if (!s || s === "-") return null;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return undefined;
  return Math.round(Number(s) * 100);
}

/** 123450 -> "1234.50" for inputs. */
export const centsToInput = (c: number | null | undefined) => (c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(/\.00$/, ""));

const formatters = new Map<string, Intl.NumberFormat>();
/** 123450 -> "$1,234.50" (or "S$1,234.50" style depending on currency). Whole amounts drop the cents. */
export function formatMoney(cents: number, currency = "SGD"): string {
  const whole = cents % 100 === 0;
  const key = `${currency}|${whole}`;
  if (!formatters.has(key)) {
    let f: Intl.NumberFormat;
    try {
      f = new Intl.NumberFormat("en-SG", { style: "currency", currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
    } catch {
      f = new Intl.NumberFormat("en-SG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
    }
    formatters.set(key, f);
  }
  return formatters.get(key)!.format(cents / 100);
}
