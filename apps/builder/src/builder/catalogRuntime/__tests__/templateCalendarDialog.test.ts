/**
 * 로컬 컴포넌트 · 레이아웃 안의 달력도 「Open」 으로 저장한 편집 대화상자가 첫 상태를 받는다
 * (ADR-332 — 대화상자 표본 투영은 template 자리에서도 같다).
 */
import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  applyLayout,
  createComponent,
  createLayout,
  insertNodes,
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const CALENDAR = "project:node:calendar" as NodeId;

async function opened(
  place: "page" | "component" | "layout",
  readOnly = false,
) {
  const ws = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:calendar-open",
        name: "Calendar open",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `calendar-open-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  ws.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      rootIds: [CALENDAR],
      newId: ws.newId,
      entries: [
        {
          kind: "node",
          id: CALENDAR,
          definitionId: "lib:definition:origin-component-eventcalendar",
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
    }),
  );
  // (A read-only calendar samples its first event — all day — not a new one.)
  if (readOnly)
    ws.execute(
      setFields({
        targets: [{ kind: "node", id: CALENDAR }],
        props: { isReadOnly: { kind: "set", value: true } },
      }),
    );
  if (place === "component")
    ws.execute(
      createComponent({ id: CALENDAR, name: "Schedule", newId: ws.newId }),
    );
  if (place === "layout") {
    const box = (id: NodeId, children: NodeId[], slot?: string) => ({
      kind: "node" as const,
      id,
      definitionId: "lib:definition:type-frame" as const,
      children,
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...(slot ? { slot: { name: slot, required: false } } : {}),
    });
    const rootId = "project:node:layout-root" as NodeId;
    const mainId = "project:node:layout-main" as NodeId;
    const calendar = ws.runtime.graph.getEntry(CALENDAR) as NodeEntry;
    const copy = "project:node:layout-calendar" as NodeId;
    ws.execute(
      createLayout({
        name: "Shell",
        rootId,
        newId: ws.newId,
        entries: [
          box(rootId, [copy, mainId]),
          { ...calendar, id: copy, descendantOverrides: [] },
          box(mainId, [], "main"),
        ],
      }),
    );
    ws.execute(removeTargets({ targets: [{ kind: "node", id: CALENDAR }] }));
    const project = ws.runtime.graph.getEntry(
      "project:project:calendar-open" as never,
    ) as unknown as { definitionIds: string[] };
    ws.execute(
      applyLayout({
        pageId: "project:page:home" as never,
        definitionId: project.definitionIds.at(-1) as never,
        newId: ws.newId,
      }),
    );
  }
  const root = ws.root;
  const records = () => [...root.domInputs.values()];
  const editor = records().find(
    (n) =>
      root.typeOf(n) === "Modal" &&
      records().some(
        (p) => p.id === n.parentId && root.typeOf(p) === "EventCalendar",
      ),
  )!;
  ws.execute(
    setFields({
      targets: [ws.positionOfRecord(editor.id)!.target],
      props: { isOpen: { kind: "set", value: true } },
    }),
  );
  // (표본 모듈은 lazy — 받은 뒤 owner 를 다시 해석한다.)
  await vi.waitFor(
    () =>
      expect(
        root.domInputs.get(editor.id)!.props.catalogDialogUnavailable,
      ).toBeUndefined(),
    { timeout: 10_000 },
  );
  const props = root.domInputs.get(editor.id)!.props;
  const below = (id: string): string[] =>
    root.canvasInputs
      .get(id)!
      .children.flatMap((child) => [child, ...below(child)]);
  const allDay = below(editor.id)
    .map((id) => root.canvasInputs.get(id)!)
    .find((n) => root.typeOf(n) === "Switch")!;
  ws.dispose();
  return {
    target: props.catalogDialogTarget,
    unavailable: props.catalogDialogUnavailable,
    // (새 일정은 시각이 있다 — Switch 원본의 선택 표시 상태가 남으면 Canvas 만 켜진 모양이 된다.)
    allDay: {
      isSelected: allDay.props.isSelected,
      displayState: allDay.displayState,
    },
  };
}

describe("달력 편집 대화상자를 Open 으로 저장", () => {
  for (const [place, name] of [
    ["page", "페이지"],
    ["component", "로컬 컴포넌트 안"],
    ["layout", "페이지 레이아웃 안"],
  ] as const)
    it(name, async () => {
      expect(await opened(place)).toEqual({
        target: "create",
        unavailable: undefined,
        allDay: { isSelected: false, displayState: undefined },
      });
    });

  it("읽기 전용 달력의 종일 일정은 「종일」 이 값으로 켜져 있다", async () => {
    const { target, allDay } = await opened("page", true);
    expect(target).not.toBe("create");
    expect(allDay).toEqual({ isSelected: true, displayState: undefined });
  });
});
