/** ADR-352 Phase 3 — Publish 빌드는 속성 패널만 읽는 계약 (`section` · `visibleWhen`) 을 받지 않는다. */
import { parseAst } from "vite";
import { describe, expect, it } from "vitest";
import { withoutPanelContracts } from "../../../vite.publishDefinitions";

const strip = (code: string) => withoutPanelContracts(code, parseAst(code));
const valueOf = (code: string) =>
  new Function(`${code.replace("export const a =", "return ")}`)() as unknown;

describe("withoutPanelContracts", () => {
  it("계약의 두 칸만 빼고 나머지 값은 같다 — 첫 · 가운데 · 끝 자리", () => {
    const out = strip(`export const a = { accepts: {
      x: { section: "a", kind: "enum", options: [{ value: "v", label: "V" }] },
      y: { kind: "boolean", visibleWhen: { all: [{ key: "k", truthy: true }] }, default: true },
      z: { kind: "string", section: "b" } } };`);
    expect(valueOf(out)).toEqual({
      accepts: {
        x: { kind: "enum", options: [{ value: "v", label: "V" }] },
        y: { kind: "boolean", default: true },
        z: { kind: "string" },
      },
    });
  });
  it("계약이 아닌 객체 (`kind` 없음) 의 같은 이름은 남는다", () => {
    const code = `export const a = { section: "Row", visibleWhen: 1 };`;
    expect(strip(code)).toBe(code);
  });
});
