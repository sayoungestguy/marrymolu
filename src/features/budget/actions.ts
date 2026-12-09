"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { importBudgetSchema, itemSchema, paymentSchema, scenariosSchema, settingsSchema, type ImportItemInput } from "./schema";
import type { GiftScenario } from "./types";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser, getProjectContext } from "@/features/projects/context";

const isUuid = (v: unknown): v is string => z.uuid().safeParse(v).success;
const refresh = (pid: string) => revalidatePath(`/p/${pid}`, "layout");

async function editable(pid: string) {
  const ctx = await getProjectContext(pid);
  if (!ctx.canEdit) throw new Error("View-only access");
  const { supabase } = await getCurrentUser();
  return { ctx, supabase };
}
type Supabase = Awaited<ReturnType<typeof editable>>["supabase"];

/** Category names -> internal ids, creating the missing ones (case-insensitive match). */
async function categoryIds(supabase: Supabase, projectId: number, names: string[]) {
  const { data } = await supabase.from("budget_categories").select("id, name, sort_order").eq("project_id", projectId);
  const map = new Map((data ?? []).map((c) => [c.name.toLowerCase(), c.id as number]));
  let order = Math.max(0, ...(data ?? []).map((c) => c.sort_order as number));
  const missing = [...new Map(names.filter((n) => !map.has(n.toLowerCase())).map((n) => [n.toLowerCase(), n])).values()];
  if (missing.length) {
    const { data: made, error } = await supabase
      .from("budget_categories")
      .insert(missing.map((name) => ({ project_id: projectId, name, sort_order: ++order })))
      .select("id, name");
    if (error || !made) return null;
    made.forEach((c) => map.set(c.name.toLowerCase(), c.id));
  }
  return map;
}

/** Remove categories that no longer have items. */
async function pruneCategories(supabase: Supabase, projectId: number) {
  const [{ data: cats }, { data: used }] = await Promise.all([
    supabase.from("budget_categories").select("id").eq("project_id", projectId),
    supabase.from("budget_items").select("category_id").eq("project_id", projectId),
  ]);
  const inUse = new Set((used ?? []).map((u) => u.category_id));
  const empty = (cats ?? []).filter((c) => !inUse.has(c.id)).map((c) => c.id);
  if (empty.length) await supabase.from("budget_categories").delete().in("id", empty);
}

function parseItem(form: FormData) {
  return itemSchema.safeParse({
    category: form.get("category") ?? "", name: form.get("name") ?? "", quantityNote: form.get("quantityNote") ?? "",
    estimate: form.get("estimate") ?? "", quoted: form.get("quoted") ?? "", taxRate: form.get("taxRate") || 0,
    status: form.get("status") || undefined, vendor: form.get("vendor") ?? "", notes: form.get("notes") ?? "",
  });
}

export async function saveItem(pid: string, itemId: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseItem(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const cats = await categoryIds(supabase, ctx.id, [v.category]);
  if (!cats) return { error: "Could not save the category." };
  const row = {
    category_id: cats.get(v.category.toLowerCase())!, name: v.name, quantity_note: v.quantityNote, estimate_cents: v.estimate,
    quoted_cents: v.quoted, tax_rate: v.taxRate, status: v.status, vendor: v.vendor, notes: v.notes,
  };
  if (itemId) {
    if (!isUuid(itemId)) return { error: "Item not found." };
    const { error } = await supabase.from("budget_items").update(row).eq("project_id", ctx.id).eq("external_id", itemId);
    if (error) return { error: "Could not save the item." };
    await pruneCategories(supabase, ctx.id);
  } else {
    const { error } = await supabase.from("budget_items").insert({ project_id: ctx.id, ...row });
    if (error) return { error: "Could not add the item." };
  }
  refresh(pid);
  return { message: itemId ? "Saved." : `${v.name} added.` };
}

export async function deleteItem(pid: string, itemId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(itemId)) return;
  await supabase.from("budget_items").delete().eq("project_id", ctx.id).eq("external_id", itemId);
  await pruneCategories(supabase, ctx.id);
  refresh(pid);
}

