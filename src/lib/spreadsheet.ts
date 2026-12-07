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

const csvCell = (v: Cell) => {
  const s = v === null ? "" : String(v);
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
  const data = rows.map((r, i) => r.map((v) => (i === 0 ? { value: v ?? "", fontWeight: "bold" as const } : { value: v ?? "" })));
  await writeXlsxFile(data, widths ? { columns: widths.map((width) => ({ width })) } : undefined).toFile(fileName);
}

export async function readSpreadsheet(file: File): Promise<unknown[][]> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
    const Papa = (await import("papaparse")).default;
    const text = (await file.text()).replace(/^﻿/, "");
    return Papa.parse<string[]>(text, { skipEmptyLines: "greedy" }).data;
  }
  const { readSheet } = await import("read-excel-file/browser");
  return (await readSheet(file)) as unknown[][];
}
