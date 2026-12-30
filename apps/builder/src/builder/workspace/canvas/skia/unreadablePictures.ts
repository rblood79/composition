/**
 * The addresses whose picture the Canvas cannot draw although the browser shows it: the site does not let
 * another page read its pixels (no CORS header), so an `<img>` — the Preview's — shows it and the Canvas
 * keeps its placeholder. `imageCache.ts` finds them; the panels say why, where the address is edited.
 *
 * (Apart from `imageCache.ts`: a panel that asks brings no CanvasKit with it.)
 */
const addresses = new Set<string>();
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};

export function noteUnreadablePicture(url: string): void {
  if (addresses.has(url)) return;
  addresses.add(url);
  notify();
}

export function clearUnreadablePictures(): void {
  if (!addresses.size) return;
  addresses.clear();
  notify();
}

export const isUnreadablePicture = (url: unknown): boolean =>
  typeof url === "string" && addresses.has(url);

export function subscribeUnreadablePictures(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
