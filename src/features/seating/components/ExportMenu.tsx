"use client";

import { Download, Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { downloadCsv, downloadXlsx } from "@/lib/spreadsheet";
import { ui } from "@/lib/ui";
import { seatingExportRows } from "../export";
import { GUEST_WIDTHS } from "../template";
import type { GuestDTO, TableDTO } from "../types";

export function ExportMenu({ projectExternalId, guests, tables }: { projectExternalId: string; guests: GuestDTO[]; tables: TableDTO[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);
  const item = "flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm hover:bg-foreground/5";
  const file = `marrymolu-seating-${new Date().toISOString().slice(0, 10)}`;
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" className={ui.btnGhost}>
        <Download className="h-4 w-4" /> Export
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg">
          <button role="menuitem" className={item} onClick={() => { setOpen(false); void downloadXlsx(seatingExportRows(guests, tables), `${file}.xlsx`, GUEST_WIDTHS); }}>
            <Download className="h-4 w-4 text-muted" /> Excel (.xlsx)
          </button>
          <button role="menuitem" className={item} onClick={() => { setOpen(false); downloadCsv(seatingExportRows(guests, tables), `${file}.csv`); }}>
            <Download className="h-4 w-4 text-muted" /> CSV
          </button>
          <Link role="menuitem" href={`/p/${projectExternalId}/seating/print`} className={item}>
            <Printer className="h-4 w-4 text-muted" /> Printable table plan
          </Link>
        </div>
      )}
    </div>
  );
}
