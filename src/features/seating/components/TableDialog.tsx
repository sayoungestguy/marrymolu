"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useEffect, useState, useTransition } from "react";
import { HelpTip } from "@/components/shared/HelpTip";
import { Modal } from "@/components/shared/Modal";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";
import { createNumberedTables, createTable, deleteTable, updateTable } from "../actions";
import { MAX_NUMBERED_TABLES, missingNumberedTables, nextTableNumber } from "../floorplan";
import type { TableDTO } from "../types";
import { SubmitButton } from "@/components/shared/SubmitButton";

export function TableDialog({
  projectExternalId, table, existingNames, onClose,
}: { projectExternalId: string; table?: TableDTO; existingNames: string[]; onClose: () => void }) {
  const [mode, setMode] = useState<"one" | "many">("one");
  const next = nextTableNumber(existingNames);
  return (
    <Modal title={table ? `Edit ${table.name}` : "Add tables"} onClose={onClose}>
      {!table && (
        <div className="mb-4 flex items-center gap-1">
          <div className="flex rounded-xl bg-foreground/5 p-1 text-sm" role="group" aria-label="How many tables">
            {(["one", "many"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m}
                className={`min-h-9 rounded-lg px-3 ${mode === m ? "bg-surface shadow-sm" : "text-muted"}`}>
                {m === "one" ? "One table" : "Several tables"}
              </button>
            ))}
          </div>
          {mode === "many" && <HelpTip topic="tablesMany" />}
        </div>
      )}
      {table || mode === "one" ? (
        <OneTable projectExternalId={projectExternalId} table={table} nextName={`Table ${next}`} onClose={onClose} />
      ) : (
        <ManyTables projectExternalId={projectExternalId} existingNames={existingNames} next={next} onClose={onClose} />
      )}
    </Modal>
  );
}

function OneTable({ projectExternalId, table, nextName, onClose }: { projectExternalId: string; table?: TableDTO; nextName: string; onClose: () => void }) {
  const action = table ? updateTable.bind(null, projectExternalId, table.externalId) : createTable.bind(null, projectExternalId);
  const [state, formAction] = useActionState(action, undefined);
  const [busy, start] = useTransition();
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <label className="sm:col-span-2"><span className={ui.label}>Name</span>
        <input name="name" required autoFocus defaultValue={table?.name ?? nextName} className={ui.input} /></label>
      <label><span className={ui.label}>Seats</span>
        <input name="capacity" type="number" min={1} max={50} required defaultValue={table?.capacity ?? 10} inputMode="numeric" className={ui.input} /></label>
      <ShapeSelect defaultValue={table?.shape} />
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <SubmitButton className={ui.btn} pendingLabel="Saving…">{table ? "Save table" : "Add table"}</SubmitButton>
        {table && (
          <button
            type="button"
            disabled={busy}
            onClick={() => confirm(`Delete ${table.name}? Its guests become unseated.`) && start(async () => { await deleteTable(projectExternalId, table.externalId); onClose(); })}
            className={`${ui.btnDanger} ml-auto`}
          >
            <Trash2 className="h-4 w-4" /> Delete table
          </button>
        )}
      </div>
    </form>
  );
}

function ManyTables({ projectExternalId, existingNames, next, onClose }: { projectExternalId: string; existingNames: string[]; next: number; onClose: () => void }) {
  const [state, formAction] = useActionState(createNumberedTables.bind(null, projectExternalId), undefined);
  const [count, setCount] = useState(10);
  const [startAt, setStartAt] = useState(next);
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);

  const valid = count >= 1 && count <= MAX_NUMBERED_TABLES && startAt >= 1;
  const toCreate = valid ? missingNumberedTables(existingNames, count, startAt) : [];
  const skipped = valid ? count - toCreate.length : 0;

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <label><span className={ui.label}>How many</span>
        <input name="count" type="number" min={1} max={MAX_NUMBERED_TABLES} required autoFocus value={count || ""} onChange={(e) => setCount(Number(e.target.value))} inputMode="numeric" className={ui.input} /></label>
      <label><span className={ui.label}>Start at number</span>
        <input name="start" type="number" min={1} max={999} required value={startAt || ""} onChange={(e) => setStartAt(Number(e.target.value))} inputMode="numeric" className={ui.input} /></label>
      <label><span className={ui.label}>Seats per table</span>
        <input name="capacity" type="number" min={1} max={50} required defaultValue={10} inputMode="numeric" className={ui.input} /></label>
      <ShapeSelect />
      <p className="rounded-lg bg-blush px-3 py-2 text-sm sm:col-span-2" role="status">
        {!valid ? `Enter 1–${MAX_NUMBERED_TABLES} tables.`
          : toCreate.length === 0 ? `Table ${startAt}${count > 1 ? ` – Table ${startAt + count - 1}` : ""} already exist${count > 1 ? "" : "s"}.`
          : <>Creates <b>Table {startAt}{count > 1 && <> – Table {startAt + count - 1}</>}</b>{skipped > 0 && <> ({skipped} already exist{skipped === 1 ? "s" : ""}, will be skipped)</>}.</>}
      </p>
      <SubmitButton disabled={toCreate.length === 0} className={`${ui.btn} sm:col-span-2`} pendingLabel="Creating…">
        {`Add ${toCreate.length} table${toCreate.length === 1 ? "" : "s"}`}
      </SubmitButton>
    </form>
  );
}

function ShapeSelect({ defaultValue }: { defaultValue?: "round" | "rect" }) {
  return (
    <label><span className={ui.label}>Shape</span>
      <select name="shape" defaultValue={defaultValue ?? "round"} className={ui.input}>
        <option value="round">Round</option>
        <option value="rect">Long / rectangular</option>
      </select></label>
  );
}
