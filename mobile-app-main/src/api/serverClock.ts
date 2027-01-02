/**
 * The backend's clock, learned from each response's Date header. A phone clock
 * can be minutes or hours out, and a deadline must not follow it.
 */
let offsetMs = 0;

export function noteServerDate(header: string | null): void {
  const server = header ? Date.parse(header) : NaN;
  if (Number.isFinite(server)) offsetMs = server - Date.now();
}

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function resetServerClock(): void {
  offsetMs = 0;
}
