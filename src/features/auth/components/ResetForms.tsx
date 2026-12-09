"use client";

import { useActionState } from "react";
import { requestPasswordReset, updatePassword } from "../actions";
import { FormMessage } from "./FormMessage";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

export function RequestResetForm() {
  const [state, action] = useActionState(requestPasswordReset, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <div>
        <label className={ui.label} htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={ui.input} />
      </div>
      <SubmitButton className={`${ui.btn} w-full`}>Send reset link</SubmitButton>
    </form>
  );
}

export function UpdatePasswordForm() {
  const [state, action] = useActionState(updatePassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <div>
        <label className={ui.label} htmlFor="password">New password</label>
        <input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required className={ui.input} />
      </div>
      <SubmitButton className={`${ui.btn} w-full`}>Save password</SubmitButton>
    </form>
  );
}
