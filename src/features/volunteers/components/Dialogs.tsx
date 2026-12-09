"use client";

import { Check, ClipboardPaste, Download, FileSpreadsheet, Plus, Search, Trash2, X } from "lucide-react";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { createMember, createShift, deleteMember, deleteShift, importMembers, updateMember, updateShift, type MemberImportResult } from "../actions";
import { checkMember, mapMemberRows, memberKey, parsePasted, volunteerTemplateRows, VOLUNTEER_WIDTHS, type MemberRowError } from "../import";
import type { MemberInput } from "../schema";
import { MAX_VOLUNTEER_ROWS } from "../schema";
import type { MemberDTO, ShiftDTO } from "../types";
import { DateField } from "@/components/shared/DateField";
import { HelpTip } from "@/components/shared/HelpTip";
import { Modal } from "@/components/shared/Modal";
import { Spinner } from "@/components/shared/Spinner";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { downloadCsv, downloadXlsx, readSpreadsheet } from "@/lib/spreadsheet";
import { utcToZoned } from "@/lib/timezone";
import { ui } from "@/lib/ui";

const MAX_BYTES = 2 * 1024 * 1024;

function useCloseOnSuccess(state: { message?: string } | undefined, onClose: () => void) {
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);
}

/** Tick any number of volunteers for a duty; searchable when the roster is long. */
function PeoplePicker({ members, value, onChange }: { members: MemberDTO[]; value: string[]; onChange: (ids: string[]) => void }) {
  const [q, setQ] = useState("");
  const chosen = new Set(value);
  const needle = q.trim().toLowerCase();
  const shown = members.filter((m) => !needle || [m.name, m.role].some((v) => v?.toLowerCase().includes(needle)));
  const toggle = (id: string) => onChange(chosen.has(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <div className="rounded-lg border border-line">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-line p-2">
          {value.map((id) => {
            const m = members.find((x) => x.externalId === id);
            return m ? (
              <button key={id} type="button" onClick={() => toggle(id)} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-primary px-3 text-sm text-primary-foreground">
                {m.name} <X className="h-3.5 w-3.5" aria-label={`Remove ${m.name}`} />
              </button>
            ) : null;
          })}
        </div>
      )}
      {members.length > 6 && (
        <label className="relative block border-b border-line">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search volunteers" aria-label="Search volunteers" className="w-full bg-transparent py-2.5 pl-9 pr-3 text-base outline-none" />
        </label>
      )}
      <ul className="max-h-52 overflow-y-auto">
        {shown.map((m) => (
          <li key={m.externalId}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 hover:bg-foreground/5">
              <input type="checkbox" checked={chosen.has(m.externalId)} onChange={() => toggle(m.externalId)} className="h-5 w-5 accent-primary" />
              <span className="min-w-0 flex-1 truncate">{m.name}{m.role && <span className="text-sm text-muted"> · {m.role}</span>}</span>
            </label>
          </li>
        ))}
        {members.length === 0 && <li className="px-3 py-3 text-sm text-muted">No volunteers yet. Add them in the Roster, or leave this duty unassigned for now.</li>}
        {members.length > 0 && shown.length === 0 && <li className="px-3 py-3 text-sm text-muted">No match.</li>}
      </ul>
    </div>
  );
}

