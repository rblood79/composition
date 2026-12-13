import { describe, expect, it, vi } from "vitest";
import {
  PersistentLayoutTree,
  type PersistentBatchNode,
} from "../runtime/persistentLayoutTree";
import { NullLayoutEngine } from "../runtime/nullLayoutEngine";

const ENV = { definiteZeroHeight: true, devicePixelRatio: 1 };
const VIEW = { width: 800, height: 600 };
const batch = (): PersistentBatchNode[] => [
  {
    elementId: "child",
    style: { width: "100px", height: "20px" },
    children: [],
  },
  {
    elementId: "root",
    style: { display: "block", width: "800px" },
    children: [0],
  },
];
const children = () =>
  new Map([
    ["child", []],
    ["root", ["child"]],
  ]);
function settled() {
  const engine = new NullLayoutEngine();
  const tree = new PersistentLayoutTree(engine, ENV);
  tree.setViewport(VIEW.width, VIEW.height);
  tree.buildFull("root", batch(), children());
  tree.computeLayout(VIEW.width, VIEW.height);
  return { engine, tree };
}

describe("ADR-344 현재 layout 입력 인계", () => {
  it("동일 입력의 연속 인계는 이전 색인의 항목을 다시 복제하지 않는다", () => {
    const { engine, tree } = settled();
    const middle = new PersistentLayoutTree(engine, ENV);
    const last = new PersistentLayoutTree(engine, ENV);
    const input = batch();
    const childIds = children();
    const entries = vi.spyOn(Map.prototype, Symbol.iterator);
    const sets = vi.spyOn(Set.prototype, Symbol.iterator);
    let copies: number;
    try {
      const first = middle.tryAdoptCurrentInputs(
        tree,
        "root",
        input,
        childIds,
        VIEW,
      );
      const second = last.tryAdoptCurrentInputs(
        middle,
        "root",
        input,
        childIds,
        VIEW,
      );
      copies = entries.mock.calls.length + sets.mock.calls.length;
      expect(first && second).toBe(true);
    } finally {
      entries.mockRestore();
      sets.mockRestore();
    }
    expect(copies).toBe(0);
  });

  it.each([0, 1, 2])(
    "세 root 중 %i번째가 먼저 쓰거나 실패해도 다른 입력은 독립적이다",
    (index) => {
      const { engine, tree } = settled();
      const middle = new PersistentLayoutTree(engine, ENV);
      const last = new PersistentLayoutTree(engine, ENV);
      expect(
        middle.tryAdoptCurrentInputs(tree, "root", batch(), children(), VIEW),
      ).toBe(true);
      expect(
        last.tryAdoptCurrentInputs(middle, "root", batch(), children(), VIEW),
      ).toBe(true);
      const roots = [tree, middle, last];
      const writer = roots[index]!;
      const others = roots.filter((root) => root !== writer);
      expect(writer.getAppliedStyleObject("child").width).toBe("100px");
      expect(writer.updateNodeStyle("child", { width: "140px" })).toBe(true);
      const original = others[0]!.getAppliedStyleObject("child");
      writer.addNode("added", { width: "20px" });
      expect(writer.updateChildren("root", ["added"])).toBe(true);
      vi.spyOn(engine, "removeNode").mockImplementationOnce(() => {
        throw new Error("remove failed");
      });
      expect(() => writer.removeNode("child")).toThrow("remove failed");
      expect(writer.getAppliedStyle("child")).toBeUndefined();
      writer.reset();
      for (const other of others) {
        expect(other.getAppliedStyleObject("child")).toEqual(original);
        expect(other.getAppliedStyle("child")).toContain("100px");
        expect(other.getAppliedStyle("added")).toBeUndefined();
        expect(other.updateChildren("root", ["child"])).toBe(false);
      }
    },
  );

  it("현재 입력이 모두 같으면 새 tree에 엔진 작업 없이 핸들과 입력을 인계한다", () => {
    const { engine, tree } = settled();
    const compute = vi.spyOn(engine, "computeLayout");
    const build = vi.spyOn(engine, "buildTreeBatch");
    const next = new PersistentLayoutTree(engine, ENV);
    expect(
      next.tryAdoptCurrentInputs(tree, "root", batch(), children(), VIEW),
    ).toBe(true);
    expect(next.getAppliedStyle("child")).toBe(tree.getAppliedStyle("child"));
    expect(next.isInitialized).toBe(true);
    expect(compute).not.toHaveBeenCalled();
    expect(build).not.toHaveBeenCalled();
    next.updateNodeStyle("child", { width: "140px", height: "20px" });
    expect(tree.getAppliedStyle("child")).toContain("100px");
  });

  it("constructor의 이전 배치 대신 최근 증분 입력과 마지막 성공 계산을 읽는다", () => {
    const { engine, tree } = settled();
    tree.updateNodeStyle("child", { width: "140px", height: "20px" });
    const desired = batch();
    desired[0].style.width = "140px";
    expect(
      new PersistentLayoutTree(engine, ENV).tryAdoptCurrentInputs(
        tree,
        "root",
        desired,
        children(),
        VIEW,
      ),
    ).toBe(false);
    tree.computeLayout(VIEW.width, VIEW.height);
    expect(
      new PersistentLayoutTree(engine, ENV).tryAdoptCurrentInputs(
        tree,
        "root",
        batch(),
        children(),
        VIEW,
      ),
    ).toBe(false);
    expect(
      new PersistentLayoutTree(engine, ENV).tryAdoptCurrentInputs(
        tree,
        "root",
        desired,
        children(),
        VIEW,
      ),
    ).toBe(true);
  });

  it("comma가 포함된 ID의 같은 join hash를 실제 자식 배열과 혼동하지 않는다", () => {
    const engine = new NullLayoutEngine();
    const tree = new PersistentLayoutTree(engine, ENV);
    tree.setViewport(VIEW.width, VIEW.height);
    const input: PersistentBatchNode[] = ["a,b", "c", "a", "b,c"].map((id) => ({
      elementId: id,
      style: {},
      children: [],
    }));
    input.push({ elementId: "root", style: {}, children: [0, 1] });
    const ids = new Map(
      input.map((node) => [
        node.elementId,
        node.elementId === "root" ? ["a,b", "c"] : [],
      ]),
    );
    tree.buildFull("root", input, ids);
    tree.computeLayout(VIEW.width, VIEW.height);
    const wanted = input.map((node) => ({
      ...node,
      children: node.elementId === "root" ? [2, 3] : [],
    }));
    const wantedIds = new Map(ids);
    wantedIds.set("root", ["a", "b,c"]);
    expect(ids.get("root")!.join(",")).toBe(wantedIds.get("root")!.join(","));
    expect(
      new PersistentLayoutTree(engine, ENV).tryAdoptCurrentInputs(
        tree,
        "root",
        wanted,
        wantedIds,
        VIEW,
      ),
    ).toBe(false);
    expect(
      new PersistentLayoutTree(engine, ENV).tryAdoptCurrentInputs(
        tree,
        "root",
        input,
        ids,
        VIEW,
      ),
    ).toBe(true);
  });

  it("후보 중 이전 geometry 조회는 기록하고 release 뒤에는 다시 읽을 수 있다", () => {
    const { tree } = settled();
    const read = tree.guardGeometryReads();
    expect(() => tree.getLayoutsForIds(["child"])).toThrow(
      "LAYOUT_READ_DURING_CANDIDATE",
    );
    expect(read.wasRead()).toBe(true);
    read.release();
    read.release();
    expect(() => tree.getLayoutsForIds(["child"])).not.toThrow();
  });

  it("생성자 환경 인수가 나중에 바뀌어도 실제 설정한 환경 snapshot을 보존한다", () => {
    const engine = new NullLayoutEngine();
    const environment = { ...ENV };
    const tree = new PersistentLayoutTree(engine, environment);
    tree.setViewport(VIEW.width, VIEW.height);
    tree.buildFull("root", batch(), children());
    tree.computeLayout(VIEW.width, VIEW.height);
    environment.devicePixelRatio = 2;
    expect(
      new PersistentLayoutTree(engine, environment).tryAdoptCurrentInputs(
        tree,
        "root",
        batch(),
        children(),
        VIEW,
      ),
    ).toBe(false);
  });

  it.each([
    "style",
    "children",
    "ids",
    "duplicate",
    "root",
    "viewport",
    "dpr",
    "zero",
    "engine",
    "dirty",
    "failed-compute",
    "lost-owner",
    "binary",
  ])("%s가 다르면 인계를 거절한다", (kind) => {
    const { engine, tree } = settled();
    const input = batch();
    const childIds = children();
    let root = "root",
      view = VIEW,
      env = ENV,
      targetEngine = engine;
    if (kind === "style") input[0].style.color = "#ffffff";
    if (kind === "children") childIds.set("root", []);
    if (kind === "ids") input[0].elementId = "other";
    if (kind === "duplicate") input[0].elementId = "root";
    if (kind === "root") root = "child";
    if (kind === "viewport") view = { ...VIEW, width: 900 };
    if (kind === "dpr") env = { ...ENV, devicePixelRatio: 2 };
    if (kind === "zero") env = { ...ENV, definiteZeroHeight: false };
    if (kind === "engine") targetEngine = new NullLayoutEngine();
    if (kind === "dirty") tree.markDirty("child");
    if (kind === "binary")
      vi.spyOn(engine, "hasBinaryProtocol").mockReturnValue(true);
    if (kind === "failed-compute") {
      vi.spyOn(engine, "computeLayout").mockImplementationOnce(() => {
        throw Error("FAILED");
      });
      expect(() => tree.computeLayout(VIEW.width, VIEW.height)).toThrow(
        "FAILED",
      );
    }
    if (kind === "lost-owner") {
      const other = new PersistentLayoutTree(engine, ENV);
      other.setViewport(VIEW.width, VIEW.height);
    }
    expect(
      new PersistentLayoutTree(targetEngine, env).tryAdoptCurrentInputs(
        tree,
        root,
        input,
        childIds,
        view,
      ),
    ).toBe(false);
  });
});
