"use client";

import { useFormStatus } from "react-dom";
import { Spinner } from "./Spinner";

/**
 * Form submit button that disables itself and shows a spinner while the form's action runs.
 * `pendingLabel` replaces the text while saving (defaults to the normal label).
 */
export function SubmitButton({
  children, pendingLabel, className, disabled, title,
}: { children: React.ReactNode; pendingLabel?: React.ReactNode; className?: string; disabled?: boolean; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || disabled} aria-busy={pending} title={title} className={className}>
      {pending && <Spinner />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
