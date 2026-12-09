import { BudgetView } from "@/features/budget/components/BudgetView";
import { getBudget } from "@/features/budget/queries";
import { getProjectContext } from "@/features/projects/context";
import { listGuests } from "@/features/seating/queries";

export const metadata = { title: "Budget · MarryMoLu" };

export default async function BudgetPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  const [budget, guests] = await Promise.all([getBudget(ctx.id), listGuests(ctx.id, { banquetOnly: true })]);
  const banquetGuests = guests.filter((g) => g.rsvp !== "declined").length;
  return (
    <BudgetView
      pid={projectId}
      canEdit={ctx.canEdit}
      categories={budget.categories}
      items={budget.items}
      settings={budget.settings}
      banquetGuests={banquetGuests}
    />
  );
}
