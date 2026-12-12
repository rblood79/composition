import { describe, expect, it, vi } from "vitest";
import type { CatalogConsumerNode } from "../runtime/compositionRoot";
import { catalogSkeletonState } from "../runtime/skeletonContext";

function node(
  id: string,
  type: string,
  parentId: string,
  children: readonly string[] = [],
): CatalogConsumerNode {
  return {
    id,
    sourceId: id,
    definitionId: `lib:definition:type-${type}`,
    bindingId: undefined,
    ruleId: type,
    parentId,
    children,
    instancePath: [],
    props: type === "Skeleton" ? { isLoading: true } : {},
    visual: {},
    layout: {},
    sizing: {},
    slot: undefined,
    name: undefined,
    regions: undefined,
    placeholder: undefined,
  };
}
const typeOf = (record: CatalogConsumerNode) => record.ruleId!;

describe("ADR-344 Skeleton의 Table 문구 예외 순회", () => {
  it.each(["body", "Group", "frame"])(
    "%s의 Text는 Table이 아니면 형제를 읽지 않는다",
    (type) => {
      const ids = Array.from({ length: 600 }, (_, i) => `text-${i}`);
      const records = new Map<string, CatalogConsumerNode>([
        ["skeleton", node("skeleton", "Skeleton", "outside", ["owner"])],
        ["owner", node("owner", type, "skeleton", ids)],
        ...ids.map((id) => [id, node(id, "Text", "owner")] as const),
      ]);
      const get = vi.fn((id: string) => records.get(id));
      for (const id of ids)
        expect(catalogSkeletonState(records.get(id)!, get, typeOf)).toEqual({
          isSkeleton: true,
          hidden: false,
        });
      expect(get.mock.calls.filter(([id]) => ids.includes(id))).toHaveLength(0);
    },
  );

  it("Cell의 첫 Text만 Table 자체 문구이고 추가 Text와 Icon은 참여한다", () => {
    const records = new Map<string, CatalogConsumerNode>([
      ["skeleton", node("skeleton", "Skeleton", "outside", ["cell"])],
      ["cell", node("cell", "Cell", "skeleton", ["icon", "words", "extra"])],
      ["icon", node("icon", "Icon", "cell")],
      ["words", node("words", "Text", "cell")],
      ["extra", node("extra", "Text", "cell")],
    ]);
    const get = (id: string) => records.get(id);
    for (const [id, isSkeleton] of [
      ["words", false],
      ["extra", true],
      ["icon", true],
    ] as const)
      expect(catalogSkeletonState(records.get(id)!, get, typeOf)).toEqual({
        isSkeleton,
        hidden: false,
      });
  });

  it("Table 문구가 앞에 있으면 그 뒤 형제는 읽지 않는다", () => {
    const ids = Array.from({ length: 600 }, (_, i) => `text-${i}`);
    const records = new Map<string, CatalogConsumerNode>([
      ["skeleton", node("skeleton", "Skeleton", "outside", ["cell"])],
      ["cell", node("cell", "Cell", "skeleton", ids)],
      ...ids.map((id) => [id, node(id, "Text", "cell")] as const),
    ]);
    const get = vi.fn((id: string) => records.get(id));
    expect(
      catalogSkeletonState(records.get(ids[0])!, get, typeOf).isSkeleton,
    ).toBe(false);
    expect(
      get.mock.calls.filter(([id]) => ids.slice(1).includes(id)),
    ).toHaveLength(0);
  });

  it("Column의 첫 frame 안 첫 Text만 자체 문구이며 caption은 참여한다", () => {
    const records = new Map<string, CatalogConsumerNode>([
      ["skeleton", node("skeleton", "Skeleton", "outside", ["column"])],
      ["column", node("column", "Column", "skeleton", ["first", "caption"])],
      ["first", node("first", "frame", "column", ["icon", "words", "extra"])],
      ["caption", node("caption", "frame", "column", ["caption-text"])],
      ["icon", node("icon", "Icon", "first")],
      ["words", node("words", "Text", "first")],
      ["extra", node("extra", "Text", "first")],
      ["caption-text", node("caption-text", "Text", "caption")],
    ]);
    const get = (id: string) => records.get(id);
    for (const [id, isSkeleton] of [
      ["words", false],
      ["extra", true],
      ["icon", true],
      ["caption-text", true],
    ] as const)
      expect(catalogSkeletonState(records.get(id)!, get, typeOf)).toEqual({
        isSkeleton,
        hidden: false,
      });
  });
});
