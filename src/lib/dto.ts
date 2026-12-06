/**
 * Internal `id` and FK columns must never reach the client.
 * Every DTO mapper passes its output through `assertNoInternalIds` in tests.
 */
const INTERNAL_KEY = /^(id|.+_id)$/;

export function findInternalKeys(obj: Record<string, unknown>): string[] {
  return Object.keys(obj).filter((k) => INTERNAL_KEY.test(k) && !k.endsWith("external_id"));
}

export function assertNoInternalIds(obj: Record<string, unknown>): void {
  const leaked = findInternalKeys(obj);
  if (leaked.length) throw new Error(`Internal id leaked to DTO: ${leaked.join(", ")}`);
}
