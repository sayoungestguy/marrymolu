"use client";

import { ImageUp, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { compressImage } from "@/lib/image";
import { ui } from "@/lib/ui";
import { recordFloorplan } from "../actions";
import { FLOORPLAN_BUCKET, FLOORPLAN_MAX_SIDE, MAX_FLOORPLAN_BYTES } from "../floorplan";

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function dimensions(blob: Blob): Promise<{ width: number; height: number }> {
  const bmp = await createImageBitmap(blob);
  const d = { width: bmp.width, height: bmp.height };
  bmp.close();
  return d;
}

/** Upload (or replace) the venue floor plan: compress in the browser, upload to storage, then record it. */
export function FloorplanUpload({ projectExternalId, label = "Upload floor plan", className }: { projectExternalId: string; label?: string; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    if (!EXT[file.type]) return setError("Use a JPEG, PNG or WebP image. For a PDF, take a screenshot of the plan first.");
    setBusy(true);
    try {
      const { blob, type } = await compressImage(file, FLOORPLAN_MAX_SIDE, 0.88);
      if (blob.size > MAX_FLOORPLAN_BYTES) throw new Error("The image is over 8 MB, even after compressing.");
      const { width, height } = await dimensions(blob);
      const path = `${projectExternalId}/floorplan/${crypto.randomUUID()}.${EXT[type] ?? "jpg"}`;
      const { createClient } = await import("@/lib/supabase/client");
      const { error: upErr } = await createClient().storage.from(FLOORPLAN_BUCKET).upload(path, blob, { contentType: type });
      if (upErr) throw new Error("Upload failed. Check your connection and try again.");
      const r = await recordFloorplan(projectExternalId, { path, width, height });
      if (r.error) throw new Error(r.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={className ?? ui.btnGhost}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />} {busy ? "Uploading…" : label}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
      {error && <span role="alert" className="max-w-xs text-xs text-danger">{error}</span>}
    </span>
  );
}
