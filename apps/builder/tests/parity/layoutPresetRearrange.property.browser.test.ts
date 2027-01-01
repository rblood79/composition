/**
 * 레이아웃 프리셋 「재배치」 경우 표의 N5 — Canvas 와 Preview 의 좌표가 같다.
 *
 * 표와 입력 축은 `src/builder/catalogRuntime/__tests__/layoutPresetRearrange.property.test.ts` 머리말,
 * 경우를 만드는 틀은 `support/layoutPresetScenario.ts` 다. 같은 무작위 경우를 실제 workspace 에서
 * 실행하고, 잰 상태마다 (프리셋 적용 직후 · 본문 조작 뒤) 세 폭에서 본문과 그 직속 자식의 상자를 두
 * consumer 로 읽는다 — Canvas = 엔진 (`root.getGeometry`), Preview = product DOM binding
 * (`renderCatalogDom`) 의 `getBoundingClientRect`. 브라우저 창을 그 폭의 화면 크기로 맞춰 `100vh` 가
 * 두 쪽에서 같은 높이다.
 *
 * 실행: `pnpm -F @composition/builder exec vitest run --project parity tests/parity/layoutPresetRearrange.property.browser.test.ts`
 * 다시 점검: `VITE_PRESET_TABLE_SEED=<숫자> VITE_PRESET_TABLE_RUNS=200`, 한 경우: `VITE_PRESET_TABLE_CASE='<JSON>'`.
 */
import { createRoot, type Root } from "react-dom/client";
import fc from "fast-check";
import { afterAll, beforeAll, expect, it } from "vitest";
import { page as browserPage } from "vitest/browser";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import type { NodeId } from "../../../../packages/shared/src/catalog/document/types";
import { CANVAS_VIEWPORT } from "../../../../packages/shared/src/catalog/runtime/canvasBreakpoints";
import { applyCatalogPreviewTheme } from "../../../../packages/shared/src/catalog/runtime/domView.runtime";
import { loadCatalogSideNav } from "../../../../packages/shared/src/catalog/runtime/sideNav.lazy";
import { catalogThemeState } from "../../../../packages/shared/src/catalog/runtime/theme";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import {
  failureText,
  freshMainBoxes,
  openPresetLayout,
  presetScenario,
  runPresetScenario,
  type PresetScenario,
  type PresetScenarioHost,
} from "@/builder/catalogRuntime/__tests__/support/layoutPresetScenario";

const SEED = Number(import.meta.env.VITE_PRESET_TABLE_SEED ?? 20270101);
const RUNS = Number(import.meta.env.VITE_PRESET_TABLE_RUNS ?? 40);
const CASE = import.meta.env.VITE_PRESET_TABLE_CASE as string | undefined;
/** A box the two consumers may differ by (sub-pixel rounding of fractional tracks). */
const TOLERANCE = 1;
/** How long a difference may last before it counts (the Preview's own motion ends well within it). */
const SETTLE_MS = 2_000;

let host: HTMLDivElement;
let reactRoot: Root;
let scenarioHost: PresetScenarioHost;
let fresh: ReturnType<typeof freshMainBoxes>;
/** Boxes read on both sides (a run that compared nothing proves nothing). */
let compared = 0;
const css = document.createElement("style");
const noTransition = document.createElement("style");

beforeAll(async () => {
  await initEngineWasm();
  // (Until its chunk loads, the first SideNav draws an empty box — 42px wide, not its content's width.)
  await loadCatalogSideNav();
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  noTransition.textContent =
    "*, *::before, *::after { transition: none !important; animation: none !important; }";
  document.head.append(noTransition);
  host = document.createElement("div");
  host.style.cssText = "position:absolute;left:0;top:0";
  document.body.append(host);
  reactRoot = createRoot(host);
  const workspace = {
    textMeasure: catalogTextMeasure,
    theme: catalogThemeState,
  };
  scenarioHost = {
    library: await buildCodeCatalogLibrary(),
    engine: createLayoutEngine(),
    storage: () =>
      new CatalogStorage(indexedDB, `preset-parity-${Math.random()}`),
    workspace,
  };
  fresh = freshMainBoxes({ ...scenarioHost, engine: createLayoutEngine() });
});
afterAll(() => {
  reactRoot.unmount();
  host.remove();
  css.remove();
  noTransition.remove();
  document.getElementById("runtime-theme-vars")?.remove();
  document.documentElement.removeAttribute("data-theme");
});

