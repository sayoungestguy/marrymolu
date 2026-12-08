"use client";

import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { ui } from "@/lib/ui";

export function PrintBar({ backHref }: { backHref: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <Link href={backHref} className={ui.btnGhost}><ArrowLeft className="h-4 w-4" /> Back to seating</Link>
      <button type="button" onClick={() => window.print()} className={ui.btn}><Printer className="h-4 w-4" /> Print / Save as PDF</button>
    </div>
  );
}
