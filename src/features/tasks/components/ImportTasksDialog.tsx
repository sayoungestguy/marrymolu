"use client";

import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { Modal } from "@/components/shared/Modal";
import { ui } from "@/lib/ui";
import { importTasks, type ImportResult } from "../actions";
import { mapRows, MAX_IMPORT_BYTES, type ImportError, type ImportRow } from "../import";
import { TEMPLATE_COLUMNS, TEMPLATE_EXAMPLES, templateCsv } from "../template";

const STATUS_LABEL = { todo: "To do", in_progress: "In progress", done: "Done" } as const;

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadXlsx() {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const header = TEMPLATE_COLUMNS.map((c) => ({ value: c as string, fontWeight: "bold" as const }));
  const rows = TEMPLATE_EXAMPLES.map((r) => r.map((v) => ({ value: v })));
  await writeXlsxFile([header, ...rows], { columns: [44, 14, 14, 24, 18, 36, 12].map((width) => ({ width })) }).toFile("marrymolu-tasks-template.xlsx");
}

async function readFile(file: File): Promise<unknown[][]> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
    const Papa = (await import("papaparse")).default;
    const res = Papa.parse<string[]>(await file.text(), { skipEmptyLines: "greedy" });
    return res.data;
  }
  const { readSheet } = await import("read-excel-file/browser");
  return (await readSheet(file)) as unknown[][];
}

export function ImportTasksButton({ projectExternalId }: { projectExternalId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={ui.btnGhost}>
        <Upload className="h-4 w-4" /> Import
      </button>
      {open && <ImportTasksDialog projectExternalId={projectExternalId} onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportTasksDialog({ projectExternalId, onClose }: { projectExternalId: string; onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [errors, setErrors] = useState<ImportError[]>([]);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [skipDup, setSkipDup] = useState(true);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  async function onFile(file: File | undefined) {
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    if (file.size > MAX_IMPORT_BYTES) {
      setRows([]); setIgnored([]);
      setErrors([{ line: 0, message: "File is larger than 2 MB." }]);
      return;
    }
    try {
      const out = mapRows(await readFile(file));
      setRows(out.rows); setErrors(out.errors); setIgnored(out.unknownHeaders);
    } catch {
      setRows([]); setIgnored([]);
      setErrors([{ line: 0, message: "Couldn't read that file. Save it as .xlsx or .csv and try again." }]);
    }
  }

  function onImport() {
    start(async () => {
      try {
        const payload = rows.map((r) => ({ title: r.title, dueDate: r.dueDate, status: r.status, tags: r.tags, assignee: r.assignee, notes: r.notes, sheetRowRef: r.sheetRowRef }));
        setResult(await importTasks(projectExternalId, payload, skipDup));
      } catch {
        setResult({ error: "Import failed. Check your connection and try again." });
      }
    });
  }

  const done = result && !result.error;

  return (
    <Modal title="Import tasks" onClose={onClose}>
      <p className={`${ui.muted} mb-4 text-sm`}>Bring tasks over from Excel or Google Sheets. Start from the template so the columns line up.</p>

      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => void downloadXlsx()} className={ui.btnForest}>
          <Download className="h-4 w-4" /> Excel template
        </button>
        <button type="button" onClick={() => saveBlob(new Blob([templateCsv()], { type: "text/csv" }), "marrymolu-tasks-template.csv")} className={ui.btnGhost}>
          <Download className="h-4 w-4" /> CSV template
        </button>
      </div>

      {done ? (
        <div className="space-y-3 rounded-lg bg-blush p-4" role="status">
          <p className="font-bold">Imported {result.imported} task{result.imported === 1 ? "" : "s"}.</p>
          {!!result.skipped && <p className="text-sm">Skipped {result.skipped} already in your list.</p>}
          {result.warnings?.map((w) => <p key={w} className="text-sm">{w}</p>)}
          <button type="button" onClick={onClose} className={ui.btn}>Done</button>
        </div>
      ) : (
        <>
          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line p-4 text-center hover:border-primary">
            <FileSpreadsheet className="h-6 w-6 text-primary" />
            <span className="font-bold">{fileName ?? "Choose a .xlsx or .csv file"}</span>
            <span className="text-xs text-muted">Up to 500 rows, 2 MB</span>
            <input ref={inputRef} type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>

          {ignored.length > 0 && <p className="mt-2 text-xs text-muted">Ignored columns: {ignored.join(", ")}</p>}

          {(rows.length > 0 || errors.length > 0) && (
            <div className="mt-4 space-y-3">
              <p className="text-sm"><b>{rows.length}</b> ready to import{errors.length > 0 && <>, <b className="text-danger">{errors.length}</b> with problems</>}</p>
              {errors.length > 0 && (
                <ul className="max-h-32 overflow-y-auto rounded-lg border border-danger/30 p-2 text-sm text-danger">
                  {errors.map((e, i) => <li key={i}>{e.line > 0 && <>Row {e.line}: </>}{e.message}</li>)}
                </ul>
              )}
              {rows.length > 0 && (
                <div className="max-h-64 overflow-auto rounded-lg border border-line">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="sticky top-0 bg-surface text-xs text-muted">
                      <tr><th className="p-2">Title</th><th className="p-2">Due</th><th className="p-2">Status</th><th className="p-2">Tags</th><th className="p-2">Assignee</th></tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {rows.slice(0, 100).map((r) => (
                        <tr key={r.line}>
                          <td className="p-2">{r.title}</td>
                          <td className="whitespace-nowrap p-2">{r.dueDate ?? "—"}</td>
                          <td className="whitespace-nowrap p-2">{STATUS_LABEL[r.status]}</td>
                          <td className="p-2">{r.tags.join(", ")}</td>
                          <td className="p-2">{r.assignee ?? ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rows.length > 100 && <p className="p-2 text-xs text-muted">…and {rows.length - 100} more</p>}
                </div>
              )}
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={skipDup} onChange={(e) => setSkipDup(e.target.checked)} className="h-5 w-5 accent-primary" />
                Skip tasks already in the list (same title and due date)
              </label>
              {result?.error && <p className="text-sm text-danger" role="alert">{result.error}</p>}
              <button type="button" disabled={!rows.length || pending} onClick={onImport} className={`${ui.btn} w-full`}>
                {pending ? "Importing…" : `Import ${rows.length} task${rows.length === 1 ? "" : "s"}`}
              </button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
