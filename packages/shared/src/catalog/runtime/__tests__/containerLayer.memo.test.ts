import { afterEach, describe, expect, it, vi } from "vitest";

const roles = [
  "page-background",
  "base",
  "layer-1",
  "layer-2",
  "elevated",
  "pasteboard",
];

afterEach(() => vi.resetModules());

async function fixture() {
  vi.resetModules();
  const { COMPONENT_RULES_TABLE } =
    await import("../../generated/componentRulesTable");
  const runtime = await import("../containerLayer");
  return {
    rules: COMPONENT_RULES_TABLE as unknown as Record<string, unknown>,
    runtime,
  };
}

describe("동기 rule 탐색의 공유 paint 하위 객체", () => {
  it("서로 다른 variant가 같은 불변 paint 객체를 읽을 때 재귀 열거는 한 번 한다", async () => {
    const { rules, runtime } = await fixture();
    let reads = 0;
    const shared = {
      get default() {
        reads++;
        return "{color.accent}";
      },
    };
    rules.__memoProbe = {
      defaultVariant: "default",
      variants: {
        default: { paint: { backgroundColor: shared } },
        alternate: { paint: { backgroundColor: shared } },
      },
    };
    try {
      expect(
        runtime.catalogContainerLayerOf({
          ruleId: "__memoProbe",
          props: {},
          fills: [],
        }),
      ).toBeUndefined();
      expect(reads).toBe(1);
    } finally {
      delete rules.__memoProbe;
    }
  });

  it("중간 예외 뒤 새 탐색은 이전 부분 결과를 재사용하지 않는다", async () => {
    const { rules, runtime } = await fixture();
    const shared = { default: "{color.accent}" };
    let fail = true;
    const failing = {
      get default() {
        if (fail) throw Error("rule scan failed");
        return "{color.accent}";
      },
    };
    rules.__memoProbe = {
      defaultVariant: "default",
      variants: {
        default: { paint: { backgroundColor: shared } },
        alternate: { paint: { backgroundColor: failing } },
      },
    };
    try {
      expect(() =>
        runtime.catalogContainerLayerOf({
          ruleId: "__memoProbe",
          props: {},
          fills: [],
        }),
      ).toThrow("rule scan failed");
      shared.default = "{color.base}";
      fail = false;
      expect(
        runtime.catalogContainerLayerOf({
          ruleId: "__memoProbe",
          props: {},
          fills: [],
        }),
      ).toBe("base");
    } finally {
      delete rules.__memoProbe;
    }
  });

  it("모든 실제 rule의 container reader 결과는 독립 재귀 oracle와 같다", async () => {
    const { rules, runtime } = await fixture();
    const contains = (value: unknown): boolean =>
      value === "{color.container}" ||
      (!!value &&
        typeof value === "object" &&
        Object.values(value).some(contains));
    expect([...runtime.catalogContainerReaders()].sort()).toEqual(
      Object.entries(rules)
        .filter(([, rule]) => contains(rule))
        .map(([name]) => name)
        .sort(),
    );
    expect(runtime.CATALOG_LAYER_ROLES).toEqual(roles);
  });
});
