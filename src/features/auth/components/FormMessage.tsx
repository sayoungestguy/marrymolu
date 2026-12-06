import type { ActionState } from "@/lib/action-state";

export function FormMessage({ state }: { state: ActionState }) {
  if (state?.error) return <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>;
  if (state?.message) return <p role="status" className="rounded-xl bg-secondary/15 px-3 py-2 text-sm">{state.message}</p>;
  return null;
}
