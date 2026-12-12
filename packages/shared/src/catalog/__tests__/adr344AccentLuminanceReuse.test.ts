import { describe, expect, it, vi } from "vitest";
import {
  solveAccentFill,
  type AccentFillInput,
} from "../runtime/adaptiveAccent";

const LIGHT = ["#ffffff", "#ffffff", "#f8f8f8", "#eeeeee", "#ffffff"];
const DARK = ["#111111", "#161616", "#202020", "#282828", "#333333"];

describe("ADR-344 Accent 탐색의 휘도 재사용", () => {
  it("실제 상대휘도 계산을 관측하고 한 solve 안의 같은 HEX는 한 번만 계산한다", () => {
    const original = globalThis.parseInt;
    const calls = new Map<string, number>();
    const parse = vi
      .spyOn(globalThis, "parseInt")
      .mockImplementation((value, radix) => {
        // contrastRatio's same-module lexical call cannot be spied on. Observe the parser in
        // relativeLuminance itself, including the original implementation before this repair.
        if (new Error().stack?.includes("relativeLuminance"))
          calls.set(value, (calls.get(value) ?? 0) + 1);
        return original(value, radix);
      });
    try {
      for (let solve = 0; solve < 2; solve++) {
        calls.clear();
        expect(
          solveAccentFill({
            origin: "#f6be00",
            mode: "light",
            backgrounds: LIGHT,
          }).ok,
        ).toBe(true);
        expect(calls.size).toBeGreaterThan(100);
        expect(calls.get("ffffff")).toBe(1);
        expect(Math.max(...calls.values())).toBe(1);
      }
    } finally {
      parse.mockRestore();
    }
  });

  it.each<readonly [string, AccentFillInput]>([
    ["light yellow", { origin: "#f6be00", mode: "light", backgrounds: LIGHT }],
    ["dark pink", { origin: "#da1884", mode: "dark", backgrounds: DARK }],
    ["upper hex", { origin: "#AbCdEf", mode: "light", backgrounds: LIGHT }],
    [
      "explicit foreground",
      {
        origin: "#3366aa",
        mode: "light",
        backgrounds: LIGHT,
        foreground: "#111111",
      },
    ],
    [
      "locked faces",
      {
        origin: "#3366aa",
        mode: "light",
        backgrounds: LIGHT,
        lockedFill: "#3366aa",
        lockedHover: "#3377bb",
      },
    ],
    ["invalid origin", { origin: "red", mode: "light", backgrounds: LIGHT }],
    ["short origin", { origin: "#fff", mode: "light", backgrounds: LIGHT }],
    [
      "alpha origin",
      { origin: "#123456ff", mode: "light", backgrounds: LIGHT },
    ],
    [
      "invalid background",
      { origin: "#3366aa", mode: "light", backgrounds: ["transparent"] },
    ],
    [
      "short background",
      { origin: "#3366aa", mode: "light", backgrounds: ["#fff"] },
    ],
    [
      "alpha foreground",
      {
        origin: "#3366aa",
        mode: "light",
        backgrounds: LIGHT,
        foreground: "#00000080",
      },
    ],
  ])("%s의 원본 결과와 탐색 실패를 그대로 보존한다", (_name, input) => {
    expect(solveAccentFill(input)).toMatchSnapshot();
  });
});
