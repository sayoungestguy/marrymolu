"use client";

import { LogOut } from "lucide-react";
import { useFormStatus } from "react-dom";
import { signOut } from "@/features/auth/actions";
import { Spinner } from "./Spinner";

function Inner({ variant }: { variant: "nav" | "header" }) {
  const { pending } = useFormStatus();
  const base =
    "group flex min-h-11 items-center gap-3 rounded-xl px-3 transition-all duration-200 ease-out " +
    "hover:bg-danger/10 hover:text-danger focus-visible:bg-danger/10 focus-visible:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/40 " +
    "active:scale-95 disabled:opacity-60";
  const cls = variant === "nav" ? `${base} w-full text-muted` : `${base} border border-line font-medium hover:border-danger/40`;
  return (
    <button type="submit" disabled={pending} aria-busy={pending} title="Log out" className={cls}>
      {pending ? <Spinner className="h-5 w-5" /> : (
        <LogOut className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1 group-focus-visible:translate-x-1" />
      )}
      <span className={variant === "nav" ? "hidden xl:inline" : "hidden sm:inline"}>{pending ? "Logging out…" : "Log out"}</span>
    </button>
  );
}

/** Log-out button: turns red with the icon sliding out on hover/focus, presses in on tap, spins while signing out. */
export function LogoutButton({ variant = "nav" }: { variant?: "nav" | "header" }) {
  return <form action={signOut}><Inner variant={variant} /></form>;
}