const frames = () =>
  new Promise<void>((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => done())),
  );

async function run(scenario: PresetScenario) {
  const opened = openPresetLayout(scenarioHost);
  applyCatalogPreviewTheme(
    catalogThemeState(opened.graph as CatalogGraph) as never,
  );
  const { workspace } = opened;
  const elementOf = (id: NodeId) => {
    const record = workspace.recordsOfNode(id)[0];
    return record
      ? host.querySelector(`[data-catalog-id="${CSS.escape(record)}"]`)
      : null;
  };
  try {
    return await runPresetScenario(opened, scenario, {
      fresh,
      onLayout: async ({ breakpoint, rootId, children, box, fail }) => {
        const { width, height } = CANVAS_VIEWPORT[breakpoint];
        await browserPage.viewport(width, height);
        // (The Preview's `html` · `body` are as high as the screen: the page body's `min-height: 100%`.)
        host.style.width = `${width}px`;
        host.style.height = `${height}px`;
        reactRoot.render(
          renderCatalogDom(workspace.root, workspace.recordsOfNode(rootId)[0]!),
        );
        await frames();
        const keys = ["x", "y", "width", "height"] as const;
        const shown = (value: ReturnType<typeof box>) =>
          !!value && value.width > 0.5 && value.height > 0.5;
        const text = (value: ReturnType<typeof box>) =>
          value
            ? keys.map((key) => Math.round(value[key] * 10) / 10).join(",")
            : "-";
        const nameOf = (id: NodeId) => {
          if (id === rootId) return "본문";
          const slot = workspace.runtime.graph.getEntry(id);
          return (slot?.kind === "node" && slot.slot?.name) || "직속 요소";
        };
        /** The boxes that differ now (and how many were read on both sides). */
        const compare = () => {
          const root = elementOf(rootId)?.getBoundingClientRect();
          if (!root) return { differing: ["본문의 DOM 이 없다"], read: 0 };
          const differing: string[] = [];
          let read = 0;
          for (const id of [rootId, ...children]) {
            const canvas = box(id);
            const rect = elementOf(id)?.getBoundingClientRect();
            const dom = rect && {
              x: rect.x - root.x,
              y: rect.y - root.y,
              width: rect.width,
              height: rect.height,
            };
            // (Hidden on both sides: `display: none` has no box.)
            if (!shown(canvas) && !shown(dom)) continue;
            read += 1;
            if (
              !canvas ||
              !dom ||
              keys.some((key) => Math.abs(canvas[key] - dom[key]) > TOLERANCE)
            )
              differing.push(
                `${nameOf(id)}: Canvas ${text(canvas)} ≠ Preview ${text(dom)}`,
              );
          }
          return { differing, read };
        };
        // (Where the Preview comes to rest: a side panel that opens again — tablet → desktop — brings
        //  its content back 200 ms later, S2's motion, and its column is 42px until then.)
        const deadline = performance.now() + SETTLE_MS;
        let result = compare();
        while (result.differing.length && performance.now() < deadline) {
          await frames();
          result = compare();
        }
        compared += result.read;
        for (const message of result.differing) fail(message);
      },
    });
  } finally {
    reactRoot.render(null);
    scenarioHost.engine.clear();
  }
}

it("Canvas and Preview place the body's children the same in every case (N5)", async () => {
  const failures: string[] = [];
  const cases = CASE
    ? [JSON.parse(CASE) as PresetScenario]
    : fc.sample(presetScenario(), { seed: SEED, numRuns: RUNS });
  for (const scenario of cases) {
    const violations = (await run(scenario)).filter(
      (item) => item.invariant === "N5",
    );
    if (violations.length) failures.push(failureText(scenario, violations));
  }
  expect(failures.slice(0, 5).join("\n\n")).toBe("");
  expect(failures).toHaveLength(0);
  expect(compared).toBeGreaterThan(cases.length * 9);
}, 600_000);
