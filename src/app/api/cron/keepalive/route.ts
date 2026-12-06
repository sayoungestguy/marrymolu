import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

// Daily ping so the free Supabase project is never paused for inactivity.
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { error } = await supabase.from("core_projects").select("id", { head: true, count: "exact" });
  return NextResponse.json({ ok: !error });
}
