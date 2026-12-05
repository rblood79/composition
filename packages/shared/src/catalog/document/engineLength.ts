import { resolveToken, type TokenRef } from "@composition/rendering";

/**
 * D3 3단계 (2026-12-06) — a declaration of S2 sizing numbers as length refs, as the layout engine reads it:
 * each `{length.…}` → its desktop px. The S2 viewport bound stays (`min(100%, <len>)` — S2 SelectBox
 * `maxWidth`, its group's track `minmax(<len>, min(<len>, 100%))`): the engine resolves `min()` in a size
 * and in a grid track (`grid.rs` `track_function_px`). The DOM maps an inline engine value back to the
 * sheet's formula (`catalogDeviceTrackCss`). `undefined` when a ref does not resolve.
 */
export function catalogEngineLengthText(value: string): string | undefined {
  let complete = true;
  const px = value.replace(/\{length\.[^{}]+\}/g, (ref) => {
    const resolved = resolveToken(ref as TokenRef);
    if (typeof resolved !== "number") complete = false;
    return `${resolved}px`;
  });
  return complete ? px : undefined;
}
