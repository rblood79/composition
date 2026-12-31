/**
 * ADR-355 — which issue from the shelves was for which maintenance work (breakdown §5): the parts
 * were written out once it was registered — in the two weeks before it began or while it went on — at
 * its site, and fit its asset.
 */
import { conceptRows } from "./conceptRows";
import { inventoryRows } from "./inventoryRows";
import { operationRows } from "./operationRows";
import { dayAt, oncePerWorld } from "./rowText";
import type { SampleRow } from "./types";
import { DAY } from "./world";

const AHEAD = 14 * DAY;
const dayOf = (value: unknown) => dayAt(String(value).slice(0, 10));

/** A stock document's key → the work's. */
export const workIssues = oncePerWorld(
  (world): ReadonlyMap<unknown, unknown> => {
    const { stockDocs, stockLines } = inventoryRows(world);
    const { workOrders } = operationRows(world);
    const shared = conceptRows(world);
    const modelOf = new Map(shared.items!.map((row) => [row.code, row.model]));
    const assetModel = new Map(
      shared.assets!.map((row) => [row.code, modelOf.get(row.item)]),
    );
    const sites = new Map(
      world.locations.map((spot) => [spot.code, spot.site]),
    );
    const own = new Set<unknown>(
      world.content.assetTypes.map(({ model }) => model),
    );
    const linesOf = new Map<unknown, SampleRow[]>();
    for (const line of stockLines!)
      linesOf.set(line.doc, [...(linesOf.get(line.doc) ?? []), line]);
    const out = new Map<unknown, unknown>();
    for (const doc of stockDocs!) {
      if (doc.kind !== "out" || doc.partner || doc.status === "cancelled")
        continue;
      const day = dayAt(doc.date);
      const work = workOrders!.find(
        (one) =>
          !one.parent &&
          // (Registered by then: an issue is for a work there is.)
          String(one.registeredAt) <= String(doc.registeredAt) &&
          dayOf(one.start) - AHEAD <= day &&
          day <= dayOf(one.end) &&
          sites.get(String(one.place)) === sites.get(String(doc.from)) &&
          linesOf.get(doc.id)!.every(({ item }) => {
            const model = modelOf.get(item);
            return !own.has(model) || model === assetModel.get(one.asset);
          }),
      );
      if (work) out.set(doc.id, work.id);
    }
    return out;
  },
);
