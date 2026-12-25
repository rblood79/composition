import { isNonEmptyString } from "../utils/valueGuards";
export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(value, maximum));
}

/**
 * What fitted sizes and places may be off by: a sum of fitted heights (floating point), an edge
 * (the fit rounds to whole pixels).
 */
export const PANEL_WORKSPACE_ROUNDING = 0.5;

/** Farther than the window is wide or high a boundary does not go. */
export const boundaryReach = (surface: { width: number; height: number }) =>
  2 * Math.max(surface.width, surface.height);

/**
 * What `at` gives for the farthest share (0–1) of a displacement it takes (`null` — it does not),
 * to a quarter pixel of `reach` — `undefined` where it takes none of the shares tried.
 */
export function farthestShare<T>(
  reach: number,
  at: (share: number) => T | null,
): T | undefined {
  let found: T | undefined;
  for (let [least, most] = [0, 1]; (most - least) * reach > 0.25;) {
    const share = (least + most) / 2;
    const tried = at(share);
    if (tried !== null) [least, found] = [share, tried];
    else most = share;
  }
  return found;
}

export function uniqueId(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let suffix = 2;
  while (used.has(`${base}#${suffix}`)) suffix += 1;
  const id = `${base}#${suffix}`;
  used.add(id);
  return id;
}

export function parseStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every(isNonEmptyString)) return null;
  return [...value];
}
