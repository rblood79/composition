// @vitest-environment jsdom
/**
 * (2026-12-06, 사용자 「Group 에 두기」 · 「Line | Pill 하나로」) Resizable 손잡이 모양을 Group 에서 고른다: Group
 * 의 `handleVariant` (`line` 기본 · `pill`) 이 그 Group 의 모든 Handle 의 모양이다 (grip 은 Group 칸 없음 — pill
 * 이 그 막대). Handle 자신의 `variant` · `withHandle` 은 패널에 없고 문서에 남은 값은 그리지 않는다 (볼 수도
 * 지울 수도 없어 Group 의 선택을 가렸다 — 사용자 「기본에서 둘 다 Pill」). 규칙 Do 가 Handle 에 쓴 실행 값만
 * 그 Handle 에서 이긴다 (`line` 도). 실제 composition root 에서 Canvas
 * (record 의 파생 값 → `catalogResizableHandleShapes`) 와 DOM (`data-variant` · grip `span`) 이 같은 값 —
 * 편집 · 되돌리기 뒤에도.
 */
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { resolveCapabilities } from "../../../../../../packages/shared/src/interactions/capabilityRegistry";
import { catalogResizableHandleStateProps } from "../../../../../../packages/shared/src/catalog/runtime/resizablePanels";
import { catalogRuntimeStateOf } from "../../../../../../packages/shared/src/catalog/runtime/runtimeStateProps";
import { resizablePanelGroupBinding } from "../../../../../../packages/shared/src/catalog/bindings/Resizable.binding";
import { resizableHandleBinding } from "../../../../../../packages/shared/src/catalog/bindings/Resizable.binding";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  LibraryDefinitionId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { renderCatalogDom } from "../domBinding";
import { newCatalogProjectDocument } from "../project";
import { catalogResizableHandleShapes } from "../ruleShapes";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const PLACED = "project:node:placed" as NodeId;

