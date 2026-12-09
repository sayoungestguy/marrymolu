import "server-only";
import { toCategoryDTO, toItemDTO, type GiftScenario } from "./types";
import { scenariosSchema } from "./schema";
import { createClient } from "@/lib/supabase/server";

export async function getBudget(projectId: number) {
  const supabase = await createClient();
  const [{ data: cats }, { data: items }, { data: project }] = await Promise.all([
    supabase.from("budget_categories").select("external_id, name, sort_order").eq("project_id", projectId),
    supabase
      .from("budget_items")
      .select(
        "external_id, name, quantity_note, estimate_cents, quoted_cents, tax_rate, status, vendor, notes, sort_order, category:budget_categories(external_id), payments:budget_payments(external_id, label, amount_cents, due_date, is_paid, paid_on, paid_by)",
      )
      .eq("project_id", projectId)
      .order("sort_order")
      .order("created_at"),
    supabase.from("core_projects").select("budget_total, currency, budget_gift_scenarios").eq("id", projectId).single(),
  ]);
  const scenarios = scenariosSchema.safeParse(project?.budget_gift_scenarios);
  return {
    categories: (cats ?? []).map(toCategoryDTO),
    items: (items ?? []).map(toItemDTO),
    settings: {
      total: project?.budget_total == null ? null : Number(project.budget_total),
      currency: project?.currency ?? "SGD",
      scenarios: scenarios.success ? (scenarios.data as GiftScenario[]) : null,
    },
  };
}

/** Unpaid payments for the dashboard (small select). */
export async function listUnpaidPayments(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("budget_payments")
    .select("external_id, label, amount_cents, due_date, item:budget_items(name, status)")
    .eq("project_id", projectId)
    .eq("is_paid", false)
    .not("due_date", "is", null)
    .order("due_date");
  return (data ?? [])
    .map((p) => {
      const item = Array.isArray(p.item) ? p.item[0] : p.item;
      return { externalId: p.external_id as string, label: p.label as string, amount: Number(p.amount_cents), dueDate: p.due_date as string, itemName: (item?.name as string) ?? "", skip: item?.status === "not_needed" };
    })
    .filter((p) => !p.skip);
}
