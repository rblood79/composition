/**
 * ADR-311 G1 — every palette item as an exported file: 300 × 300, gray lines on nothing, vectors
 * only, something drawn, clear of the frame, the same twice, and made without touching the Canvas'
 * own state. A contact sheet of all of them is left in the run folder to look at.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import {
  EXPORT_MARGIN,
  EXPORT_SIZE,
  exportIllustration,
} from "@composition/rendering/illustrations/exportSvg";
import type { SceneItem } from "@composition/rendering/illustrations/scene";
import { PALETTE_COMPONENTS } from "@/builder/panels/components/usePaletteSearch";
import { canvasIllustrationScene } from "@/builder/illustrations/canvasIllustrationScene";
import { skiaFontManager } from "@/builder/workspace/canvas/skia/fontManager";
import { getCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import {
  getSkImage,
  loadSkImage,
} from "@/builder/workspace/canvas/skia/imageCache";
import {
  getRegistryVersion,
  skiaNodes,
} from "@/builder/workspace/canvas/skia/useSkiaNode";
import {
  primeChartFile,
  releaseCanvasChartFiles,
  subscribeChartFiles,
} from "../../../../packages/shared/src/components/chart/source/fileStore";
import {
  cardProps,
  compose,
  documentOf,
  installPaletteScene,
  OPEN_ITEMS,
  snapTo,
} from "./fixture";
import { set } from "../adr248-g3/fieldScene";
import { rasterizeSvg } from "./pixels";

const SET = import.meta.env.VITE_ADR311_SET as string | undefined;
const OUT = `../../.agent/runs/adr311-g1/${SET || "spectrum2"}`;
const files: { key: string; svg: string }[] = [];
const report: Record<string, unknown>[] = [];
/** Nothing of its own to draw: a card of it is its guides (Phase 2). */
const BLANK = new Set(["frame"]);

function sceneOf(document: ReturnType<typeof documentOf>): SceneItem[] {
  const root = compose(document, 2);
  const pages = root.pageRootRecords();
  const row = [...root.canvasInputs.values()].find(
    (node) => node.sourceId === "project:node:row",
  )!;
  return canvasIllustrationScene(root, pages, {
    ck: getCanvasKit(),
    fontMgr: skiaFontManager.getFontMgr()!,
    scaffold: new Set([...pages, row.id]),
  });
}
const shapesIn = (items: readonly SceneItem[]): number =>
  items.reduce(
    (sum, item) => sum + (item.kind === "group" ? shapesIn(item.children) : 1),
    0,
  );

beforeAll(async () => {
  await installPaletteScene(SET);
  snapTo(2);
}, 120_000);

afterAll(async () => {
  // (A run of a few tests by name makes no files.)
  if (!files.length) return;
  const [columns, cell] = [16, 150];
  const rows = Math.ceil(files.length / columns);
  const sheet = new OffscreenCanvas(columns * cell, rows * (cell + 14));
  const context = sheet.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.fillStyle = "#c2255c";
  context.font = "10px sans-serif";
  for (const [index, { key, svg }] of files.entries()) {
    const x = (index % columns) * cell;
    const y = Math.floor(index / columns) * (cell + 14);
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await image.decode();
    context.drawImage(image, x, y, cell, cell);
    context.fillText(key, x + 4, y + cell + 8);
  }
  const bytes = new Uint8Array(
    await (await sheet.convertToBlob({ type: "image/png" })).arrayBuffer(),
  );
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000)
    text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  await commands.writeFile(`${OUT}/export-sheet.png`, btoa(text), "base64");
  await commands.writeFile(
    `${OUT}/export-report.json`,
    `${JSON.stringify(report)}\n`,
  );
});

describe("ADR-311 G1 — pictures", () => {
  it("a scene asks for no picture and is the same once the Canvas has it", async () => {
    const asked: string[] = [];
    const own = globalThis.fetch;
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      asked.push(String(input instanceof Request ? input.url : input));
      return own(input, init);
    }) as typeof fetch;
    try {
      const src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>')}`;
      const scenes = () =>
        [
          documentOf("Image", { src }),
          documentOf(
            "Card",
            undefined,
            {},
            {
              backgroundImage: set(`url("${src}")`),
            },
          ),
        ].map((document) => JSON.stringify(sceneOf(document)));
      const before = scenes();
      await new Promise((done) => setTimeout(done, 200));
      expect(asked).toEqual([]);
      expect(getSkImage(src)).toBeNull();
      expect(before[0]).toContain('"role":"media"');
      expect(before[0]).not.toContain("data:image");
      expect(await loadSkImage(src)).not.toBeNull();
      expect(asked.length).toBeGreaterThan(0);
      expect(scenes()).toEqual(before);
    } finally {
      globalThis.fetch = own;
    }
  });
});

