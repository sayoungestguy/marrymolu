"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useEffect, useTransition } from "react";
import { createLocation, deleteLocation, updateLocation } from "../actions";
import type { LocationDTO } from "../types";
import { Modal } from "@/components/shared/Modal";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

export function LocationDialog({ pid, location, onClose }: { pid: string; location?: LocationDTO; onClose: () => void }) {
  const action = location ? updateLocation.bind(null, pid, location.externalId) : createLocation.bind(null, pid);
  const [state, formAction] = useActionState(action, undefined);
  const [busy, start] = useTransition();
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);

  return (
    <Modal title={location ? "Edit location" : "Add location"} onClose={onClose}>
      <form action={formAction} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <label className="sm:col-span-2"><span className={ui.label}>Name</span>
          <input name="name" required autoFocus defaultValue={location?.name} placeholder="e.g. Gardens by the Bay, Supertree Grove" className={ui.input} /></label>
        <label className="sm:col-span-2"><span className={ui.label}>Address</span>
          <input name="address" defaultValue={location?.address ?? ""} placeholder="Used for the Maps link and the full route" className={ui.input} /></label>
        <label className="sm:col-span-2"><span className={ui.label}>Google Maps link (optional)</span>
          <input name="mapsUrl" type="url" inputMode="url" defaultValue={location?.mapsUrl ?? ""} placeholder="https://maps.app.goo.gl/…" className={ui.input} /></label>
        <label><span className={ui.label}>Time slot</span>
          <input name="timeSlot" defaultValue={location?.timeSlot ?? ""} placeholder="e.g. 7:00am – 8:30am" className={ui.input} /></label>
        <label><span className={ui.label}>Permit</span>
          <select name="permit" defaultValue={location?.permit ?? "not_needed"} className={ui.input}>
            <option value="not_needed">No permit needed</option>
            <option value="pending">Permit pending</option>
            <option value="approved">Permit approved</option>
          </select></label>
        <label className="sm:col-span-2"><span className={ui.label}>Notes</span>
          <textarea name="notes" rows={3} defaultValue={location?.notes ?? ""} placeholder="Best light, booking fee, parking, outfit change…" className={ui.input} /></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <SubmitButton className={ui.btn} pendingLabel="Saving…">{location ? "Save location" : "Add location"}</SubmitButton>
          {location && (
            <button type="button" disabled={busy} className={`${ui.btnDanger} ml-auto`}
              onClick={() => confirm(`Delete ${location.name} and its photos?`) && start(async () => { await deleteLocation(pid, location.externalId); onClose(); })}>
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
