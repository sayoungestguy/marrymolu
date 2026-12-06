"use client";

import { useActionState } from "react";
import { requestPasswordReset, updatePassword } from "../actions";
import { FormMessage } from "./FormMessage";
import { ui } from "@/lib/ui";

export function RequestResetForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <div>
        <label className={ui.label} htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={ui.input} />
      </div>
      <button disabled={pending} className={`${ui.btn} w-full`}>Send reset link</button>
    </form>
  );
}

export function UpdatePasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <div>
        <label className={ui.label} htmlFor="password">New password</label>
        <input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required className={ui.input} />
      </div>
      <button disabled={pending} className={`${ui.btn} w-full`}>Save password</button>
    </form>
  );
}
