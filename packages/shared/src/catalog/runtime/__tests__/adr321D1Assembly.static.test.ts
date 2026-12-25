/**
 * ADR-321 HC2 · G2 → ADR-335 user answer 7(c) — the StepList's D1 is RAC's but for one closed
 * exception (`ssot-d1-exceptions.md` 「StepList 키 이동 예외」): `useStepList` alone moves focus among
 * the steps' Links — the arrow keys on the list's axis · Home · End · Tab leaving in one stop · a
 * keyboard entry landing on the current step. The ARIA names in the code are the RAC props the
 * breakdown names (`aria-label` on RAC `Group`, `aria-current` on RAC `Link`) and the decorative
 * check's `aria-hidden`; no role, no `tabIndex` write, no `setAttribute`, and the keys move focus only
 * (no press, no state write). The renderers write no role · ARIA.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const here = (path: string) => readFileSync(resolve(__dirname, path), "utf8");
const strip = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

/** (The package names in import paths and RAC's class names — `react-aria-Step` — are not attributes.) */
const attributes = (code: string) =>
  code.replace(/from "[^"]+"/g, "").replace(/react-aria-[A-Za-z]+/g, "");

const components = strip(here("../../../components/StepList.tsx"));
/** The behavior hook's body — the one place the exception's keys and focus moves live. */
const hookStart = components.indexOf("export function useStepList(");
const hook = components.slice(
  hookStart,
  components.indexOf("\n}\n", hookStart) + 2,
);
const outsideHook = components.replace(hook, "");
// (ADR-353 — the StepList renderers are the `steps` DOM family's.)
const dom = here("../dom/delegated.steps.ts");
const block = (from: string, to: string) => {
  const start = dom.indexOf(from);
  return start < 0 ? "" : strip(dom.slice(start, dom.indexOf(to, start)));
};
const renderers = [
  block("  steplist: {", "  step: {"),
  block("  step: {", "  stepper: {"),
  block("  stepper: {", "  steppanel: {"),
  block("  steppanel: {", "\n};"),
];
const rest = [
  "../stepList.ts",
  "../stepListState.ts",
  "../../rule/stepList.ts",
  "../../../interactions/concepts/stepList.ts",
].map((path) => strip(here(path)));
const rule = here("../../../../../../.claude/rules/ssot-d1-exceptions.md");

describe("ADR-321 · ADR-335 — StepList 의 D1 (닫힌 예외 하나)", () => {
  it("the hook and the renderer blocks were found (vacuity guard)", () => {
    expect(hookStart).toBeGreaterThan(0);
    expect(hook).toContain("onKeyDown");
    for (const each of renderers) expect(each.length).toBeGreaterThan(0);
    expect(renderers[0]).toContain("StepList,");
    expect(renderers[1]).toContain("Step,");
  });

  it("the rule lists the exception and names this file", () => {
    const item = rule
      .split("\n")
      .find((line) => line.startsWith("- **StepList 키 이동 예외"));
    expect(item).toBeDefined();
    expect(item).toContain("components/StepList.tsx");
    expect(item).toContain("useStepList");
  });

  it("ARIA 이름은 RAC prop 둘 (+ 읽는 `aria-labelledby`) · 장식의 `aria-hidden` 뿐", () => {
    expect(
      [...new Set(attributes(components).match(/aria-[a-z]+/g) ?? [])].sort(),
    ).toEqual(["aria-current", "aria-hidden", "aria-label", "aria-labelledby"]);
    expect(components).toMatch(/"aria-hidden":\s*"true"/);
    for (const code of [...renderers, ...rest])
      expect(attributes(code)).not.toMatch(/aria-/);
  });

  it("role 을 적지 않는다 · tabIndex 를 쓰지 않는다 · setAttribute 가 없다", () => {
    for (const code of [components, ...renderers, ...rest]) {
      expect(code).not.toMatch(/\brole\s*[=:]/);
      expect(code).not.toMatch(/["']role["']/);
      expect(code).not.toMatch(/tabIndex\s*[:=](?!=)/);
      expect(code).not.toMatch(/setAttribute/);
    }
  });

  it("keys = 축의 화살표 · Home · End · Tab — useStepList 안에서만, focus 만 옮긴다", () => {
    expect(
      [
        ...new Set(hook.match(/"(Arrow\w+|Home|End|Tab|Enter| |Escape)"/g)),
      ].sort(),
    ).toEqual([
      '"ArrowDown"',
      '"ArrowLeft"',
      '"ArrowRight"',
      '"ArrowUp"',
      '"End"',
      '"Home"',
      '"Tab"',
    ]);
    // (The hook moves focus — it presses nothing and writes no state.)
    expect(hook).toMatch(/\.focus\(\)/);
    expect(hook).not.toMatch(/press\(|setSelectedKey|setLastCompletedStep/);
    // (No key · focus handling elsewhere in the file or the renderers.)
    for (const code of [outsideHook, ...renderers, ...rest]) {
      expect(code).not.toMatch(/onKey(Down|Up|Press)|useKeyboard/);
      expect(code).not.toMatch(/\.focus\(\)/);
      expect(code).not.toMatch(/"(Arrow\w+|Home|End|Tab)"/);
    }
  });

  it("RAC 부품은 공개 경로에서 — private hook 을 읽지 않는다", () => {
    const imports = components.match(/from "[^"]+"/g) ?? [];
    expect(
      imports.filter((line) => /react-aria|react-stately/.test(line)).sort(),
    ).toEqual([
      'from "react-aria-components/Group"',
      'from "react-aria-components/I18nProvider"',
      'from "react-aria-components/Link"',
      'from "react-aria-components/slots"',
      'from "react-aria-components/useRenderProps"',
      'from "react-aria/VisuallyHidden"',
      'from "react-stately/useControlledState"',
    ]);
    for (const code of [components, ...renderers, ...rest])
      expect(code).not.toMatch(/\/private\//);
  });
});
