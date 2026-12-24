import {
  catalogSlotDrawsOwnContent,
  isComponentsView,
  originOfSample,
} from "../../../catalogRuntime/originView";
import { catalogOverflowClips } from "../../../catalogRuntime/canvasOverflow";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";
import type { BoundingBox } from "../selection/types";
import { renderCounters } from "../skia/renderCounters";
import { catalogCarouselControlOf } from "../../../../../../../packages/shared/src/catalog/runtime/carouselLayout";

/**
 * Slot chrome (editor only, not document paint). The definition edit view marks every declared
 * slot (origin color, hatched while empty); on the pages a project component's or layout's slot
 * that holds nothing is hatched (instance color, its visible part — the old page slot marker).
 * The Components page hatches a library origin's declared slots where they
 * hold nothing (the origin's sample in origin color, an instance's in instance color) — a filled
 * slot is not marked. An origin's sample keeps what its slots hold laid out but undrawn
 * (opacity 0): such a slot is hatched as empty at that size.
 */
export function catalogSlotMarks(
  workspace: CatalogWorkspace,
  bounds: ReadonlyMap<string, BoundingBox>,
  hitBounds: ReadonlyMap<string, BoundingBox>,
): CatalogSlotMark[] {
  // Built once per scene change (`catalogOverlayChrome.ts`), not per camera-only frame — the
  // ratchet (`render.overlayChromeBuilt`, pan) keeps it so (2026-10-21).
  if (process.env.NODE_ENV !== "production")
    renderCounters.overlayChromeBuilt += 1;
  const graph = workspace.runtime.graph;
  // One root read per pass (the ADR-246 ratchet counts `workspace.root`).
  const root = workspace.root;
  const components = isComponentsView(root.definitionView);
  const view = !components && !!root.definitionView;
  const records = root.domInputs;
  // The Components page: a record under an origin's sample is the origin's; the rest instances'.
  const pageRole = (record: { sourceId: string; parentId: string }) => {
    for (
      let cursor: { sourceId: string; parentId: string } | undefined = record;
      cursor;
      cursor = records.get(cursor.parentId)
    )
      if (
        originOfSample(cursor.sourceId) ||
        // The project components page draws a component's origin node itself.
        (cursor.sourceId.startsWith("project:node:") &&
          graph.definitionOfTemplateRoot(cursor.sourceId) !== undefined)
      )
        return "origin" as const;
    return "instance" as const;
  };
  // The Components page: content laid out but not drawn (an origin sample's slot contents).
  const undrawn = (id: string) => records.get(id)?.visual.opacity === 0;
  const marks: CatalogSlotMark[] = [];
  for (const record of records.values()) {
    // A declared slot: the node's own (a project component's), or the library template's (a
    // built-in origin's collection host; an instance's record carries its template root's). The
    // record carries both (the resolver's `node.slot ?? inherited.slot`) — no document read per
    // record: this pass runs on every scene change over every page's records
    // (CANVAS_PERF_SCALING_2026-11 — an edit's `graph.getEntry` calls grew with the document).
    if (!record.slot) continue;
    // The indicator group is populated by the Carousel even without authored slot children.
    if (
      record.bindingId === "group" &&
      records.get(record.parentId)?.bindingId === "carousel" &&
      catalogCarouselControlOf(root, record) === "indicators"
    )
      continue;
    // (A slot that draws its own content while empty — a Select's placeholder — is not an empty
    // place, on a Library ◆ card or a page instance: user 2026-11-27.)
    const empty =
      (components
        ? record.children.every(undrawn)
        : record.children.length === 0) &&
      !catalogSlotDrawsOwnContent(record.props);
    if (!view && !empty) continue;
    // A slot of no height has no visible part to clip: its own box (the band shows it) — where
    // the nearest ancestor that clips its children still shows that place, and no further than
    // that ancestor (`catalogSlotLinePlace`), in the definition view too. (Past it — a Table's
    // footer under rows cut at the Table's height — the band was drawn over the page,
    // 2026-12-24. A page body is not clipped by an ancestor and may have no clipped box.)
    const own = bounds.get(record.id);
    const placed = (
      line: BoundingBox,
    ): ReturnType<typeof catalogSlotLinePlace> => {
      for (
        let ancestor = records.get(record.parentId);
        ancestor;
        ancestor = records.get(ancestor.parentId)
      ) {
        if (!catalogOverflowClips(ancestor.visual.overflow)) continue;
        const clip =
          hitBounds.get(ancestor.id) ??
          (ancestor.parentId === "catalog:root"
            ? bounds.get(ancestor.id)
            : undefined);
        return clip && catalogSlotLinePlace(line, clip);
      }
      return { box: line };
    };
    // (A slot with a box: its visible part — the definition view marks its whole box.)
    const box = view ? own : hitBounds.get(record.id);
    const place = own?.height === 0 ? placed(own) : box && { box };
    if (place)
      marks.push({
        ...place,
        empty,
        role: view ? "origin" : components ? pageRole(record) : "instance",
        identity: record.id,
      });
  }
  return marks;
}

