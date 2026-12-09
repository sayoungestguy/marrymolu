"use client";

import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { useState, useTransition } from "react";
import { importBudget, type BudgetImportResult } from "../actions";
import { budgetTemplateRows, BUDGET_WIDTHS, mapBudgetRows, type BudgetRowError } from "../import";
import { formatMoney } from "../money";
import { STATUS_LABEL } from "../types";
import type { ImportItemInput } from "../schema";
import { HelpTip } from "@/components/shared/HelpTip";
import { Modal } from "@/components/shared/Modal";
import { Spinner } from "@/components/shared/Spinner";
import { downloadCsv, downloadXlsx, readSpreadsheetNamed } from "@/lib/spreadsheet";
import { ui } from "@/lib/ui";

const MAX_BYTES = 2 * 1024 * 1024;

export function ImportBudgetButton({ pid, currency, hasItems }: { pid: string; currency: string; hasItems: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={ui.btnGhost}><Upload className="h-4 w-4" /> Import</button>
      {open && <ImportBudgetDialog pid={pid} currency={currency} hasItems={hasItems} onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportBudgetDialog({ pid, currency, hasItems, onClose }: { pid: string; currency: string; hasItems: boolean; onClose: () => void }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportItemInput[]>([]);
  const [errors, setErrors] = useState<BudgetRowError[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [useTotal, setUseTotal] = useState(true);
  const [result, setResult] = useState<BudgetImportResult | null>(null);
  const [pending, start] = useTransition();
  const money = (c: number) => formatMoney(c, currency);

  async function onFile(file: File | undefined) {
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    const fail = (message: string) => { setRows([]); setTotal(null); setSheet(null); setErrors([{ line: 0, message }]); };
    if (!/\.(xlsx|csv)$/i.test(file.name)) return fail("Choose an .xlsx or .csv file.");
    if (file.size > MAX_BYTES) return fail("File is larger than 2 MB.");
    try {
      const read = await readSpreadsheetNamed(file, /budget|expense|cost/i);
      const out = mapBudgetRows(read.rows);
      setSheet(read.sheets.length > 1 ? read.sheet : null);
      setRows(out.rows); setErrors(out.errors); setTotal(out.total);
    } catch {
      fail("Couldn't read that file. Save it as .xlsx or .csv and try again.");
    }
  }

  const done = result && !result.error;
  const deposits = rows.filter((r) => r.deposit).length;
  const categories = new Set(rows.map((r) => r.category.toLowerCase())).size;

  return (
    <Modal title="Import budget" confirmDiscard={!done} onClose={onClose}>
      <p className={`${ui.muted} mb-4 text-sm`}>
        <HelpTip topic="budgetImport" className="float-right -mr-2 -mt-2" />
        Bring in your budget sheet. Columns like Category, Item, Quantity, Budget, Quoted Actual Cost, Deposit and Deposit Payment By are recognised. A blank Category means &ldquo;same as above&rdquo;.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => void downloadXlsx(budgetTemplateRows(), "marrymolu-budget-template.xlsx", BUDGET_WIDTHS)} className={ui.btnForest}>
          <Download className="h-4 w-4" /> Excel template
        </button>
        <button type="button" onClick={() => downloadCsv(budgetTemplateRows(), "marrymolu-budget-template.csv")} className={ui.btnGhost}>
          <Download className="h-4 w-4" /> CSV template
        </button>
      </div>
      {done ? (
        <div className="space-y-2 rounded-lg bg-blush p-4" role="status">
          <p className="font-bold">Imported {result.imported} items into {result.categories ? `${result.categories} new` : "your"} categories.</p>
          {!!result.payments && <p className="text-sm">Recorded {result.payments} deposits as paid.</p>}
          <button type="button" onClick={onClose} className={`${ui.btn} mt-2`}>Done</button>
        </div>
      ) : (
        <div className="space-y-3">
          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line p-4 text-center hover:border-primary">
            <FileSpreadsheet className="h-6 w-6 text-primary" />
            <span className="font-medium">{fileName ?? "Choose an .xlsx or .csv file"}</span>
            <span className="text-xs text-muted">Up to 2 MB. In a workbook, the &ldquo;Budget&rdquo; sheet is used.</span>
            <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          {sheet && <p className="text-xs text-muted">Reading the sheet &ldquo;{sheet}&rdquo;.</p>}
          {hasItems && rows.length > 0 && <p className="rounded-lg bg-gold/15 px-3 py-2 text-sm">You already have budget items. These will be <b>added</b>, not merged.</p>}
          {(rows.length > 0 || errors.length > 0) && (
            <>
              <p className="text-sm">
                <b>{rows.length}</b> items in {categories} categories{deposits > 0 && <>, {deposits} deposits</>}
                {errors.length > 0 && <>, <b className="text-danger">{errors.length}</b> rows with problems (skipped)</>}
              </p>
              {errors.length > 0 && (
                <ul className="max-h-28 overflow-y-auto rounded-lg border border-danger/30 p-2 text-sm text-danger">
                  {errors.map((e, i) => <li key={i}>{e.line > 0 && <>Row {e.line}: </>}{e.message}</li>)}
                </ul>
              )}
              {rows.length > 0 && (
                <div className="max-h-56 overflow-auto rounded-lg border border-line">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-surface text-xs text-muted"><tr><th className="p-2">Item</th><th className="p-2 text-right">Budget</th><th className="p-2 text-right">Quoted</th><th className="p-2">Status</th></tr></thead>
                    <tbody>
                      {rows.slice(0, 100).map((r, i) => (
                        <tr key={i} className="border-t border-line">
                          <td className="p-2"><span className="block text-xs text-muted">{r.category}</span>{r.name}</td>
                          <td className="p-2 text-right tabular-nums">{r.estimate !== null ? money(r.estimate) : ""}</td>
                          <td className="p-2 text-right tabular-nums">{r.quoted !== null ? money(r.quoted) : ""}</td>
                          <td className="p-2 text-xs">{STATUS_LABEL[r.status]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {total !== null && (
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" checked={useTotal} onChange={(e) => setUseTotal(e.target.checked)} className="h-5 w-5 accent-primary" />
                  Set my total budget to <b>{money(total)}</b> (found in the sheet)
                </label>
              )}
            </>
          )}
          {result?.error && <p role="alert" className="text-sm text-danger">{result.error}</p>}
          <button type="button" disabled={!rows.length || pending} className={`${ui.btn} w-full`}
            onClick={() => start(async () => {
              setResult(await importBudget(pid, rows, useTotal ? total : null).catch(() => ({ error: "Import failed. Check your connection and try again." })));
            })}>
            {pending && <Spinner />}{pending ? "Importing…" : `Import ${rows.length} items`}
          </button>
        </div>
      )}
    </Modal>
  );
}