async function place() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId:
          "project:project:resizable-group-handle" as EntryId<"project">,
        name: "Resizable group handle",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `resizable-group-handle-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: PLACED,
          definitionId:
            "lib:definition:origin-component-resizablepanelgroup" as LibraryDefinitionId,
          children: [],
          props: {},
          visual: { width: { kind: "set", value: 600 } } as never,
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [PLACED],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const group = () =>
    [...root.canvasInputs.values()].find((r) => r.sourceId === PLACED)!;
  const handle = () => root.canvasInputs.get(group().children[1]!)!;
  const write = (target: "group" | "handle", props: Record<string, unknown>) =>
    workspace.execute(
      setFields({
        targets: [
          workspace.itemOfRecord(target === "group" ? group().id : handle().id)!
            .target,
        ],
        props: Object.fromEntries(
          Object.entries(props).map(([k, v]) => [k, { kind: "set", value: v }]),
        ) as never,
      }),
    );
  return { workspace, root, group, handle, write };
}

let unmount: (() => Promise<void>) | undefined;
afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  document.body.innerHTML = "";
});

type Placed = Awaited<ReturnType<typeof place>>;

/** The Canvas's chrome shapes for the Handle (its record) and the DOM Handle's variant · grip. */
async function drawn(t: Placed) {
  const record = t.handle();
  const canvas = catalogResizableHandleShapes({
    type: "ResizableHandle",
    node: record as never,
    rect: { width: 1, height: 200 } as never,
    theme: "light",
  }) as { width?: number; height?: number }[];
  await unmount?.();
  const host = document.createElement("div");
  document.body.append(host);
  const react = createRoot(host);
  await act(async () => react.render(renderCatalogDom(t.root, t.group().id)));
  unmount = async () => act(async () => react.unmount());
  const el = host.querySelector(
    `[data-catalog-id="${CSS.escape(record.id)}"]`,
  ) as HTMLElement;
  return {
    canvas: canvas.map((s) => `${s.width}x${s.height}`),
    variant: el.getAttribute("data-variant"),
    grip: !!el.querySelector(".resizable-grip"),
  };
}

describe("Resizable — 손잡이 모양은 Group 에서", () => {
  it("binding: Group 에 handleVariant 만, Handle 의 둘은 패널에 없다", () => {
    const group = resizablePanelGroupBinding.props.accepts;
    expect(group.handleVariant).toMatchObject({
      kind: "enum",
      options: [
        { value: "line", label: "Line handle" },
        { value: "pill", label: "Pill" },
      ],
    });
    expect(group.withHandle).toBeUndefined();
    const handle = resizableHandleBinding.props.accepts;
    expect(handle.variant).toMatchObject({ editorHidden: true });
    expect(handle.withHandle).toMatchObject({ editorHidden: true });
  });

  it("Do: Handle 의 기존 Do (패널에서 숨겨도) 와 Group 의 새 Do 가 등록표에 있다", () => {
    // (Rules written before 2026-12-06 name the Handle's derived Do — they must still run.)
    expect(Object.keys(resolveCapabilities("ResizableHandle"))).toEqual(
      expect.arrayContaining([
        "setVariant",
        "withHandleOn",
        "withHandleOff",
        "toggleWithHandle",
      ]),
    );
    expect(Object.keys(resolveCapabilities("ResizablePanelGroup"))).toEqual(
      expect.arrayContaining(["setHandleVariant"]),
    );
    expect(
      resolveCapabilities("ResizablePanelGroup").withHandleOn,
    ).toBeUndefined();
  });

  it("기본: 선만 (pill · grip 없음)", async () => {
    const t = await place();
    expect(await drawn(t)).toEqual({
      canvas: [],
      variant: "line",
      grip: false,
    });
  });

  it("Group 의 값이 Handle 에 닿고, 되돌리면 돌아온다", async () => {
    const t = await place();
    t.write("group", { handleVariant: "pill" });
    // (pill 4 × 24 — the Canvas's shape, the DOM's pill variant; no grip.)
    const pill = { canvas: ["4x24"], variant: "pill", grip: false };
    expect(await drawn(t)).toEqual(pill);
    // (A Handle's own written grip — an older document's — does not show: the Group decides.)
    t.write("handle", { withHandle: true });
    expect(await drawn(t)).toEqual(pill);
    t.workspace.undo();
    expect(await drawn(t)).toEqual(pill);
    t.workspace.undo();
    expect(await drawn(t)).toEqual({
      canvas: [],
      variant: "line",
      grip: false,
    });
  });

  it("Handle 에 쓴 pill · grip 은 그리지 않는다 — 모양은 Group 이 정한다 (기본 Line)", async () => {
    const t = await place();
    t.write("handle", { variant: "pill", withHandle: true });
    expect(await drawn(t)).toEqual({
      canvas: [],
      variant: "line",
      grip: false,
    });
  });

  it("Preview 의 Do (실행 값): Handle 자신 · Group 의 값이 바뀌면 손잡이가 다시 그려진다", async () => {
    const t = await place();
    const overrides = new Map<string, Record<string, unknown>>();
    const revisions = new Map<string, number>();
    const listeners = new Map<string, Set<() => void>>();
    const runtime = {
      revisionOf: (id: string) => revisions.get(id) ?? 0,
      handlersOf: () => ({}),
      overrideOf: (id: string) => overrides.get(id),
      subscribe: (id: string, notify: () => void) => {
        const set = listeners.get(id) ?? new Set();
        set.add(notify);
        listeners.set(id, set);
        return () => set.delete(notify);
      },
    };
    const set = async (id: string, patch: Record<string, unknown>) =>
      act(async () => {
        overrides.set(id, { ...overrides.get(id), ...patch });
        revisions.set(id, (revisions.get(id) ?? 0) + 1);
        listeners.get(id)?.forEach((notify) => notify());
      });
    const host = document.createElement("div");
    document.body.append(host);
    const react = createRoot(host);
    await act(async () =>
      react.render(
        renderCatalogDom(t.root, t.group().id, { runtime } as never),
      ),
    );
    unmount = async () => act(async () => react.unmount());
    const handle = () =>
      host.querySelector(
        `[data-catalog-id="${CSS.escape(t.handle().id)}"]`,
      ) as HTMLElement;
    const look = () => ({
      variant: handle().getAttribute("data-variant"),
      grip: !!handle().querySelector(".resizable-grip"),
    });
    expect(look()).toEqual({ variant: "line", grip: false });
    // (A rule's Do on the Group — its Handles follow.)
    await set(t.group().id, { handleVariant: "pill" });
    expect(look()).toEqual({ variant: "pill", grip: false });
    // (A rule's Do on the Handle itself — its grip on, its variant `line` over the Group's pill.)
    await set(t.handle().id, { withHandle: true });
    expect(look()).toEqual({ variant: "pill", grip: true });
    await set(t.handle().id, { variant: "line" });
    expect(look()).toEqual({ variant: "line", grip: true });
  });

  it("Preview 의 Do: Handle 자신의 pill 은 Group 이 line 이어도", async () => {
    const t = await place();
    const overrides = new Map<string, Record<string, unknown>>([
      [t.handle().id, { variant: "pill", withHandle: true }],
    ]);
    const runtime = {
      revisionOf: () => 0,
      handlersOf: () => ({}),
      overrideOf: (id: string) => overrides.get(id),
      subscribe: () => () => {},
    };
    const host = document.createElement("div");
    document.body.append(host);
    const react = createRoot(host);
    await act(async () =>
      react.render(
        renderCatalogDom(t.root, t.group().id, { runtime } as never),
      ),
    );
    unmount = async () => act(async () => react.unmount());
    const el = host.querySelector(
      `[data-catalog-id="${CSS.escape(t.handle().id)}"]`,
    ) as HTMLElement;
    expect(el.getAttribute("data-variant")).toBe("pill");
    expect(!!el.querySelector(".resizable-grip")).toBe(true);
  });

  it("Do 의 현재 값 · 명시 값: Group 이 pill 일 때 Handle 의 「Set variant: Line」 · 「Toggle with handle」 이 손잡이를 바꾼다", async () => {
    const t = await place();
    const overrides = new Map<string, Record<string, unknown>>([
      [t.group().id, { handleVariant: "pill" }],
    ]);
    const get = (id: string) => t.root.domInputs.get(id);
    // (The dispatcher's current values — what is drawn: the Group's pill, no grip.)
    expect(
      catalogResizableHandleStateProps(get(t.handle().id)!, get, (id) =>
        overrides.get(id),
      ),
    ).toEqual({ variant: "pill", withHandle: false });
    // (Toggle → on; Set variant → line: the Handle's runtime values.)
    overrides.set(t.handle().id, { withHandle: true, variant: "line" });
    expect(
      catalogResizableHandleStateProps(get(t.handle().id)!, get, (id) =>
        overrides.get(id),
      ),
    ).toEqual({ variant: "line", withHandle: true });
    const runtime = {
      revisionOf: () => 0,
      handlersOf: () => ({}),
      overrideOf: (id: string) => overrides.get(id),
      subscribe: () => () => {},
    };
    const host = document.createElement("div");
    document.body.append(host);
    const react = createRoot(host);
    await act(async () =>
      react.render(
        renderCatalogDom(t.root, t.group().id, { runtime } as never),
      ),
    );
    unmount = async () => act(async () => react.unmount());
    const el = host.querySelector(
      `[data-catalog-id="${CSS.escape(t.handle().id)}"]`,
    ) as HTMLElement;
    // (A rule's written `line` is a choice — it beats the Group's pill, unlike the default.)
    expect(el.getAttribute("data-variant")).toBe("line");
    expect(!!el.querySelector(".resizable-grip")).toBe(true);
  });

  it("Group 에 쓴 Line · Pill 이 Handle 에 남은 옛 pill · grip 을 이긴다 (Handle 칸은 패널에 없다 — 사용자 「기본에서 둘 다 Pill」)", async () => {
    const t = await place();
    // (A Handle written before 2026-12-06 — its own Variant: Pill and With handle.)
    t.write("handle", { variant: "pill", withHandle: true });
    t.write("group", { handleVariant: "line" });
    expect(await drawn(t)).toEqual({
      canvas: [],
      variant: "line",
      grip: false,
    });
    t.write("group", { handleVariant: "pill" });
    expect(await drawn(t)).toEqual({
      canvas: ["4x24"],
      variant: "pill",
      grip: false,
    });
  });

  it("Do 토글의 현재 값 = 그려진 값 — Handle 에 남은 grip 은 꺼진 것 (첫 토글이 켠다), Group 값이 없어도 Line", async () => {
    const t = await place();
    t.write("handle", { variant: "pill", withHandle: true });
    const handle = t.root.domInputs.get(t.handle().id)!;
    const runtime = new Map<string, Record<string, unknown>>();
    const state = (prop: string) =>
      catalogRuntimeStateOf(
        t.root,
        handle,
        runtime.get(handle.id),
        prop,
        (id) => runtime.get(id),
      );
    expect([state("withHandle"), state("variant")]).toEqual([false, "line"]);
    // (The Group's runtime pill — the drawn variant.)
    runtime.set(t.group().id, { handleVariant: "pill" });
    expect(state("variant")).toBe("pill");
    // (No `handleVariant` at all on the Group — a Line, the Handle's own written pill not drawn.)
    expect(
      catalogResizableHandleStateProps(
        { id: handle.id, parentId: "g" },
        () => ({ props: {} }),
        () => undefined,
      ),
    ).toEqual({ variant: "line", withHandle: false });
  });
});