describe("ADR-311 G1 — a chart's data file", () => {
  it("a scene starts no read of it and is the same once the Canvas has it", async () => {
    const ref = `asset:sha256-${"3".repeat(64)}`;
    const told: string[] = [];
    const stop = subscribeChartFiles((given) => told.push(given));
    const item = PALETTE_COMPONENTS.find(({ type }) => type === "chart-line")!;
    const props = { ...(await cardProps(item)), dataAsset: ref };
    const scene = () => JSON.stringify(sceneOf(documentOf("Chart", props)));
    try {
      const before = scene();
      await new Promise((done) => setTimeout(done, 200));
      expect(told).toEqual([]);
      primeChartFile(ref, {
        rows: [
          { id: 1, name: "a", value: 3 },
          { id: 2, name: "b", value: 5 },
        ],
        columns: ["id", "name", "value"],
      });
      expect(scene()).toBe(before);
    } finally {
      stop();
      releaseCanvasChartFiles();
    }
  });
});

describe("ADR-311 G1 — the parts drawn in a node", () => {
  const partsIn = (items: readonly SceneItem[]): string[] =>
    items.flatMap((item) => [
      ...(item.part ? [item.part] : []),
      ...(item.kind === "group" ? partsIn(item.children) : []),
    ]);
  it.each([
    ["Calendar", "weekday day"],
    ["DateField", "segment literal"],
    ["ProgressCircle", "track value"],
    ["OtpInput", "cell"],
    ["Rating", "star"],
    ["EventCalendar", "event"],
  ])("%s: %s", async (type, wanted) => {
    const item = PALETTE_COMPONENTS.find((own) => own.type === type)!;
    const parts = partsIn(sceneOf(documentOf(type, await cardProps(item))));
    expect([...new Set(parts)]).toEqual(
      expect.arrayContaining(wanted.split(" ")),
    );
  });
});

describe("ADR-311 G1 — the exported file", () => {
  it.each(PALETTE_COMPONENTS.map((item) => [item.type, item] as const))(
    "%s",
    async (key, item) => {
      const document = documentOf(
        item.componentType ?? item.type,
        await cardProps(item),
        OPEN_ITEMS.has(key) ? { isOpen: true } : {},
      );
      const live = [getRegistryVersion(), [...skiaNodes()].length];
      const from = performance.now();
      const scene = sceneOf(document);
      const sceneMs = performance.now() - from;
      expect([getRegistryVersion(), [...skiaNodes()].length]).toEqual(live);
      const make = (items: SceneItem[]) =>
        exportIllustration(items, { idPrefix: "card-", title: item.label });
      if (BLANK.has(key)) {
        expect(() => make(scene)).toThrow("ILLUSTRATION_EMPTY");
        return;
      }
      const svg = make(scene);
      report.push({
        key,
        shapes: shapesIn(scene),
        elements: svg.match(/<(?!\/)/g)!.length,
        bytes: svg.length,
        sceneMs,
      });
      files.push({ key, svg });
      expect(make(sceneOf(document))).toBe(svg);

      const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
      expect(parsed.querySelector("parsererror")).toBeNull();
      const names = new Set(
        [...parsed.querySelectorAll("*")].map((element) => element.localName),
      );
      for (const name of names)
        expect(
          "svg title desc defs g rect circle line path clipPath linearGradient radialGradient stop filter mask pattern".split(
            " ",
          ),
        ).toContain(name);
      expect(parsed.documentElement.getAttribute("viewBox")).toBe(
        "0 0 300 300",
      );
      const ids = [...parsed.querySelectorAll("[id]")].map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id) => id.startsWith("card-"))).toBe(true);
      for (const [, target] of svg.matchAll(/url\(#([^)]+)\)/g))
        expect(ids).toContain(target);
      for (const [, r, g, b] of svg.matchAll(
        /"#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})"/g,
      ))
        expect([g, b]).toEqual([r, r]);
      expect(svg).not.toMatch(/href|data:|https?:(?!\/\/www\.w3\.org\/2000)/);

      const { data } = await rasterizeSvg(svg, EXPORT_SIZE, EXPORT_SIZE);
      let [ink, outside] = [0, 0];
      const edge = EXPORT_MARGIN - 1;
      for (let y = 0; y < EXPORT_SIZE; y += 1)
        for (let x = 0; x < EXPORT_SIZE; x += 1) {
          if (data[(y * EXPORT_SIZE + x) * 4 + 3]! < 16) continue;
          ink += 1;
          if (Math.min(x, y, EXPORT_SIZE - 1 - x, EXPORT_SIZE - 1 - y) < edge)
            outside += 1;
        }
      expect(outside).toBe(0);
      expect(ink).toBeGreaterThan(100);
    },
  );
});
