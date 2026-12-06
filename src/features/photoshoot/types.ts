export const PERMITS = ["not_needed", "pending", "approved"] as const;
export type Permit = (typeof PERMITS)[number];

export type PhotoDTO = { externalId: string; url: string | null };

export type LocationDTO = {
  externalId: string;
  name: string;
  address: string | null;
  mapsUrl: string | null;
  timeSlot: string | null;
  permit: Permit;
  notes: string | null;
  photos: PhotoDTO[];
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/** `urls` maps storage paths to signed URLs (paths stay on the server). */
export function toLocationDTO(r: Row, urls: Map<string, string> = new Map()): LocationDTO {
  return {
    externalId: r.external_id,
    name: r.name,
    address: r.address ?? null,
    mapsUrl: r.maps_url ?? null,
    timeSlot: r.time_slot ?? null,
    permit: (PERMITS as readonly string[]).includes(r.permit_status) ? r.permit_status : "not_needed",
    notes: r.notes ?? null,
    photos: ((r.photoshoot_location_photos ?? []) as Row[])
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map((p) => ({ externalId: p.external_id, url: urls.get(p.storage_path) ?? null })),
  };
}
