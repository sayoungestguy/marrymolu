"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useEffect, useTransition } from "react";
import { createTable, deleteTable, updateTable } from "../actions";
import type { TableDTO } from "../types";
import { Modal } from "@/components/shared/Modal";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";

export function TableDialog({ projectExternalId, table, nextName, onClose }: { projectExternalId: string; table?: TableDTO; nextName: string; onClose: () => void }) {
  const action = table ? updateTable.bind(null, projectExternalId, table.externalId) : createTable.bind(null, projectExternalId);
  const [state, formAction, pending] = useActionState(action, undefined);
  const [busy, start] = useTransition();
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);

  return (
    <Modal title={table ? `Edit ${table.name}` : "Add table"} onClose={onClose}>
      <form action={formAction} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <label className="sm:col-span-2"><span className={ui.label}>Name</span>
          <input name="name" required autoFocus defaultValue={table?.name ?? nextName} className={ui.input} /></label>
        <label><span className={ui.label}>Seats</span>
          <input name="capacity" type="number" min={1} max={50} required defaultValue={table?.capacity ?? 10} inputMode="numeric" className={ui.input} /></label>
        <label><span className={ui.label}>Shape</span>
          <select name="shape" defaultValue={table?.shape ?? "round"} className={ui.input}>
            <option value="round">Round</option>
            <option value="rect">Long / rectangular</option>
          </select></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button disabled={pending} className={ui.btn}>{pending ? "Saving…" : table ? "Save table" : "Add table"}</button>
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
    </Modal>
  );
}