export async function savePayment(pid: string, itemId: string, paymentId: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = paymentSchema.safeParse({
    label: form.get("label") ?? "", amount: form.get("amount") ?? "", dueDate: form.get("dueDate") ?? "",
    isPaid: form.get("isPaid"), paidOn: form.get("paidOn") ?? "", paidBy: form.get("paidBy") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;
  const row = { label: p.label, amount_cents: p.amount!, due_date: p.dueDate, is_paid: p.isPaid, paid_on: p.isPaid ? p.paidOn : null, paid_by: p.paidBy };
  if (paymentId) {
    if (!isUuid(paymentId)) return { error: "Payment not found." };
    const { error } = await supabase.from("budget_payments").update(row).eq("project_id", ctx.id).eq("external_id", paymentId);
    if (error) return { error: "Could not save the payment." };
  } else {
    if (!isUuid(itemId)) return { error: "Item not found." };
    const { data: item } = await supabase.from("budget_items").select("id").eq("project_id", ctx.id).eq("external_id", itemId).maybeSingle();
    if (!item) return { error: "Item not found." };
    const { error } = await supabase.from("budget_payments").insert({ project_id: ctx.id, item_id: item.id, ...row });
    if (error) return { error: "Could not add the payment." };
  }
  refresh(pid);
  return { message: "Saved." };
}

export async function deletePayment(pid: string, paymentId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(paymentId)) return;
  await supabase.from("budget_payments").delete().eq("project_id", ctx.id).eq("external_id", paymentId);
  refresh(pid);
}

/** Tick a payment as paid (today) or unpaid. */
export async function setPaymentPaid(pid: string, paymentId: string, isPaid: boolean, today: string): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(paymentId) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return { error: "Payment not found." };
  const { error } = await supabase
    .from("budget_payments")
    .update({ is_paid: isPaid, paid_on: isPaid ? today : null })
    .eq("project_id", ctx.id)
    .eq("external_id", paymentId);
  if (error) return { error: "Could not update the payment." };
  refresh(pid);
  return {};
}

export async function saveBudgetSettings(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = settingsSchema.safeParse({ total: form.get("total") ?? "", currency: form.get("currency") ?? "SGD" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase.from("core_projects").update({ budget_total: parsed.data.total, currency: parsed.data.currency }).eq("id", ctx.id);
  if (error) return { error: "Could not save the budget." };
  refresh(pid);
  return { message: "Saved." };
}

export async function saveGiftScenarios(pid: string, scenarios: GiftScenario[]): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const parsed = scenariosSchema.safeParse(scenarios);
  if (!parsed.success) return { error: "Check the scenario numbers." };
  const { error } = await supabase.from("core_projects").update({ budget_gift_scenarios: parsed.data }).eq("id", ctx.id);
  if (error) return { error: "Could not save the scenarios." };
  refresh(pid);
  return {};
}

export type BudgetImportResult = { error?: string; imported?: number; payments?: number; categories?: number };

/** Import items from a spreadsheet. Deposits become paid payments; the total budget is set if the sheet has one. */
export async function importBudget(pid: string, items: ImportItemInput[], total: number | null): Promise<BudgetImportResult> {
  const { ctx, supabase } = await editable(pid);
  const parsed = importBudgetSchema.safeParse({ items, total });
  if (!parsed.success) return { error: "Some rows are invalid. Re-check the file and try again." };
  const before = await supabase.from("budget_categories").select("id", { count: "exact", head: true }).eq("project_id", ctx.id);
  const cats = await categoryIds(supabase, ctx.id, parsed.data.items.map((i) => i.category));
  if (!cats) return { error: "Could not create the categories." };
  const created: number[] = [];
  let payments = 0;
  for (let i = 0; i < parsed.data.items.length; i += 100) {
    const chunk = parsed.data.items.slice(i, i + 100);
    const { data, error } = await supabase
      .from("budget_items")
      .insert(chunk.map((it, j) => ({
        project_id: ctx.id, category_id: cats.get(it.category.toLowerCase())!, name: it.name, quantity_note: it.quantityNote,
        estimate_cents: it.estimate, quoted_cents: it.quoted, status: it.status, notes: it.notes, sort_order: i + j,
      })))
      .select("id");
    if (error || !data || data.length !== chunk.length) {
      if (created.length) await supabase.from("budget_items").delete().in("id", created);
      await pruneCategories(supabase, ctx.id);
      return { error: "Could not import the budget, so nothing was added." };
    }
    created.push(...data.map((d) => d.id as number));
    const deposits = chunk.flatMap((it, j) => (it.deposit ? [{
      project_id: ctx.id, item_id: data[j].id, label: "Deposit", amount_cents: it.deposit, is_paid: true, paid_by: it.depositBy,
    }] : []));
    if (deposits.length) {
      const { error: payError } = await supabase.from("budget_payments").insert(deposits);
      if (payError) {
        await supabase.from("budget_items").delete().in("id", created);
        await pruneCategories(supabase, ctx.id);
        return { error: "Could not import the deposits, so nothing was added." };
      }
      payments += deposits.length;
    }
  }
  if (parsed.data.total !== null) await supabase.from("core_projects").update({ budget_total: parsed.data.total }).eq("id", ctx.id);
  refresh(pid);
  const after = await supabase.from("budget_categories").select("id", { count: "exact", head: true }).eq("project_id", ctx.id);
  return { imported: created.length, payments, categories: (after.count ?? 0) - (before.count ?? 0) };
}
