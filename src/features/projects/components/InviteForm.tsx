"use client";

import { useActionState } from "react";
import { createInvite } from "../actions";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";

export function InviteForm({ projectExternalId }: { projectExternalId: string }) {
  const [state, action, pending] = useActionState(createInvite.bind(null, projectExternalId), undefined);
  return (
    <form action={action} className="space-y-3">
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <input name="email" type="email" required placeholder="name@email.com" aria-label="Email" className={`${ui.input} min-w-48 flex-1`} />
        <select name="role" defaultValue="viewer" aria-label="Role" className={`${ui.input} w-auto`}>
          <option value="viewer">Viewer</option>
          <option value="editor">Editor</option>
        </select>
        <button disabled={pending} className={ui.btn}>Invite</button>
      </div>
    </form>
  );
}
