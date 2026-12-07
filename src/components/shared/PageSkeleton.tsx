/** Shown instantly while a page's server data loads. */
export function PageSkeleton({ arch = false }: { arch?: boolean }) {
  const bar = "animate-pulse rounded-md bg-line/70";
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className={`${bar} h-9 w-48`} />
        <div className={`${bar} h-4 w-64 max-w-full`} />
      </div>
      {arch && <div className="mx-auto h-56 w-full max-w-xs animate-pulse rounded-[999px_999px_14px_14px] bg-primary/20" />}
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 rounded-xl border border-line bg-surface p-4">
          <div className={`${bar} h-5 w-1/3`} />
          <div className={`${bar} h-4 w-full`} />
          <div className={`${bar} h-4 w-5/6`} />
        </div>
      ))}
    </div>
  );
}
