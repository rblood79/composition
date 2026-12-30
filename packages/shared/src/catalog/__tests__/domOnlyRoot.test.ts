/** 브라우저가 배치하는 root (Preview · Publish) 는 엔진 트리를 만들지 않는다 — Publish 묶음에서 그 코드가 빠지는 근거다. */
import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../document/graph";
import { createPencilFixtureLibrary } from "../document/pencilFixtureLibrary";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
} from "../document/types";
import { CatalogCompositionRoot } from "../runtime/compositionRoot";
import { CatalogRuntime } from "../runtime/controller";
import { NullLayoutEngine } from "../runtime/nullLayoutEngine";
import { ROOT_LAYS_OUT } from "../runtime/rootLayoutSource";
import { CatalogStorage } from "../runtime/storage";
import * as publish from "../scope/domOnlyRootLayoutSource";

const BODY = "project:node:body" as const;
const none = () => {
  throw Error("No IndexedDB here");
};
function rootOn(engine: NullLayoutEngine) {
  const document: CatalogDocument = {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: "project:project:p",
    rootId: "project:project:p",
    entries: {
      "project:project:p": {
        kind: "project",
        id: "project:project:p",
        name: "P",
        pageIds: ["project:page:home"],
        definitionIds: [],
        overrideIds: [],
        themeIds: [],
        tokenIds: [],
        stateVariableIds: [],
        interactionIds: [],
        assetIds: [],
      },
      "project:page:home": {
        kind: "page",
        id: "project:page:home",
        name: "Home",
        route: "/",
        children: [BODY],
      },
      [BODY]: {
        kind: "node",
        id: BODY,
        definitionId: "lib:definition:frame",
        children: [],
        props: {},
        visual: {},
        sizing: {},
        descendantOverrides: [],
      },
    },
  };
  const runtime = new CatalogRuntime(
    new CatalogGraph(document, createPencilFixtureLibrary()),
    new CatalogStorage({
      cmp: none,
      databases: async () => [],
      deleteDatabase: none,
      open: none,
    }),
  );
  return new CatalogCompositionRoot(runtime, engine, {
    width: 1000,
    height: 800,
  });
}

describe("브라우저가 배치하는 root", () => {
  it("엔진에 트리를 보내지 않는다", () => {
    const engine = new NullLayoutEngine();
    const batch = vi.spyOn(engine, "buildTreeBatch");
    const root = rootOn(engine);
    expect(root.domInputs.size).toBeGreaterThan(0);
    expect(batch).not.toHaveBeenCalled();
  });
  it("그 엔진 위에 만든 엔진은 트리를 받는다", () => {
    class Recording extends NullLayoutEngine {}
    const engine = new Recording();
    const batch = vi.spyOn(engine, "buildTreeBatch");
    rootOn(engine);
    expect(batch).toHaveBeenCalled();
  });
  it("Publish 판은 같은 이름을 꺼 둔다", () => {
    expect(ROOT_LAYS_OUT).toBe(true);
    expect({ ...publish }).toEqual({ ROOT_LAYS_OUT: false });
  });
});
