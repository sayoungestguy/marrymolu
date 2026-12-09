"use client";

import { useActionState } from "react";
import { signUp } from "../actions";
import { FormMessage } from "./FormMessage";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

export function SignupForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signUp, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <FormMessage state={state} />
      <div>
        <label className={ui.label} htmlFor="displayName">Your name</label>
        <input id="displayName" name="displayName" autoComplete="name" required className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="username">Username</label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none" pattern="[a-zA-Z0-9_.]{3,30}" required className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="password">Password</label>
        <input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required className={ui.input} />
      </div>
      <SubmitButton className={`${ui.btn} w-full`} pendingLabel="Creating account…">{"Create account"}</SubmitButton>
    </form>
  );
}
