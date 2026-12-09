"use client";

import { useActionState, useEffect } from "react";
import { Modal } from "@/components/shared/Modal";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";
import { createNumberedTables } from "../actions";
import { SubmitButton } from "@/components/shared/SubmitButton";

/** Quick set-up: create "Table 1".."Table n" to match the venue plan. */
export function NumberedTablesDialog({ projectExternalId, existing, onClose }: { projectExternalId: string; existing: number; onClose: () => void }) {
  const [state, action] = useActionState(createNumberedTables.bind(null, projectExternalId), undefined);
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);
  return (
    <Modal title="Set up tables from the plan" onClose={onClose}>
      <form action={action} className="grid gap-3 sm:grid-cols-2">
        <p className={`${ui.muted} text-sm sm:col-span-2`}>
          Creates Table 1, Table 2… up to the number on your floor plan. Tables you already have ({existing}) are kept.
        </p>
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <label><span className={ui.label}>Number of tables</span>
          <input name="count" type="number" min={1} max={100} required autoFocus defaultValue={Math.max(existing, 10)} inputMode="numeric" className={ui.input} /></label>
        <label><span className={ui.label}>Seats per table</span>
          <input name="capacity" type="number" min={1} max={50} required defaultValue={10} inputMode="numeric" className={ui.input} /></label>
        <SubmitButton className={`${ui.btn} sm:col-span-2`} pendingLabel="Creating…">{"Create tables"}</SubmitButton>
      </form>
    </Modal>
  );
}