export function ShiftDialog({
  pid, shift, members, tz, defaultDate, onClose,
}: { pid: string; shift?: ShiftDTO; members: MemberDTO[]; tz: string; defaultDate: string | null; onClose: () => void }) {
  const action = shift ? updateShift.bind(null, pid, shift.externalId) : createShift.bind(null, pid);
  const [state, formAction] = useActionState(action, undefined);
  const [busy, start] = useTransition();
  const [people, setPeople] = useState<string[]>(() => shift?.assignees.map((a) => a.member.externalId) ?? []);
  useCloseOnSuccess(state, onClose);
  const s = shift?.startAt ? utcToZoned(shift.startAt, tz) : null;
  const e = shift?.endAt ? utcToZoned(shift.endAt, tz) : null;

  return (
    <Modal title={shift ? "Edit duty" : "Add duty"} onClose={onClose}>
      <form action={formAction} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <label className="sm:col-span-2"><span className={ui.label}>Duty</span>
          <input name="duty" required autoFocus defaultValue={shift?.duty} placeholder="e.g. Reception desk, Usher, Car park marshal" className={ui.input} /></label>
        <div className="sm:col-span-2">
          <span className={ui.label}>Volunteers {people.length > 0 && <>({people.length})</>}</span>
          <PeoplePicker members={members} value={people} onChange={setPeople} />
          {people.map((id) => <input key={id} type="hidden" name="members" value={id} />)}
        </div>
        <div className="sm:col-span-2"><span className={ui.label}>Date</span>
          <DateField name="date" defaultValue={s?.date ?? defaultDate ?? ""} label="Duty date" /></div>
        <label><span className={ui.label}>Start</span><input name="start" type="time" defaultValue={s?.time ?? ""} className={ui.input} /></label>
        <label><span className={ui.label}>End (optional)</span><input name="end" type="time" defaultValue={e?.time ?? ""} className={ui.input} /></label>
        <label className="sm:col-span-2"><span className={ui.label}>Location</span>
          <input name="location" defaultValue={shift?.location ?? ""} placeholder="e.g. Ballroom foyer" className={ui.input} /></label>
        <p className="text-xs text-muted sm:col-span-2">Times are in {tz.replace(/_/g, " ")} (change in Settings).</p>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <SubmitButton className={ui.btn} pendingLabel="Saving…">{shift ? "Save duty" : "Add duty"}</SubmitButton>
          {shift && (
            <button type="button" disabled={busy} className={`${ui.btnDanger} ml-auto`}
              onClick={() => confirm(`Delete the duty "${shift.duty}"?`) && start(async () => { await deleteShift(pid, shift.externalId); onClose(); })}>
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

type Mode = "one" | "many" | "file";

export function MemberDialog({
  pid, member, dutyCount, members = [], onClose,
}: { pid: string; member?: MemberDTO; dutyCount: number; members?: MemberDTO[]; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("one");
  const [done, setDone] = useState(false);
  const tab = (m: Mode, label: string) => (
    <button type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
      className={`min-h-10 flex-1 rounded-lg px-3 text-sm ${mode === m ? "bg-surface font-bold shadow-sm" : "text-muted"}`}>{label}</button>
  );
  return (
    <Modal title={member ? "Edit volunteer" : "Add volunteers"} confirmDiscard={!done} onClose={onClose}>
      {!member && (
        <div role="tablist" aria-label="How to add" className="mb-4 flex rounded-xl bg-foreground/5 p-1">
          {tab("one", "One")}
          {tab("many", "Several")}
          {tab("file", "From Excel")}
        </div>
      )}
      {mode === "one" && <OneMember pid={pid} member={member} dutyCount={dutyCount} onClose={onClose} />}
      {mode === "many" && <ManyMembers pid={pid} existing={members} onDone={() => setDone(true)} onClose={onClose} />}
      {mode === "file" && <MembersFromFile pid={pid} existing={members} onDone={() => setDone(true)} onClose={onClose} />}
    </Modal>
  );
}

function OneMember({ pid, member, dutyCount, onClose }: { pid: string; member?: MemberDTO; dutyCount: number; onClose: () => void }) {
  const action = member ? updateMember.bind(null, pid, member.externalId) : createMember.bind(null, pid);
  const [state, formAction] = useActionState(action, undefined);
  const [busy, start] = useTransition();
  useCloseOnSuccess(state, onClose);
  return (
    <form action={formAction} className="grid gap-3">
      <FormMessage state={state} />
      <label><span className={ui.label}>Name</span><input name="name" required autoFocus maxLength={80} defaultValue={member?.name} className={ui.input} /></label>
      <label><span className={ui.label}>Phone</span>
        <input name="phone" type="tel" inputMode="tel" maxLength={20} defaultValue={member?.phone ?? ""} placeholder="+65 9123 4567" className={ui.input} /></label>
      <label><span className={ui.label}>Roles</span>
        <input name="role" maxLength={120} defaultValue={member?.role ?? ""} placeholder="e.g. Groomsman, Best man" className={ui.input} /></label>
      <label><span className={ui.label}>Notes</span>
        <input name="notes" maxLength={200} defaultValue={member?.notes ?? ""} placeholder="e.g. Confirmed, driving the bridal car" className={ui.input} /></label>
      <div className="flex flex-wrap gap-2">
        <SubmitButton className={ui.btn} pendingLabel="Saving…">{member ? "Save volunteer" : "Add volunteer"}</SubmitButton>
        {member && (
          <button type="button" disabled={busy} className={`${ui.btnDanger} ml-auto`}
            onClick={() =>
              confirm(`Remove ${member.name}?${dutyCount ? ` They come off ${dutyCount} ${dutyCount === 1 ? "duty" : "duties"}.` : ""}`) &&
              start(async () => { await deleteMember(pid, member.externalId); onClose(); })}>
            <Trash2 className="h-4 w-4" /> Remove
          </button>
        )}
      </div>
    </form>
  );
}

type Draft = { name: string; phone: string; role: string; notes: string };
const blank = (): Draft => ({ name: "", phone: "", role: "", notes: "" });
const fromCells = (c: string[]): Draft => ({ name: c[0] ?? "", phone: c[1] ?? "", role: c[2] ?? "", notes: c.slice(3).filter(Boolean).join(" · ") });

function Result({ result, onClose }: { result: MemberImportResult; onClose: () => void }) {
  return (
    <div className="space-y-2 rounded-lg bg-blush p-4" role="status">
      <p className="font-bold">Added {result.imported} {result.imported === 1 ? "volunteer" : "volunteers"}.</p>
      {!!result.skipped && <p className="text-sm">Skipped {result.skipped} already on the roster (same name and phone).</p>}
      <button type="button" onClick={onClose} className={`${ui.btn} mt-2`}>Done</button>
    </div>
  );
}

/** Editable grid. Paste rows straight from Excel or Google Sheets (Name, Phone, Roles, Notes). */
function ManyMembers({ pid, existing, onDone, onClose }: { pid: string; existing: MemberDTO[]; onDone: () => void; onClose: () => void }) {
  const [rows, setRows] = useState<Draft[]>(() => Array.from({ length: 5 }, blank));
  const [result, setResult] = useState<MemberImportResult | null>(null);
  const [pending, start] = useTransition();
  const existingKeys = useMemo(() => new Set(existing.map(memberKey)), [existing]);

  const filled = rows.map((r, i) => ({ r, i })).filter(({ r }) => Object.values(r).some((v) => v.trim()));
  const checked = filled.map(({ r, i }) => ({ i, ...checkMember(r) }));
  const problems = checked.filter((c) => c.error);
  const valid = checked.filter((c) => c.row).map((c) => c.row!);
  const already = valid.filter((v) => existingKeys.has(memberKey(v))).length;

  const set = (i: number, k: keyof Draft, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const onPaste = (i: number) => (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text");
    if (!/[\t\n]/.test(text)) return; // a single value: let the browser paste it
    e.preventDefault();
    const pasted = parsePasted(text).map(fromCells);
    setRows((rs) => {
      const next = [...rs.slice(0, i), ...pasted, ...rs.slice(i + pasted.length)];
      return next.slice(0, MAX_VOLUNTEER_ROWS);
    });
  };

  if (result && !result.error) return <Result result={result} onClose={onClose} />;
  return (
    <div className="space-y-3">
      <p className="flex items-start gap-1 text-sm text-muted">
        <ClipboardPaste className="mt-0.5 h-4 w-4 shrink-0" />
        Type below, or copy rows from Excel (Name, Phone, Roles, Notes) and paste into the first Name box.
        <HelpTip topic="volunteerBulk" className="-my-2 ml-auto" />
      </p>
      <div className="max-h-[50dvh] space-y-2 overflow-y-auto">
        {rows.map((r, i) => {
          const err = checked.find((c) => c.i === i)?.error;
          return (
            <fieldset key={i} className={`grid grid-cols-2 gap-2 rounded-lg border p-2 sm:grid-cols-[1.3fr_1fr_1.3fr_1fr_auto] ${err ? "border-danger/50" : "border-line"}`}>
              <legend className="sr-only">Volunteer {i + 1}</legend>
              <input value={r.name} onChange={(e) => set(i, "name", e.target.value)} onPaste={onPaste(i)} maxLength={80} placeholder="Name" aria-label={`Name ${i + 1}`} className={ui.input} />
              <input value={r.phone} onChange={(e) => set(i, "phone", e.target.value)} maxLength={20} type="tel" inputMode="tel" placeholder="Phone" aria-label={`Phone ${i + 1}`} className={ui.input} />
              <input value={r.role} onChange={(e) => set(i, "role", e.target.value)} maxLength={120} placeholder="Roles" aria-label={`Roles ${i + 1}`} className={ui.input} />
              <input value={r.notes} onChange={(e) => set(i, "notes", e.target.value)} maxLength={200} placeholder="Notes" aria-label={`Notes ${i + 1}`} className={ui.input} />
              <button type="button" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [blank()]))} aria-label={`Remove row ${i + 1}`}
                className="col-span-2 flex h-11 items-center justify-center rounded-lg text-muted hover:bg-foreground/5 sm:col-span-1 sm:w-11">
                <X className="h-4 w-4" />
              </button>
              {err && <p className="col-span-full text-xs text-danger">{err}</p>}
            </fieldset>
          );
        })}
      </div>
      <button type="button" onClick={() => setRows((rs) => [...rs, blank()].slice(0, MAX_VOLUNTEER_ROWS))} className={`${ui.btnGhost} w-full`}>
        <Plus className="h-4 w-4" /> Add row
      </button>
      <p className="text-sm">
        <b>{valid.length}</b> ready{problems.length > 0 && <>, <b className="text-danger">{problems.length}</b> to fix</>}
        {already > 0 && <span className="text-muted"> · {already} already on the roster will be skipped</span>}
      </p>
      {result?.error && <p role="alert" className="text-sm text-danger">{result.error}</p>}
      <button type="button" disabled={!valid.length || problems.length > 0 || pending} className={`${ui.btn} w-full`}
        onClick={() => start(async () => {
          const r = await importMembers(pid, valid).catch(() => ({ error: "Couldn't save. Check your connection and try again." }));
          setResult(r);
          if (!r.error) onDone();
        })}>
        {pending && <Spinner />}{pending ? "Adding…" : `Add ${valid.length} ${valid.length === 1 ? "volunteer" : "volunteers"}`}
      </button>
    </div>
  );
}

function MembersFromFile({ pid, existing, onDone, onClose }: { pid: string; existing: MemberDTO[]; onDone: () => void; onClose: () => void }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<MemberInput[]>([]);
  const [errors, setErrors] = useState<MemberRowError[]>([]);
  const [dups, setDups] = useState(0);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [result, setResult] = useState<MemberImportResult | null>(null);
  const [pending, start] = useTransition();
  const existingKeys = useMemo(() => new Set(existing.map(memberKey)), [existing]);
  const already = rows.filter((r) => existingKeys.has(memberKey(r))).length;

  async function onFile(file: File | undefined) {
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    const fail = (message: string) => { setRows([]); setDups(0); setIgnored([]); setErrors([{ line: 0, message }]); };
    if (!/\.(xlsx|csv)$/i.test(file.name)) return fail("Choose an .xlsx or .csv file.");
    if (file.size > MAX_BYTES) return fail("File is larger than 2 MB.");
    try {
      const out = mapMemberRows(await readSpreadsheet(file, /volunteer|helper|team/i));
      setRows(out.rows); setErrors(out.errors); setDups(out.duplicates); setIgnored(out.unknownHeaders);
    } catch {
      fail("Couldn't read that file. Save it as .xlsx or .csv and try again.");
    }
  }

  if (result && !result.error) return <Result result={result} onClose={onClose} />;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Use the template: Name, Phone, Role 1–3 and Notes. Extra role or &ldquo;Confirmed&rdquo; columns are combined.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void downloadXlsx(volunteerTemplateRows(), "marrymolu-volunteers-template.xlsx", VOLUNTEER_WIDTHS)} className={ui.btnForest}>
          <Download className="h-4 w-4" /> Excel template
        </button>
        <button type="button" onClick={() => downloadCsv(volunteerTemplateRows(), "marrymolu-volunteers-template.csv")} className={ui.btnGhost}>
          <Download className="h-4 w-4" /> CSV template
        </button>
      </div>
      <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line p-4 text-center hover:border-primary">
        <FileSpreadsheet className="h-6 w-6 text-primary" />
        <span className="font-medium">{fileName ?? "Choose an .xlsx or .csv file"}</span>
        <span className="text-xs text-muted">Up to 2 MB and {MAX_VOLUNTEER_ROWS} volunteers</span>
        <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
      </label>
      {ignored.length > 0 && <p className="text-xs text-muted">Ignored columns: {ignored.join(", ")}</p>}
      {(rows.length > 0 || errors.length > 0) && (
        <>
          <p className="text-sm">
            <b>{rows.length}</b> ready{errors.length > 0 && <>, <b className="text-danger">{errors.length}</b> with problems (skipped)</>}
            {dups > 0 && <>, {dups} repeated in the file</>}
            {already > 0 && <span className="text-muted"> · {already} already on the roster will be skipped</span>}
          </p>
          {errors.length > 0 && (
            <ul className="max-h-32 overflow-y-auto rounded-lg border border-danger/30 p-2 text-sm text-danger">
              {errors.map((e, i) => <li key={i}>{e.line > 0 && <>Row {e.line}: </>}{e.message}</li>)}
            </ul>
          )}
          {rows.length > 0 && (
            <ul className="max-h-48 divide-y divide-line overflow-y-auto rounded-lg border border-line text-sm">
              {rows.slice(0, 100).map((r, i) => (
                <li key={i} className="flex gap-2 px-3 py-2">
                  <Check className="h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate"><b>{r.name}</b>{r.role && <span className="text-muted"> · {r.role}</span>}</span>
                  {r.phone && <span className="shrink-0 text-muted">{r.phone}</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {result?.error && <p role="alert" className="text-sm text-danger">{result.error}</p>}
      <button type="button" disabled={!rows.length || pending} className={`${ui.btn} w-full`}
        onClick={() => start(async () => {
          const r = await importMembers(pid, rows).catch(() => ({ error: "Import failed. Check your connection and try again." }));
          setResult(r);
          if (!r.error) onDone();
        })}>
        {pending && <Spinner />}{pending ? "Importing…" : `Import ${rows.length} ${rows.length === 1 ? "volunteer" : "volunteers"}`}
      </button>
    </div>
  );
}
