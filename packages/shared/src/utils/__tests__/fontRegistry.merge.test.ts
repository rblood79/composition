import { describe, expect, it } from "vitest";

import type { FontRegistryV2 } from "../../types/font.types";
import { FONT_LIMITS } from "../../types/font.types";
import { mergeFontRegistry } from "../fontRegistry";

const face = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  family: id,
  source: { type: "remote-url", url: `${id}.woff2` },
  ...over,
});
const registry = (...faces: unknown[]) =>
  ({ version: 2, faces }) as FontRegistryV2;
const ids = (value: FontRegistryV2) => value.faces.map((f) => f.id);

describe("a project file's fonts joining this browser's", () => {
  it("keeps the installed faces and adds the new ones", () => {
    const merged = mergeFontRegistry(registry(face("a")), registry(face("b")));
    expect(ids(merged.registry)).toEqual(["a", "b"]);
    expect(merged.skipped).toBe(0);
  });

  it("keeps the installed face, and counts a new one under its family · weight · style", () => {
    const merged = mergeFontRegistry(
      registry(face("a", { family: "F", weight: "400" })),
      registry(
        face("a", { family: "Other" }),
        face("c", { family: "F", weight: "400" }),
        face("d", { family: "F", weight: "700" }),
      ),
    );
    expect(ids(merged.registry)).toEqual(["a", "d"]);
    expect(merged.registry.faces[0].family).toBe("F");
    expect(merged.skipped).toBe(1);
  });

  it("counts the faces over the limit instead of dropping them silently", () => {
    const full = Array.from({ length: FONT_LIMITS.MAX_FACES - 1 }, (_, i) =>
      face(`a${i}`),
    );
    const merged = mergeFontRegistry(
      registry(...full),
      registry(face("x"), face("y"), face("z")),
    );
    expect(merged.registry.faces).toHaveLength(FONT_LIMITS.MAX_FACES);
    expect(merged.skipped).toBe(2);
  });

  it.each([
    ["defaults spelled out", {}, { weight: "400", style: "normal" }],
    ["defaults left out", { weight: "normal", style: "normal" }, {}],
    ["a keyword weight", { weight: "bold" }, { weight: "700" }],
    ["a weight no CSS takes", {}, { weight: "heavy" }],
    ["a family in another case", {}, { family: "f" }],
    ["a range over it", {}, { weight: "100 900" }],
  ])("sees one CSS face in %s", (_name, installed, incoming) => {
    const merged = mergeFontRegistry(
      registry(face("a", { family: "F", ...installed })),
      registry(face("b", { family: "F", ...incoming })),
    );
    expect(ids(merged.registry)).toEqual(["a"]);
    expect(merged.skipped).toBe(1);
  });

  it("adds the italic and a weight outside the installed range", () => {
    const merged = mergeFontRegistry(
      registry(face("a", { family: "F", weight: "100 500" })),
      registry(
        face("b", { family: "F", style: "italic" }),
        face("c", { family: "F", weight: "700" }),
      ),
    );
    expect(ids(merged.registry)).toEqual(["a", "b", "c"]);
  });
});
