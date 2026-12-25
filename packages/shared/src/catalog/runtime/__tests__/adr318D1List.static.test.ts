/**
 * ADR-318 HC2 · G2 → ADR-335 — the Handle's D1 exception is a closed list (breakdown §4) in one hook,
 * `useResizableHandle` (`components/useResizableHandle.tsx`): the ARIA attributes and keys it writes
 * are exactly the list's, useMove's key handler is left off (it would take the off-axis arrows), the
 * one `setAttribute` is the drag's live `aria-valuenow`, and no other code of the family — the rest
 * of that file, `components/Resizable.tsx`, the renderers — writes a role · ARIA or handles a key.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const here = (path: string) => readFileSync(resolve(__dirname, path), "utf8");
const strip = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const file = strip(here("../../../components/useResizableHandle.tsx"));
/** The hook's body — the one place the exception lives. */
const hookStart = file.indexOf("export function useResizableHandle(");
const hook = file.slice(hookStart, file.indexOf("\n}\n", hookStart) + 2);
/** The rest of the file without its imports (they name `useKeyboard` · `useMove` for the hook). */
const outsideHook = file
  .replace(hook, "")
  .replace(/^import[\s\S]*?from "[^"]+";$/gm, "");
const component = strip(here("../../../components/Resizable.tsx"));
// (ADR-353 — the Resizable renderers are the `resizable` DOM family's.)
const dom = here("../dom/delegated.resizable.ts");
const block = (from: string, to: string) => {
  const start = dom.indexOf(from);
  return start < 0 ? "" : strip(dom.slice(start, dom.indexOf(to, start)));
};
const renderers = [
  block("  resizablepanelgroup: {", "  resizablehandle: {"),
  block("function resizableRuntimePanels(", "export const DELEGATED_RESIZABLE"),
];
/** ARIA names in code — attribute keys (`"aria-x":` · `aria-x=`), not prose. */
const ariaNames = (code: string) =>
  [
    ...new Set(
      (code.match(/["']?aria-[a-z]+["']?\s*[:=]/g) ?? []).map((match) =>
        match.replace(/["'\s:=]/g, ""),
      ),
    ),
  ].sort();

describe("ADR-318 · ADR-335 — the Handle's D1 list", () => {
  it("the hook and the renderers were found (vacuity guard)", () => {
    expect(hookStart).toBeGreaterThan(0);
    expect(hook).toContain("separatorProps");
    for (const each of renderers) expect(each.length).toBeGreaterThan(0);
    expect(renderers[1]).toContain("ResizableHandle");
  });

  it("ARIA = role · orientation · valuenow · valuemin · valuemax · controls · label · disabled — in the hook", () => {
    expect(ariaNames(hook)).toEqual([
      "aria-controls",
      "aria-disabled",
      "aria-label",
      "aria-orientation",
      "aria-valuemax",
      "aria-valuemin",
      "aria-valuenow",
    ]);
    expect(hook.match(/\brole\s*[:=]\s*"([a-z]+)"/g)).toEqual([
      'role: "separator"',
    ]);
    // (`setAttribute` is the drag's live `aria-valuenow` only.)
    expect(
      [...hook.matchAll(/setAttribute\(\s*"([a-z-]+)"/g)].map((m) => m[1]),
    ).toEqual(["aria-valuenow"]);
  });

  it("keys = the axis arrows · Home · End · Enter — in the hook; the rest go on", () => {
    const keys = [
      ...new Set(
        hook.match(
          /"(Arrow\w+|Home|End|Enter|Escape|Tab|F6|PageUp|PageDown)"/g,
        ) ?? [],
      ),
    ].sort();
    expect(keys).toEqual([
      '"ArrowDown"',
      '"ArrowLeft"',
      '"ArrowRight"',
      '"ArrowUp"',
      '"End"',
      '"Enter"',
      '"Home"',
    ]);
    expect(hook).toContain("continuePropagation()");
    // useMove's key handler is dropped from the pointer props.
    expect(hook).toMatch(
      /onKeyDown:\s*_\w+,\s*\.\.\.pointerProps\s*}\s*=\s*moveProps/,
    );
  });

  it("nowhere else: no role · ARIA write, key, focus or setAttribute", () => {
    for (const code of [outsideHook, component, ...renderers]) {
      expect(code).not.toMatch(/\brole\s*[:=]/);
      expect(code).not.toMatch(/setAttribute|tabIndex\s*[:=]/);
      expect(code).not.toMatch(/"(Arrow\w+|Home|End|Enter)"/);
      expect(code).not.toMatch(/onKey(Down|Up)|useKeyboard|useMove/);
    }
    // (The component only takes the name to hand it to the hook — `"aria-label"?:` · a destructure.)
    for (const code of [outsideHook, ...renderers])
      expect(ariaNames(code)).toEqual(
        code === renderers[1] ? ["aria-label"] : [],
      );
    expect(ariaNames(component)).toEqual(["aria-label"]);
  });
});
