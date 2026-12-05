// @vitest-environment jsdom
/**
 * S2 1.8.0 Slider `trackStyle` · `thumbStyle` · `fillOffset` (2026-10-10 — 조사 §6.1 ③ 개별):
 * - trackStyle thick: 트랙 바가 16px · S2 sm 모서리 (S2 trackStyling thin 4 → ours per-size ·
 *   thick 16, radius sm). 양 consumer — Canvas 는 styleOf 높이 + rule containerVariants 의
 *   radius, DOM 은 트랙 요소 inline.
 * - thumbStyle precise: 좁은 막대 썸 (S2 width 6 · height size+2).
 * - fillOffset: 채움이 그 값에서 시작한다 (RAC SliderFill `offset` — DOM 은 RAC 계산, Canvas 는
 *   `catalogSliderFillLayout` 같은 식).
 */
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { bindCatalogCanvas } from "../canvasBinding";
import { renderCatalogDom } from "../domBinding";
import { catalogSemanticContracts } from "../editContract";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const OWNER = "project:node:slider" as NodeId;

async function open(props: Record<string, unknown>) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:slider-s2" as const,
        name: "Slider S2",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `slider-s2-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const definitionId = catalogPaletteDefinitionId(library, "Slider");
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: OWNER,
          definitionId,
          children: [],
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [
              key,
              { kind: "set", value },
            ]),
          ),
          visual: {},
          sizing: { width: { kind: "set", value: 400 } },
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [OWNER],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const record = [...root.domInputs.values()].find(
    (item) => item.sourceId === OWNER,
  )!;
  const part = (rule: string) =>
    [...root.domInputs.values()].find(
      (item) =>
        (item.ruleId ?? "") === rule && item.id.startsWith(`${record.id}`),
    ) ?? [...root.domInputs.values()].find((item) => item.ruleId === rule);
  const html = renderToStaticMarkup(renderCatalogDom(root, record.id));
  return { root, record, part, html, definitionId };
}

const geometry = (
  root: {
    getGeometry: (ids: readonly string[]) => ReadonlyMap<string, unknown>;
  },
  id: string,
) =>
  root.getGeometry([id]).get(id) as {
    x: number;
    width: number;
    height: number;
  };

describe("S2 Slider trackStyle · thumbStyle · fillOffset", () => {
  it("the Design panel offers Track Style · Thumb Style · Fill Offset", async () => {
    const { definitionId } = await open({});
    const contracts = catalogSemanticContracts(definitionId, "Slider");
    expect(contracts.trackStyle).toMatchObject({
      kind: "enum",
      default: "thin",
    });
    expect(contracts.thumbStyle).toMatchObject({
      kind: "enum",
      default: "default",
    });
    expect(contracts.fillOffset).toMatchObject({ kind: "number" });
  });

  it("trackStyle thick: a 16px bar with the S2 sm corner in both consumers", async () => {
    const { root, part, html } = await open({ trackStyle: "thick" });
    // (S2 `upperTrack` — the bar node in the track row, 2026-11-18; the fill takes its corner.)
    const bar = part("SliderTrackBar")!;
    expect(bar.derivedProps?.trackStyle).toBe("thick");
    expect(part("SliderFill")!.derivedProps?.trackStyle).toBe("thick");
    expect(geometry(root, bar.id).height).toBe(16);
    // (ADR-295 후속: the DOM writes S2 `size()` numbers as the device formula — 16 px on desktop.)
    expect(html).toMatch(
      /<div [^>]*height:calc\(var\(--catalog-token-size-unit\) \* 16 \/ 1\);border-radius:var\(--radius-sm\)[^>]*class="react-aria-SliderTrackBar"/,
    );
    expect(html).toMatch(/class="react-aria-SliderFill"[^>]*border-radius:var\(--radius-sm\)|border-radius:var\(--radius-sm\)[^>]*class="react-aria-SliderFill"/);
    // (The row stays S2 M 32 — both consumers.)
    expect(geometry(root, part("SliderTrack")!.id).height).toBe(32);
    const thin = await open({});
    expect(geometry(root, part("Slider")!.id).height).toBe(
      geometry(thin.root, thin.part("Slider")!.id).height,
    );
    const canvas = bindCatalogCanvas(root, root.pageRootRecords());
    const painted = (id: string) => {
      const radius = (
        getSkiaNode(id) as unknown as {
          box?: { borderRadius?: number | number[] };
        }
      ).box?.borderRadius;
      return Array.isArray(radius) ? radius[0] : radius;
    };
    const corners = [painted(bar.id), painted(part("SliderFill")!.id)];
    canvas.dispose();
    expect(corners).toEqual([4, 4]);
  });

  it("default: the S2 thin bar (4px) across the S2 track row (M 32)", async () => {
    const { root, part } = await open({});
    const track = part("SliderTrack")!;
    const bar = part("SliderTrackBar")!;
    expect(bar.derivedProps?.trackStyle).toBeUndefined();
    expect(geometry(root, track.id).height).toBe(32);
    expect(geometry(root, bar.id).height).toBe(4);
    expect(track.layout.marginTop).toBeUndefined();
  });

  it("thumbStyle precise: a 6-wide, size+2-tall bar in both consumers", async () => {
    const { root, part, html } = await open({ thumbStyle: "precise" });
    const thumb = part("SliderThumb") ?? part("")!;
    const thumbRecord = [...root.domInputs.values()].find(
      (item) => item.bindingId === "sliderthumb",
    )!;
    void thumb;
    const box = geometry(root, thumbRecord.id);
    expect(box.width).toBe(6);
    expect(box.height).toBe(22); // S2 precise M 22 (thumb 20 + 2 — ADR-295 Phase 3c-3c)
    expect(html).toMatch(
      /width:calc\(var\(--catalog-token-size-unit\) \* 6 \/ 1\);height:calc\(var\(--catalog-token-size-unit\) \* 22 \/ 1\)/,
    );
  });

  it("fillOffset 50 (value 30, 0–100): the fill runs 30% → 50% of the track", async () => {
    const { root } = await open({ value: 30, fillOffset: 50 });
    const fill = [...root.domInputs.values()].find(
      (item) => item.bindingId === "sliderfill",
    )!;
    const track = [...root.domInputs.values()].find(
      (item) => (item.ruleId ?? "") === "SliderTrack",
    )!;
    const fillBox = geometry(root, fill.id);
    const trackBox = geometry(root, track.id);
    // (The fill's box is in the bar's coordinates — the bar spans the track.)
    expect(fillBox.width / trackBox.width).toBeCloseTo(0.2, 2);
    expect(fillBox.x / trackBox.width).toBeCloseTo(0.3, 2);
  });

  it("no fillOffset: the fill runs from the start to the value", async () => {
    const { root } = await open({ value: 30 });
    const fill = [...root.domInputs.values()].find(
      (item) => item.bindingId === "sliderfill",
    )!;
    const track = [...root.domInputs.values()].find(
      (item) => (item.ruleId ?? "") === "SliderTrack",
    )!;
    const fillBox = geometry(root, fill.id);
    const trackBox = geometry(root, track.id);
    expect(fillBox.width / trackBox.width).toBeCloseTo(0.3, 2);
    expect(fillBox.x).toBeCloseTo(0, 1);
  });
});