/** A slot's editor mark (`catalogSlotMarks`). */
export interface CatalogSlotMark {
  box: BoundingBox;
  empty: boolean;
  role: "origin" | "instance";
  identity: string;
  /**
   * A slot of no height under a box that clips it: the scene px its band may take under its line
   * — that box ends there (`catalogSlotLinePlace`). Absent: nothing cuts the band.
   */
  room?: number;
}

/** The most scene px a zero-height slot band takes — what a spatial query must cover. */
export const SLOT_BAND_MAX = 48;

/**
 * Where a zero-height slot is marked under the nearest ancestor that clips it (`clip` — that
 * ancestor's visible box): its line cut to the box's sides, and the room under the line when the
 * box ends before the tallest band would (the band is content chrome: cut where content is).
 * Undefined: the line is outside the box. The room is a distance, not a box — the mark moves with
 * its record during a drag (`catalogDraggedChrome`) and the limit moves with it.
 * **Why (2026-12-24)**: a Table's empty footer on the Table's bottom edge (scrolled to its end,
 * or a Table as tall as its content) had its band drawn below the Table, over the Button after it.
 */
export function catalogSlotLinePlace(
  line: BoundingBox,
  clip: BoundingBox,
): { box: BoundingBox; room?: number } | undefined {
  const left = Math.max(line.x, clip.x);
  const right = Math.min(line.x + line.width, clip.x + clip.width);
  const room = clip.y + clip.height - line.y;
  if (line.y < clip.y || room < 0 || right <= left) return undefined;
  return {
    box: { x: left, y: line.y, width: right - left, height: 0 },
    ...(room < SLOT_BAND_MAX ? { room } : {}),
  };
}

/**
 * The drawn height of a slot mark (scene units). A slot that has a box is hatched at that box; only
 * one of no height gets a band the author can see and pick — 48 screen px, and never more than 48
 * scene px, so zooming out shrinks it with the content instead of growing it over its neighbours.
 */
export function catalogSlotBand(height: number, zoom: number): number {
  return height > 0 ? height : Math.min(SLOT_BAND_MAX, SLOT_BAND_MAX / zoom);
}

/**
 * The box a slot mark is hatched at (scene units): its band (`catalogSlotBand`) cut to the room
 * its clipping ancestor leaves. Undefined — not drawn — when 1 px or less is left: that is the
 * ancestor's own edge (its border), and the band is not moved up over the content above instead.
 */
export function catalogSlotBandBox(
  mark: { box: BoundingBox; room?: number },
  zoom: number,
): BoundingBox | undefined {
  const band = catalogSlotBand(mark.box.height, zoom);
  if (mark.room === undefined) return { ...mark.box, height: band };
  const height = Math.min(band, mark.room);
  return height > 1 ? { ...mark.box, height } : undefined;
}

/** The leaf records under a record (its own id when it has no children). */
export function catalogLeafRecords(
  records: ReadonlyMap<string, { readonly children: readonly string[] }>,
  id: string,
): string[] {
  const leaves: string[] = [];
  const visit = (current: string) => {
    const children = records.get(current)?.children ?? [];
    if (!children.length) leaves.push(current);
    else children.forEach(visit);
  };
  visit(id);
  return leaves;
}
