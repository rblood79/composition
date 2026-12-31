/**
 * ADR-311 G0 — what every listed palette item gives the illustration emitter: the final node data's
 * kinds and fields, each record's axis sizing, the composition time, and a dump of layout · text
 * measurement to compare between runs.
 *
 * - Items: `PALETTE_COMPONENTS` (what the panel lists), each as the palette places it, except the
 *   Gantt's Start date (the insert day — a card keeps the origin's fixed day).
 * - Arms: `rest`, and `open` (`isOpen` on the item) where a part of the item is a closed overlay.
 * - Fixed inputs: a Chart's sample rows come from its family as the insert awaits them
 *   (`completeChartCreationProps`); an Icon's glyph is named (the insert picks one at random).
 * - Runs: `VITE_ADR311_RUN` names the report; `VITE_ADR311_NOW` moves the clock (`clock.ts`);
 *   `VITE_ADR311_SET` draws with a built-in design system; `VITE_ADR311_CPU` slows the CPU n times.
 * - Conditions: DPR 1 · viewport 1440×900 · en-US · default theme · every chart family and the
 *   calendar · Gantt shape modules loaded first.
 */
import { afterAll, beforeAll, describe, it } from "vitest";
import { cdp, commands } from "vitest/browser";
import { PALETTE_COMPONENTS } from "@/builder/panels/components/usePaletteSearch";
import { catalogCanvasNodeData } from "@/builder/catalogRuntime/canvasBinding";
import type { SkiaNodeData } from "@/builder/workspace/canvas/skia/nodeRendererTypes";
import {
  cardProps,
  compose,
  documentOf,
  installPaletteScene,
  SUBJECT,
} from "./fixture";

const RUN = (import.meta.env.VITE_ADR311_RUN as string | undefined) ?? "run";
const SET = import.meta.env.VITE_ADR311_SET as string | undefined;
const OVERLAY_BODIES = new Set([
  "Popover",
  "Modal",
  "Tooltip",
  "SheetOverlay",
  "Menu",
]);
const CPU = Number(import.meta.env.VITE_ADR311_CPU || 1);
const report: Record<string, unknown>[] = [];
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Plain JSON of node data: typed arrays as lists, a bitmap as a mark. */
const plain = (data: SkiaNodeData) =>
  JSON.parse(
    JSON.stringify(data, (key, value) => {
      if (key === "bitmap") return value ? "bitmap" : null;
      if (ArrayBuffer.isView(value))
        return [...(value as Float32Array)].map(round);
      return typeof value === "number" ? round(value) : value;
    }),
  ) as Record<string, unknown>;

const SECTIONS = [
  "box",
  "text",
  "image",
  "line",
  "arc",
  "path",
  "partialBorder",
  "iconPath",
];

/** `kind` and `section.field` of a node's data and its drawn children. */
function fieldsOf(data: Record<string, unknown>, into: Set<string>): number {
  if (data.visible === false) return 0;
  into.add(`type:${String(data.type)}`);
  let drawn = 0;
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null || key === "children") continue;
    if (SECTIONS.includes(key)) {
      drawn += 1;
      for (const [field, given] of Object.entries(value as object))
        if (given !== undefined && given !== null) into.add(`${key}.${field}`);
      const fill = (value as { fill?: { type?: unknown } }).fill;
      if (fill?.type) into.add(`box.fill:${String(fill.type)}`);
    } else if (
      !["type", "elementId", "x", "y", "width", "height", "visible"].includes(
        key,
      )
    )
      into.add(`node.${key}`);
  }
  for (const effect of (data.effects as { type?: string }[]) ?? [])
    into.add(`effect:${effect.type}`);
  for (const child of (data.children as Record<string, unknown>[]) ?? [])
    drawn += fieldsOf(child, into);
  return drawn;
}

const STYLE_KEYS =
  /^(display|position|width|height|min|max|padding|gap|rowGap|columnGap|flex|align|justify|grid|content(Min|Max)|overflow)/;

