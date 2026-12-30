import { describe, expect, it } from "vitest";
import type { CatalogConsumerNode } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import { createCatalogFontUseReader } from "../catalogFontUse";

/** A record whose typography reads are counted (`visual` is read once per typography read). */
function record(
  id: string,
  visual: Record<string, unknown>,
  extra: Partial<CatalogConsumerNode> = {},
): { node: CatalogConsumerNode; reads: () => number } {
  let reads = 0;
  const node = {
    id,
    parentId: "catalog:root",
    props: {},
    ...extra,
    get visual() {
      reads++;
      return visual;
    },
  } as unknown as CatalogConsumerNode;
  return { node, reads: () => reads };
}

const DEFAULT = "Pretendard, ui-sans-serif, system-ui, sans-serif";

describe("catalog font use (CANVAS_PERF_SCALING_2026-11 B4)", () => {
  it("collects the families shown records draw — a hidden record is not read", () => {
    const read = createCatalogFontUseReader();
    const a = record("a", { fontFamily: "Inter", fontWeight: 700 });
    const b = record("b", { fontFamily: "Inter" });
    const inherited = record("i", {}, {
      inheritedText: { fontFamily: "monospace" },
    } as Partial<CatalogConsumerNode>);
    const hidden = record("h", { fontFamily: "Other" }, { hidden: true });
    expect([...read([a.node, b.node, inherited.node, hidden.node])]).toEqual([
      "Inter",
      "monospace",
    ]);
    expect(hidden.reads()).toBe(0);
  });

  it("asks for the font of an OTP input's digits — the rule shape's, which no record carries", () => {
    const otp = (code: string) =>
      record("otp", {}, {
        derivedProps: { _otpCode: code },
      } as Partial<CatalogConsumerNode>).node;
    expect([...createCatalogFontUseReader()([otp("407")])]).toEqual([
      DEFAULT,
      "monospace",
    ]);
    // empty cells draw no digit: no face to fetch
    expect([...createCatalogFontUseReader()([otp("")])]).toEqual([DEFAULT]);
  });

  it("reads a record again only when it is a new object", () => {
    const read = createCatalogFontUseReader();
    const a = record("a", { fontFamily: "Inter" });
    const b = record("b", { fontFamily: "Inter" });
    read([a.node, b.node]);
    const first = [a.reads(), b.reads()];
    // The same records: nothing is read.
    expect([...read([a.node, b.node])]).toEqual(["Inter"]);
    expect([a.reads(), b.reads()]).toEqual(first);
    // An edit replaces one record: only the new one is read.
    const edited = record("b", { fontFamily: "monospace" });
    expect([...read([a.node, edited.node])]).toEqual(["Inter", "monospace"]);
    expect(a.reads()).toBe(first[0]);
    expect(edited.reads()).toBeGreaterThan(0);
  });
});
