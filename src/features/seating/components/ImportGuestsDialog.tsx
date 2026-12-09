"use client";

import { Spinner } from "@/components/shared/Spinner";

import { HelpTip } from "@/components/shared/HelpTip";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { useState, useTransition } from "react";
import { Modal } from "@/components/shared/Modal";
import { downloadCsv, downloadXlsx, readSpreadsheet } from "@/lib/spreadsheet";
import { ui } from "@/lib/ui";
import { importGuests, type GuestImportResult } from "../actions";
import { mapGuestRows, type GuestImportError, type GuestImportRow } from "../import";
import { GUEST_WIDTHS, guestTemplateRows } from "../template";

const MAX_BYTES = 2 * 1024 * 1024;
const SIDE = { bride: "Bride", groom: "Groom", both: "Both" } as const;
const RSVP = { attending: "Attending", pending: "Pending", declined: "Declined" } as const;
const EVENT = { banquet: "Banquet", church: "Church", both: "Both" } as const;

export function ImportGuestsButton({ projectExternalId, className }: { projectExternalId: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className ?? ui.btnGhost}>
        <Upload className="h-4 w-4" /> Import
      </button>
      {open && <ImportGuestsDialog projectExternalId={projectExternalId} onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportGuestsDialog({ projectExternalId, onClose }: { projectExternalId: string; onClose: () => void }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<GuestImportRow[]>([]);
  const [errors, setErrors] = useState<GuestImportError[]>([]);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [dups, setDups] = useState<GuestImportError[]>([]);
  const [skipDup, setSkipDup] = useState(true);
  const [result, setResult] = useState<GuestImportResult | null>(null);
  const [pending, start] = useTransition();

  async function onFile(file: File | undefined) {
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    const fail = (message: string) => { setRows([]); setIgnored([]); setDups([]); setErrors([{ line: 0, message }]); };
    if (file.size > MAX_BYTES) return fail("File is larger than 2 MB.");
    try {
      const out = mapGuestRows(await readSpreadsheet(file, /guest/i));
      setRows(out.rows); setErrors(out.errors); setIgnored(out.unknownHeaders); setDups(out.duplicates);
    } catch {
      fail("Couldn't read that file. Save it as .xlsx or .csv and try again.");
    }
  }

  function onImport() {
    start(async () => {
      try {
        const payload = rows.map((r) => ({
          name: r.name, side: r.side, relationship: r.relationship, groupLabel: r.groupLabel,
          dietary: r.dietary, rsvp: r.rsvp, events: r.events, plusOneOf: r.plusOneOf, table: r.table,
          churchPriority: r.churchPriority, banquetPriority: r.banquetPriority, isYoungChild: r.isYoungChild,
        }));
        setResult(await importGuests(projectExternalId, payload, skipDup));
      } catch {
        setResult({ error: "Import failed. Check your connection and try again." });
      }
    });
  }

  const done = result && !result.error;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

  return (
    <Modal title="Import guests" confirmDiscard={!(result && !result.error)} onClose={onClose}>
      <p className={`${ui.muted} mb-4 text-sm`}>
        <HelpTip topic="guestImport" className="float-right -mr-2 -mt-2" />
        Bring your guest list over from Excel or Google Sheets. Start from the template; a Table column seats banquet guests straight away, and an Event column (Church, Banquet or Both) says who comes to what.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => void downloadXlsx(guestTemplateRows(), "marrymolu-guests-template.xlsx", GUEST_WIDTHS)} className={ui.btnForest}>
          <Download className="h-4 w-4" /> Excel template
        </button>
        <button type="button" onClick={() => downloadCsv(guestTemplateRows(), "marrymolu-guests-template.csv")} className={ui.btnGhost}>
          <Download className="h-4 w-4" /> CSV template
        </button>
      </div>

      {done ? (
        <div className="space-y-2 rounded-lg bg-blush p-4" role="status">
          <p className="font-bold">Imported {plural(result.imported ?? 0, "guest")}.</p>
          {!!result.seated && <p className="text-sm">Seated {result.seated}{result.tablesCreated ? `, and created ${plural(result.tablesCreated, "table")}` : ""}.</p>}
          {!!result.skipped && <p className="text-sm">Skipped {result.skipped} already on the list.</p>}
          {result.warnings?.map((w) => <p key={w} className="text-sm">{w}</p>)}
          <button type="button" onClick={onClose} className={`${ui.btn} mt-2`}>Done</button>
        </div>
      ) : (
        <>
          <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line p-4 text-center hover:border-primary">
            <FileSpreadsheet className="h-6 w-6 text-primary" />
            <span className="font-bold">{fileName ?? "Choose a .xlsx or .csv file"}</span>
            <span className="text-xs text-muted">Up to 1000 guests, 2 MB</span>
            <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          {ignored.length > 0 && <p className="mt-2 text-xs text-muted">Ignored columns: {ignored.join(", ")}</p>}

          {(rows.length > 0 || errors.length > 0 || dups.length > 0) && (
            <div className="mt-4 space-y-3">
              <p className="text-sm"><b>{rows.length}</b> ready to import{errors.length > 0 && <>, <b className="text-danger">{errors.length}</b> with problems</>}{dups.length > 0 && <>, <b>{dups.length}</b> repeated in the file (skipped)</>}</p>
              {dups.length > 0 && (
                <details className="text-xs text-muted">
                  <summary className="cursor-pointer">Show skipped repeats</summary>
                  <ul className="mt-1 max-h-24 overflow-y-auto">{dups.map((d, i) => <li key={i}>Row {d.line}: {d.message}</li>)}</ul>
                </details>
              )}
              {errors.length > 0 && (
                <ul className="max-h-32 overflow-y-auto rounded-lg border border-danger/30 p-2 text-sm text-danger">
                  {errors.map((e, i) => <li key={i}>{e.line > 0 && <>Row {e.line}: </>}{e.message}</li>)}
                </ul>
              )}
              {rows.length > 0 && (
                <div className="max-h-64 overflow-auto rounded-lg border border-line">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead className="sticky top-0 bg-surface text-xs text-muted">
                      <tr><th className="p-2">Name</th><th className="p-2">Side</th><th className="p-2">Group</th><th className="p-2">RSVP</th><th className="p-2">Event</th><th className="p-2">Table</th><th className="p-2">Plus-one of</th></tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {rows.slice(0, 100).map((r) => (
                        <tr key={r.line}>
                          <td className="p-2">{r.name}{r.dietary && <span className="block text-xs text-muted">{r.dietary}</span>}</td>
                          <td className="p-2">{SIDE[r.side]}</td>
                          <td className="p-2">{r.groupLabel ?? r.relationship ?? ""}</td>
                          <td className="p-2">{RSVP[r.rsvp]}</td>
                          <td className="p-2">{EVENT[r.events]}</td>
                          <td className="whitespace-nowrap p-2">{r.table ?? "—"}</td>
                          <td className="p-2">{r.plusOneOf ?? ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rows.length > 100 && <p className="p-2 text-xs text-muted">…and {rows.length - 100} more</p>}
                </div>
              )}
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={skipDup} onChange={(e) => setSkipDup(e.target.checked)} className="h-5 w-5 accent-primary" />
                Skip guests already on the list (same name, side and relationship)
              </label>
              {result?.error && <p className="text-sm text-danger" role="alert">{result.error}</p>}
              <button type="button" disabled={!rows.length || pending} onClick={onImport} className={`${ui.btn} w-full`}>
                {pending && <Spinner />}{pending ? "Importing…" : `Import ${plural(rows.length, "guest")}`}
              </button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
