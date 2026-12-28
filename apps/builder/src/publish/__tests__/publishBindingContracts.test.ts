/** ADR-352 Phase 3 — Publish 빌드는 속성 패널만 읽는 계약 (`label` · `section` · `visibleWhen` · `defaultWhen` · `editorHidden` · `min` · `max` · `step` · `unit`) 을 받지 않는다. */
import { parseAst } from "vite";
import { describe, expect, it } from "vitest";
import { withoutPanelContracts } from "../../../vite.publishDefinitions";

const strip = (code: string) => withoutPanelContracts(code, parseAst(code));
const valueOf = (code: string) =>
  new Function(`${code.replace("export const a =", "return ")}`)() as unknown;

describe("withoutPanelContracts", () => {
  it("패널 칸만 빼고 나머지 값은 같다 — 첫 · 가운데 · 끝 자리", () => {
    const out = strip(`export const a = { accepts: {
      x: { section: "a", kind: "enum", label: "X", options: [{ value: "v", label: "V" }] },
      y: { kind: "boolean", editorHidden: true, visibleWhen: { all: [{ key: "k", truthy: true }] }, default: true },
      z: { kind: "number", min: 0, max: 9, step: 5, unit: "%", section: "b", default: 3,
        defaultWhen: [{ when: { key: "k", equals: "v" }, value: 1 }] } } };`);
    expect(valueOf(out)).toEqual({
      accepts: {
        x: { kind: "enum", options: [{ value: "v" }] },
        y: { kind: "boolean", default: true },
        z: { kind: "number", default: 3 },
      },
    });
  });
  it("선택지의 이름 · 보임 조건도 뺀다 — 고를 수 있는 값은 그대로다", () => {
    const out = strip(`export const a = { x: { kind: "enum", options: [
      { value: "v", label: "V", visibleWhen: { key: "k", oneOf: ["a"] } },
      { value: "w", label: "W", aliases: ["u"] } ] } };`);
    expect(valueOf(out)).toEqual({
      x: {
        kind: "enum",
        options: [{ value: "v" }, { value: "w" }],
      },
    });
  });
  it("계약 밖의 { value, label } 은 이름을 지킨다 (화면에 나올 수 있다)", () => {
    const code = `export const a = { items: [{ value: "v", label: "V" }] };`;
    expect(strip(code)).toBe(code);
  });
  it("계약이 아닌 객체 (`kind` 없음) 의 같은 이름은 남는다", () => {
    const code = `export const a = { section: "Row", visibleWhen: 1 };`;
    expect(strip(code)).toBe(code);
  });
});
