"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "../actions";
import { FormMessage } from "./FormMessage";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signIn, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <FormMessage state={state} />
      <div>
        <label className={ui.label} htmlFor="identifier">Username or email</label>
        <input id="identifier" name="identifier" autoComplete="username" autoCapitalize="none" required className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={ui.input} />
      </div>
      <SubmitButton className={`${ui.btn} w-full`} pendingLabel="Logging in…">{"Log in"}</SubmitButton>
      <p className="text-right text-sm">
        <Link href="/reset-password" className="text-accent">Forgot password?</Link>
      </p>
    </form>
  );
}
