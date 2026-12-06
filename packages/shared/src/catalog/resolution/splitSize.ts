/**
 * A size the Styles panel keeps in two fields by its unit (style-ssot §1) — px in `sizing`, any other in
 * `layout` (a maximum's `60%`) or `visual` (a width's · height's · minimum's `100%` · `fit-content`): across
 * the cascade of writes (a node's base, its breakpoint layers, an instance's · a position patch's) the last
 * field written wins and the other's earlier value goes — base px under a mobile `60%` · `100%`, and the
 * reverse, alike (미뤄 둔 목록 5번 · 사용자 「넓혀서」, 2026-12-06). Both in one write keep the consumers'
 * own order: a maximum's `layout` value, a width's · height's px. Consumers then read whichever is left.
 * The resolver and the Styles panel (`catalogFieldsAt`) read this one decision.
 */
export const CATALOG_SPLIT_SIZE_KEYS = {
  layout: ["maxWidth", "maxHeight"],
  visual: ["width", "height", "minWidth", "minHeight"],
} as const;

export type CatalogSplitSizeSource =
  | {
      readonly sizing?: Readonly<Record<string, unknown>>;
      readonly layout?: Readonly<Record<string, unknown>>;
      readonly visual?: Readonly<Record<string, unknown>>;
    }
  | undefined;

function writtenSize(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value !== "object") return true;
  // (A write: `set` with a value — a `set` of `null` clears the px, as `remove` does.)
  const write = value as { kind?: string; value?: unknown };
  return (
    write.kind === "set" && write.value !== null && write.value !== undefined
  );
}

/**
 * Whether `sizing` holds any of `field`'s keys — without one, `catalogDropShadowedSize` changes nothing, so a
 * caller skips building its sources (a resolve runs it on every node).
 */
export function catalogHasSplitSizePx(
  sizing: Readonly<Record<string, unknown>>,
  field: keyof typeof CATALOG_SPLIT_SIZE_KEYS,
): boolean {
  return CATALOG_SPLIT_SIZE_KEYS[field].some(
    (key) => sizing[key] !== undefined,
  );
}

/** Drops the shadowed field's value of each split key — `sources` are the writes in cascade order. */
export function catalogDropShadowedSize(
  sources: readonly CatalogSplitSizeSource[],
  other: keyof typeof CATALOG_SPLIT_SIZE_KEYS,
  sizing: Record<string, unknown>,
  targets: ReadonlyArray<Record<string, unknown> | undefined>,
): void {
  for (const key of CATALOG_SPLIT_SIZE_KEYS[other]) {
    let last: "sizing" | "other" | undefined;
    for (const source of sources) {
      const px = writtenSize(source?.sizing?.[key]);
      const unit = writtenSize(source?.[other]?.[key]);
      // (Both in one write: a maximum's other value — `containerTracks`' order, an authored `60%` over a px;
      //  a width's · height's px — `sizing.width ?? visual.width`, the Canvas · DOM order.)
      if (px && unit) last = other === "layout" ? "other" : "sizing";
      else if (px) last = "sizing";
      else if (unit) last = "other";
    }
    // (Only a value the winner holds hides the other: a px cleared to `null` on a later layer leaves the
    //  other field's value — the consumers' `sizing ?? visual` falls to it, as before.)
    if (last === "sizing") {
      if (sizing[key] !== undefined && sizing[key] !== null)
        for (const target of targets) if (target) delete target[key];
    } else if (
      last === "other" &&
      targets.some(
        (target) => target?.[key] !== undefined && target[key] !== null,
      )
    )
      delete sizing[key];
  }
}
