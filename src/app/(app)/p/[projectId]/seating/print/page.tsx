import { getProjectContext } from "@/features/projects/context";
import { PrintBar } from "@/features/seating/components/PrintButton";
import { pinLabel } from "@/features/seating/floorplan";
import { fmtSeats, seatLoad } from "@/features/seating/headcount";
import { getFloorplan, listGuests, listTables } from "@/features/seating/queries";
import type { GuestDTO } from "@/features/seating/types";
import { formatDate } from "@/lib/dates";

export const metadata = { title: "Table plan · MarryMoLu" };

const byName = (a: GuestDTO, b: GuestDTO) => a.name.localeCompare(b.name);

export default async function SeatingPrintPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  const [guests, tables, floorplan] = await Promise.all([listGuests(ctx.id, { banquetOnly: true }), listTables(ctx.id), getFloorplan(ctx.id)]);
  const invited = guests.filter((g) => g.rsvp !== "declined");
  const atTable = (id: string) => invited.filter((g) => g.tableExternalId === id).sort(byName);
  const unseated = invited.filter((g) => !g.tableExternalId || !tables.some((t) => t.externalId === g.tableExternalId)).sort(byName);
  const seatedCount = invited.length - unseated.length;
  const { project } = ctx;
  const load = (id: string) => fmtSeats(seatLoad(atTable(id), project.kidRule));

  return (
    <div className="text-foreground print:text-black">
      <PrintBar backHref={`/p/${projectId}/seating`} />
      <header className="mb-6 border-b border-line pb-4 text-center">
        <h1 className="font-display text-4xl font-medium italic">{project.coupleNames || project.name}</h1>
        <p className="text-sm text-muted print:text-neutral-600">
          {["Table plan", project.venue, formatDate(project.weddingDate)].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-1 text-xs text-muted print:text-neutral-600">
          {seatedCount} of {invited.length} guests seated · {tables.length} tables
        </p>
      </header>

      {floorplan && tables.some((t) => t.position) && (
        <section className="mb-6 break-after-page">
          <div className="relative w-full overflow-hidden rounded-xl border border-line bg-white print:rounded-none print:border-neutral-400" style={{ aspectRatio: `${floorplan.width} / ${floorplan.height}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={floorplan.url} alt="Venue floor plan" className="h-full w-full object-contain" />
            {tables.filter((t) => t.position).map((t) => (
              <span
                key={t.externalId}
                style={{ left: `${t.position!.x * 100}%`, top: `${t.position!.y * 100}%` }}
                className="absolute flex h-8 min-w-8 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-primary bg-white px-1 text-[10px] font-bold leading-none text-black shadow print:shadow-none"
              >
                {pinLabel(t.name)}
                <span className="text-[8px] font-normal">{load(t.externalId)}/{t.capacity}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {tables.length === 0 ? (
        <p className="text-center text-muted">No tables yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-3">
          {tables.map((t) => {
            const people = atTable(t.externalId);
            const diets = people.filter((g) => g.dietary);
            return (
              <section key={t.externalId} className="print-avoid-break rounded-xl border border-line bg-surface p-4 print:rounded-md print:border-neutral-400 print:bg-white print:p-3">
                <h2 className="flex items-baseline justify-between font-display text-2xl font-semibold print:text-xl">
                  {t.name}
                  <span className="font-sans text-xs font-normal text-muted print:text-neutral-600">{load(t.externalId)}/{t.capacity}</span>
                </h2>
                <ol className="mt-2 space-y-0.5 text-sm print:text-[11px]">
                  {people.map((g, i) => (
                    <li key={g.externalId} className="flex gap-2">
                      <span className="w-4 text-right text-muted print:text-neutral-500">{i + 1}</span>
                      <span>{g.name}{project.kidRule && g.isYoungChild && " 👶"}{g.dietary && <sup className="ml-0.5 text-accent print:text-black">*</sup>}</span>
                    </li>
                  ))}
                  {people.length === 0 && <li className="text-muted">Empty</li>}
                </ol>
                {diets.length > 0 && (
                  <p className="mt-2 border-t border-dashed border-line pt-2 text-xs text-muted print:border-neutral-300 print:text-[10px] print:text-neutral-700">
                    * {diets.map((g) => `${g.name.split(" ")[0]}: ${g.dietary}`).join("; ")}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}

      {unseated.length > 0 && (
        <section className="print-avoid-break mt-6 rounded-xl border border-dashed border-line p-4 print:border-neutral-400">
          <h2 className="font-display text-xl font-semibold">Not yet seated ({unseated.length})</h2>
          <p className="mt-1 text-sm print:text-[11px]">{unseated.map((g) => g.name).join(", ")}</p>
        </section>
      )}
    </div>
  );
}
