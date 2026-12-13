/** Short random id. Uses crypto.randomUUID when available (browser and Node 19+). */
export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().slice(0, 13).replace(/-/g, "");
  return Math.random().toString(36).slice(2, 14);
}
