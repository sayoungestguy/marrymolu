/** Shared Tailwind class strings (design tokens from DESIGN.md). */
export const ui = {
  card: "rounded-2xl bg-surface p-4 shadow-sm",
  input:
    "w-full rounded-xl border border-black/10 bg-surface px-3 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20",
  label: "mb-1 block text-sm font-medium",
  btn: "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-2.5 font-medium text-primary-foreground shadow-sm transition hover:opacity-90 disabled:opacity-50",
  btnGhost:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-black/10 px-4 py-2.5 font-medium transition hover:bg-black/5",
  btnDanger:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 py-2.5 font-medium text-danger transition hover:bg-danger/10",
  h1: "font-display text-3xl md:text-4xl",
  muted: "text-sm text-muted",
};
