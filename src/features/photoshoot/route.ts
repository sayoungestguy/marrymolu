import type { LocationDTO } from "./types";

export const MAX_PHOTOS_PER_LOCATION = 10;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const place = (l: Pick<LocationDTO, "name" | "address">) => (l.address?.trim() || l.name).trim();

/** Link for a single stop: the saved Maps link, else a Maps search for the address (or name). */
export function mapsLinkFor(l: Pick<LocationDTO, "name" | "address" | "mapsUrl">): string {
  if (l.mapsUrl && /^https:\/\//i.test(l.mapsUrl)) return l.mapsUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place(l))}`;
}

/** Google Maps directions through every stop in order (opens the Maps app on phones). Needs 2+ stops. */
export function routeLink(stops: Pick<LocationDTO, "name" | "address">[]): string | null {
  if (stops.length < 2) return null;
  const [first, ...rest] = stops;
  const last = rest.pop()!;
  const params = new URLSearchParams({ api: "1", origin: place(first), destination: place(last) });
  if (rest.length) params.set("waypoints", rest.map(place).join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Return a new array with the item at `from` moved to `to`. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Storage paths must sit under the project and location they claim to belong to. */
export function isValidPhotoPath(path: string, projectExternalId: string, locationExternalId: string): boolean {
  const prefix = `${projectExternalId}/${locationExternalId}/`;
  return path.startsWith(prefix) && /^[0-9a-f-]{36}\.(jpe?g|png|webp|heic|heif)$/i.test(path.slice(prefix.length));
}