function measure(
  key: string,
  type: string,
  initialProps: Record<string, unknown> | undefined,
  extra: Record<string, unknown>,
) {
  const document = documentOf(type, initialProps, extra);
  const start = performance.now();
  const root = compose(document);
  const composed = performance.now();
  const geometry = root.getGeometry(root.canvasInputs.keys());
  const under = new Set<string>();
  const visit = (id: string) => {
    under.add(id);
    for (const child of root.canvasInputs.get(id)?.children ?? []) visit(child);
  };
  // (A record's id is its resolved identity, not the document's node id.)
  const subject = [...root.canvasInputs.values()].find(
    (node) => node.sourceId === SUBJECT,
  );
  if (!subject) throw new Error(`SUBJECT_NOT_COMPOSED:${key}`);
  visit(subject.id);
  const datas = new Map<string, SkiaNodeData>();
  for (const id of under) datas.set(id, catalogCanvasNodeData(root, id));
  const done = performance.now();
  // The same item again: its cost once code and glyph caches are warm.
  const warm = [0, 1, 2].map(() => {
    const from = performance.now();
    const again = compose(document);
    again.getGeometry(again.canvasInputs.keys());
    for (const id of under) catalogCanvasNodeData(again, id);
    return performance.now() - from;
  });

  const fields = new Set<string>();
  let drawn = 0;
  let hidden = 0;
  const records: unknown[] = [];
  for (const [id, given] of datas) {
    const node = root.canvasInputs.get(id)!;
    const data = plain(given);
    if (data.visible === false) hidden += 1;
    const pieces = fieldsOf(data, fields);
    drawn += pieces;
    const style = JSON.parse(root.getAppliedLayoutInput(id) ?? "{}") as Record<
      string,
      unknown
    >;
    records.push({
      id,
      parent: node.parentId,
      type: root.typeOf(node),
      binding: node.bindingId,
      slot: node.slot,
      name: node.name,
      source: node.sourceId,
      hidden: data.visible === false,
      row: node.rowIndex,
      pieces,
      rect: Object.fromEntries(
        Object.entries(geometry.get(id) ?? {}).map(([k, v]) => [
          k,
          typeof v === "number" ? round(v) : v,
        ]),
      ),
      textWidth: root.textIntrinsicWidth(id),
      style: Object.fromEntries(
        Object.entries(style).filter(([k]) => STYLE_KEYS.test(k)),
      ),
      data,
    });
  }
  return {
    key,
    type,
    nodes: datas.size - hidden,
    hidden,
    drawn,
    composeMs: round(composed - start),
    dataMs: round(done - composed),
    warmMs: round(warm.sort((a, b) => a - b)[1]),
    fields: [...fields].sort(),
    records,
  };
}

beforeAll(async () => {
  await installPaletteScene(SET);
  if (CPU > 1)
    await (
      cdp() as unknown as {
        send(method: string, params: object): Promise<unknown>;
      }
    ).send("Emulation.setCPUThrottlingRate", { rate: CPU });
}, 120_000);

afterAll(async () => {
  await commands.writeFile(
    `../../.agent/runs/adr311-g0/inventory-${RUN}.json`,
    `${JSON.stringify({
      run: RUN,
      set: SET || "spectrum2",
      cpu: CPU,
      now: new Date().toISOString(),
      dpr: devicePixelRatio,
      visibility: document.visibilityState,
      agent: navigator.userAgent,
      items: report,
    })}\n`,
  );
});

describe("ADR-311 G0 inventory", () => {
  it.each(PALETTE_COMPONENTS.map((item) => [item.type, item] as const))(
    "%s",
    async (key, item) => {
      const type = item.componentType ?? item.type;
      const props = await cardProps(item);
      const entry: Record<string, unknown> = {
        key,
        type,
        section: item.categoryKey,
        label: item.label,
      };
      report.push(entry);
      try {
        entry.rest = measure(key, type, props, {});
      } catch (error) {
        entry.error = String(error);
        throw error;
      }
      const rest = entry.rest as ReturnType<typeof measure>;
      const closed = (
        rest.records as { type: string; hidden: boolean }[]
      ).filter((record) => record.hidden && OVERLAY_BODIES.has(record.type));
      if (closed.length) {
        entry.closed = [...new Set(closed.map((record) => record.type))];
        try {
          entry.open = measure(key, type, props, { isOpen: true });
        } catch (error) {
          entry.openError = String(error);
        }
      }
      // A drawing with nothing in it is a module that was not ready (or an item with no look).
      entry.empty = rest.drawn === 0;
    },
  );
});
