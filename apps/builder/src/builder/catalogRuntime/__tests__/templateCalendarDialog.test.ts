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

async function opened(place: "page" | "component" | "layout") {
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
  ws.dispose();
  return {
    target: props.catalogDialogTarget,
    unavailable: props.catalogDialogUnavailable,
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
      });
    });
});
