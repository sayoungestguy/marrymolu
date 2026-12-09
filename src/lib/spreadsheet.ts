/**
 * Spreadsheet helpers shared by the task and guest import/export.
 * Pure helpers are safe anywhere; the download/read helpers run in the browser
 * and load their libraries on demand.
 */

export type Cell = string | number | null;

export const normaliseHeader = (h: unknown) =>
  String(h ?? "").trim().toLowerCase().replace(/[_\-/]+/g, " ").replace(/['’]s\b/g, "").replace(/\s+/g, " ").replace(/[*:]$/, "").trim();

export const cellText = (v: unknown) =>
  v === null || v === undefined ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).trim();

/**
 * Text that a spreadsheet app would run as a formula (=, +, -, @, tab, CR at the start) gets a leading
 * apostrophe so it opens as plain text. Phone numbers and plain numbers like "+65 9123 4567" or "-20" are left alone.
 */
export const neutraliseFormula = (s: string) => (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s) ? `'${s}` : s);

const csvCell = (v: Cell) => {
  const s = v === null ? "" : typeof v === "number" ? String(v) : neutraliseFormula(String(v));
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(rows: readonly (readonly Cell[])[], fileName: string) {
  // BOM so Excel opens UTF-8 names (e.g. accents, CJK) correctly.
  saveBlob(new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" }), fileName);
}

/** First row is bold (headers). */
export async function downloadXlsx(rows: readonly (readonly Cell[])[], fileName: string, widths?: number[]) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  // Strings are written as text cells, so they are never evaluated as formulas.
  const data = rows.map((r, i) => r.map((v) => (i === 0 ? { value: v ?? "", fontWeight: "bold" as const } : { value: v ?? "" })));
  await writeXlsxFile(data, widths ? { columns: widths.map((width) => ({ width })) } : undefined).toFile(fileName);
}

/** Pick the sheet whose name matches `prefer` (e.g. /budget/i), else the first sheet. */
export function pickSheet<T>(sheets: { sheet: string; data: T }[], prefer?: RegExp): { sheet: string; data: T } | undefined {
  return (prefer && sheets.find((s) => prefer.test(s.sheet))) || sheets[0];
}

/**
 * Rows of a .csv, or of one sheet of an .xlsx. In a workbook with several sheets, the sheet whose
 * name matches `prefer` is used (so "Budget & Expenses" is found even when it isn't the first tab).
 */
export async function readSpreadsheet(file: File, prefer?: RegExp): Promise<unknown[][]> {
  return (await readSpreadsheetNamed(file, prefer)).rows;
}

export async function readSpreadsheetNamed(file: File, prefer?: RegExp): Promise<{ rows: unknown[][]; sheet: string | null; sheets: string[] }> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
    const Papa = (await import("papaparse")).default;
    const text = (await file.text()).replace(/^﻿/, "");
    return { rows: Papa.parse<string[]>(text, { skipEmptyLines: "greedy" }).data, sheet: null, sheets: [] };
  }
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  const sheets = await readXlsxFile(file);
  const chosen = pickSheet(sheets, prefer);
  return { rows: (chosen?.data ?? []) as unknown[][], sheet: chosen?.sheet ?? null, sheets: sheets.map((s) => s.sheet) };
}
