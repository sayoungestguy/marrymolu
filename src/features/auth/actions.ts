"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { getSiteUrl, safeNext } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

const USERNAME = /^[a-z0-9_.]{3,30}$/;

export async function signIn(_: ActionState, form: FormData): Promise<ActionState> {
  const identifier = String(form.get("identifier") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!identifier || !password) return { error: "Enter your username or email and password." };

  const supabase = await createClient();
  let email = identifier;
  if (!identifier.includes("@")) {
    const { data } = await supabase.rpc("core_email_for_username", { p_username: identifier.toLowerCase() });
    if (!data) return { error: "Incorrect username/email or password." };
    email = data as string;
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Incorrect username/email or password." };
  redirect(safeNext(form.get("next")));
}

const signUpSchema = z.object({
  username: z.string().trim().toLowerCase().regex(USERNAME, "Username: 3–30 chars, letters, numbers, _ or ."),
  displayName: z.string().trim().min(1, "Enter your name").max(80),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function signUp(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { username, displayName, email, password } = parsed.data;

  const supabase = await createClient();
  const { data: taken } = await supabase.rpc("core_email_for_username", { p_username: username });
  if (taken) return { error: "That username is taken." };

  const site = await getSiteUrl();
  const next = safeNext(form.get("next"));
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username, display_name: displayName },
      emailRedirectTo: `${site}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: error.message };
  if (data.session) redirect(next);
  return { message: "Check your email to confirm your account, then log in." };
}

export async function signInWithGoogle(form: FormData) {
  const supabase = await createClient();
  const site = await getSiteUrl();
  const next = safeNext(form.get("next"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${site}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function requestPasswordReset(_: ActionState, form: FormData): Promise<ActionState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { error: "Enter a valid email." };
  const supabase = await createClient();
  const site = await getSiteUrl();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${site}/auth/callback?next=/update-password`,
  });
  return { message: "If that email has an account, a reset link is on its way." };
}

export async function updatePassword(_: ActionState, form: FormData): Promise<ActionState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/projects");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
