"use client";

/* eslint-disable @next/next/no-img-element -- signed URLs from private storage; next/image would need remotePatterns per project */
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { deletePhoto, recordPhoto } from "../actions";
import { MAX_PHOTO_BYTES, MAX_PHOTOS_PER_LOCATION } from "../route";
import type { LocationDTO, PhotoDTO } from "../types";
import { Modal } from "@/components/shared/Modal";
import { compressImage } from "@/lib/image";

const EXT_BY_TYPE: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };

export function PhotoStrip({ pid, location, canEdit }: { pid: string; location: LocationDTO; canEdit: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string>();
  const [viewing, setViewing] = useState<PhotoDTO | null>(null);
  const [, start] = useTransition();
  const room = MAX_PHOTOS_PER_LOCATION - location.photos.length;

  async function upload(files: FileList) {
    setError(undefined);
    const list = [...files].slice(0, room);
    if (files.length > room) setError(`Up to ${MAX_PHOTOS_PER_LOCATION} photos per location.`);
    setUploading(list.length);
    // Load the Supabase browser client only when someone actually uploads.
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    for (const file of list) {
      try {
        const { blob, type } = await compressImage(file);
        const ext = EXT_BY_TYPE[type];
        if (!ext) throw new Error("Use a JPEG, PNG, WebP or HEIC photo.");
        if (blob.size > MAX_PHOTO_BYTES) throw new Error(`${file.name} is over 5 MB.`);
        const path = `${pid}/${location.externalId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("photoshoot").upload(path, blob, { contentType: type });
        if (upErr) throw new Error("Upload failed. Check your connection.");
        const r = await recordPhoto(pid, location.externalId, path);
        if (r.error) throw new Error(r.error);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (input.current) input.current.value = "";
  }

  if (!location.photos.length && !canEdit) return null;
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {location.photos.map((p) => (
          <button key={p.externalId} type="button" onClick={() => setViewing(p)} className="h-14 w-20 overflow-hidden rounded-md bg-line" aria-label="View photo">
            {p.url && <img src={p.url} alt="" loading="lazy" className="h-full w-full object-cover" />}
          </button>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <span key={i} className="grid h-14 w-20 place-items-center rounded-md bg-line"><Loader2 className="h-4 w-4 animate-spin text-muted" /></span>
        ))}
        {canEdit && room > 0 && (
          <label className="grid h-14 w-20 cursor-pointer place-items-center rounded-md border border-dashed border-line text-muted hover:border-accent hover:text-accent" title="Add photos">
            <ImagePlus className="h-5 w-5" />
            <span className="sr-only">Add reference photos</span>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple className="sr-only"
              onChange={(e) => e.target.files?.length && upload(e.target.files)} />
          </label>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      {viewing && (
        <Modal title={location.name} onClose={() => setViewing(null)}>
          {viewing.url && <img src={viewing.url} alt={`Reference photo for ${location.name}`} className="max-h-[70dvh] w-full rounded-lg object-contain" />}
          {canEdit && (
            <button
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-danger hover:bg-danger/10"
              onClick={() => confirm("Delete this photo?") && start(async () => { await deletePhoto(pid, viewing.externalId); setViewing(null); })}
            >
              <Trash2 className="h-4 w-4" /> Delete photo
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}
