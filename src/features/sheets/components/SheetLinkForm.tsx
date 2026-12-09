"use client";

import { useActionState } from "react";
import { saveSheetLink } from "../actions";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

export function SheetLinkForm({ projectExternalId, url, tabName, canEdit }: { projectExternalId: string; url: string; tabName: string; canEdit: boolean }) {
  const [state, action] = useActionState(saveSheetLink.bind(null, projectExternalId), undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_12rem]">
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <div>
        <label className={ui.label} htmlFor="sheet-url">Google Sheet link</label>
        <input id="sheet-url" name="url" defaultValue={url} disabled={!canEdit} placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=0" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="sheet-tab">Tab name</label>
        <input id="sheet-tab" name="tabName" defaultValue={tabName} disabled={!canEdit} className={ui.input} />
      </div>
      {canEdit && (
        <div className="sm:col-span-2">
          <p className="mb-3 text-sm text-muted">Open the timeline tab in Google Sheets and copy the URL, so the tab is included. Leave it empty to unlink.</p>
          <SubmitButton className={ui.btn}>Save sheet link</SubmitButton>
        </div>
      )}
    </form>
  );
}
