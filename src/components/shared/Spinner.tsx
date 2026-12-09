import { Loader2 } from "lucide-react";

/** Inline spinner for buttons and loading states. */
export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <Loader2 aria-hidden className={`${className} shrink-0 animate-spin`} />;
}
