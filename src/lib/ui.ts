/** Shared Tailwind class strings (design tokens from DESIGN.md). */
export const ui = {
  card: "rounded-xl border border-line bg-surface p-4",
  input:
    "w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/20",
  label: "mb-1 block text-sm text-muted",
  btn: "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-5 py-2.5 font-bold text-accent-foreground transition hover:opacity-90 disabled:opacity-50",
  btnForest:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 font-bold text-primary-foreground transition hover:opacity-90 disabled:opacity-50",
  btnGhost:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line px-4 py-2.5 font-medium transition hover:bg-foreground/5",
  btnDanger:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 font-medium text-danger transition hover:bg-danger/10",
  h1: "font-display text-4xl font-semibold leading-tight",
  muted: "text-sm text-muted",
  wordmark: "font-display font-medium italic text-primary dark:text-foreground",
};
