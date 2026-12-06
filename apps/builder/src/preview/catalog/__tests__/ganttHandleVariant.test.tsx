// @vitest-environment jsdom
/**
 * (2026-12-06, 사용자 「Gantt 에도 Line | Pill · 경계 전체」) Gantt 의 목록 · 시간축 경계 손잡이: Gantt 루트의
 * 「Handle: Line | Pill」 (`handleVariant`) 이 —
 *
 * - Preview: Gantt 요소의 `data-handle-variant` (생성 시트의 pill · 선 선택자가 읽는다 — 규칙의 Do 가 쓴 실행
 *   값도), 목록 Column 의 RAC `ColumnResizer` 는 Gantt 루트의 상자 `.gantt-list-resizer` 안 (경계 전체 —
 *   `CatalogResizerOutside`),
 * - Canvas: Table 의 시간축 view (`tableTimelineView` — 바꾸면 셀이 다시 그려진다) → 시간축 본문 셀이 경계의
 *   pill 휴지 모양 (4 × 24 gray-400) 을 본문 가운데에 자기 행 높이만큼 그린다.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Shape } from "@composition/rendering";
import { act, cleanup, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { definitionTypeName } from "../../../../../../packages/shared/src/catalog/commands/context";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { cssVarColor } from "../../../../../../packages/shared/src/catalog/runtime/rulePaint";
import { catalogPaletteInsertCommand } from "../../../builder/catalogRuntime/paletteInsert";
import { tableTimelineShapes } from "../../../builder/catalogRuntime/tableTimelineShapes";
import { openAdr280Preview } from "./support/adr280Harness";

async function openGantt() {
  const h = await openAdr280Preview([]);
  const workspace = h.workspace;
  const cmd = catalogPaletteInsertCommand(
    {
      graph: workspace.runtime.graph,
      get records() {
        return workspace.root.domInputs;
      },
      selection: () => workspace.session.getSnapshot().selection,
      itemOfRecord: (id: string) => workspace.itemOfRecord(id),
      pageContent: () => ({
        kind: "node" as const,
        id: "project:node:home-body" as NodeId,
      }),
      newId: workspace.newId,
    },
    "Gantt",
    { defaultDate: "2026-11-23" },
  );
  const ganttId = workspace.execute(cmd!).plan.selectAfter![0] as NodeId;
  const group = workspace.runtime.graph.getEntry(ganttId);
  if (group?.kind !== "node") throw Error("Missing Gantt");
  expect(definitionTypeName(workspace.runtime.graph, group.definitionId)).toBe(
    "Gantt",
  );
  act(() => h.flush());
  const write = (handleVariant: string) =>
    act(() => {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: ganttId }],
          props: { handleVariant: { kind: "set", value: handleVariant } },
        } as never),
      );
      h.flush();
    });
  const records = () => [...workspace.root.canvasInputs.values()];
  const table = () =>
    records().find(
      (node) => typeof node.props.catalogTimelineSource === "string",
    )!;
  const axisCell = () =>
    records().find(
      (node) =>
        node.ruleId === "Cell" && node.props.catalogTimelinePart !== undefined,
    )!;
  return { h, ganttId, write, table, axisCell };
}

const pillOf = (shapes: Shape[]) =>
  shapes
    .filter((shape) => shape.type === "container")
    .flatMap(
      (shape) =>
        (shape as { children?: Shape[] }).children?.filter(
          (child) => child.type === "roundRect",
        ) ?? [],
    ) as { width: number; height: number; y: number; fill: string }[];

afterEach(() => cleanup());

describe("Gantt — 목록 경계 손잡이 Line | Pill", () => {
  it("Pill 은 Preview 의 data-handle-variant 와 경계 상자의 resizer, Canvas 의 시간축 view 와 본문 셀 pill", async () => {
    const g = await openGantt();
    const gantt = () =>
      g.h.view.container.querySelector<HTMLElement>(".react-aria-Gantt");
    // (The Preview's first draw of the Gantt — its lazy parts.)
    await waitFor(
      () => expect(gantt()?.getAttribute("data-handle-variant")).toBe("line"),
      { timeout: 5000 },
    );
    expect(String(g.table().props.catalogTimelineView)).not.toContain(
      "handleVariant",
    );
    g.write("pill");
    // Preview: the Gantt's variant · RAC's one resizer in the Gantt root's boundary box (a portal).
    await waitFor(() =>
      expect(gantt()?.getAttribute("data-handle-variant")).toBe("pill"),
    );
    await waitFor(() =>
      expect(
        gantt()?.querySelector(
          ":scope > .gantt-list-resizer .react-aria-ColumnResizer",
        ),
      ).toBeTruthy(),
    );
    expect(
      g.h.view.container.querySelectorAll(".react-aria-ColumnResizer"),
    ).toHaveLength(1);
    // Canvas: the choice rides on the Table's time axis view (a change draws the cells again).
    expect(String(g.table().props.catalogTimelineView)).toContain(
      '"handleVariant":"pill"',
    );
    const cell = g.axisCell();
    const shapes = (ganttHandleX?: number, bodyY = 40) =>
      tableTimelineShapes(
        {
          node: cell,
          type: "Cell",
          rule: g.h.workspace.runtime.graph.library.rules.get(cell.ruleId!)!,
          rect: { width: 700, height: 40 },
          authoredVisual: {},
          theme: "light",
          paintProps: {
            table: g.table().props,
            bodyY,
            bodyHeight: 160,
            ...(ganttHandleX === undefined ? {} : { ganttHandleX }),
          },
        },
        "sans-serif",
        (ref) => ref,
      ) as Shape[];
    // (The body's middle 80 is 40 into this row (its top at 40): a 4 × 24 pill centred there.)
    const [pill] = pillOf(shapes(0));
    expect(pill).toMatchObject({ width: 4, height: 24, y: 40 - 12 });
    expect(pill!.fill).toBe(cssVarColor("var(--border-hover)", "light"));
    // (A row away from the middle draws none; without a place (a Line), none.)
    expect(pillOf(shapes(0, 120))).toEqual([]);
    expect(pillOf(shapes(undefined))).toEqual([]);
  });

  it("생성 시트: 경계 상자 · Line (hover · 누름에 선) · Pill (휴지 4 × 24 · hover 4 × 40 · 누름 6 × 48 accent)", () => {
    const css = readFileSync(
      resolve(
        __dirname,
        "../../../../../../packages/shared/src/components/styles/generated/Gantt.css",
      ),
      "utf8",
    );
    const block = (selector: string) => {
      const at = css.indexOf(`${selector} {`);
      return at < 0 ? "" : css.slice(at, css.indexOf("}", at));
    };
    const resizer =
      ".react-aria-Gantt > .gantt-list-resizer .react-aria-ColumnResizer";
    const pill = `.react-aria-Gantt[data-handle-variant="pill"] > .gantt-list-resizer .react-aria-ColumnResizer`;
    expect(block(".react-aria-Gantt > .gantt-list-resizer")).toContain(
      "position: absolute",
    );
    expect(block(`${resizer}::before`)).toContain("opacity: 0");
    expect(
      block(`${resizer}:is([data-hovered], :active, [data-resizing])::before`),
    ).toContain("opacity: 1");
    expect(block(`${pill}::before`)).toContain(
      `transform: translate(-50%, -50%) scale(${4 / 6}, ${24 / 48})`,
    );
    expect(block(`${pill}[data-hovered]::before`)).toContain(
      `scale(${4 / 6}, ${40 / 48})`,
    );
    expect(block(`${pill}:is(:active, [data-resizing])::before`)).toContain(
      "background: var(--accent)",
    );
  });
});
