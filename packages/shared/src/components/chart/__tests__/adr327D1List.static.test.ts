/**
 * ADR-327 Phase 3 — the Chart plot area's D1 exception is a closed list (`ssot-d1-exceptions.md` 「Chart
 * 표식 선택 예외」 · breakdown §6): the roles · ARIA attributes · keys · pointer handlers the shared
 * hook (`chartTargets.tsx`) writes are exactly the list's, and the two hosts write none of their own
 * beyond what they had (`aria-label` · `aria-hidden` · the tooltip's `role="status"`).
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const code = (file: string) =>
  readFileSync(resolve(__dirname, "..", file), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
const uniq = (list: readonly string[] | null) =>
  [...new Set(list ?? [])].sort();
/**
 * The plot area's hook, and its twin for a data file (ADR-352 Phase 4 — a row is a target only when it is pointed at):
 * one list for both.
 */
const HOOKS = ["chartTargets.tsx", "source/useLargePointing.tsx"] as const;

describe.each(HOOKS)("ADR-327 — the Chart plot area's D1 list · %s", (file) => {
  const hook = code(file);
  it("roles · ARIA = listbox · option · multiselectable · activedescendant · selected · posinset · setsize · disabled", () => {
    // (Written ones — `[role="gridcell"]` is a selector that finds RAC's own cell.)
    expect(uniq(hook.match(/(?<!\[)role(?:=|: )"[a-z]+"/g))).toEqual([
      'role: "listbox"',
      'role="option"',
    ]);
    expect(uniq(hook.match(/aria-[a-z]+/g))).toEqual([
      "aria-activedescendant",
      "aria-disabled",
      "aria-multiselectable",
      "aria-posinset",
      "aria-selected",
      "aria-setsize",
    ]);
    // (No `setAttribute` — React writes the list, nothing writes behind it. One property is set: the
    //  drawing of a Chart in a grid cell is `inert`, so RAC's arrows stop at the plot area alone —
    //  ADR-352 G7.)
    expect(hook).not.toMatch(/setAttribute\(/);
    expect(uniq(hook.match(/\S+\.inert = \w+/g))).toEqual(
      file === "chartTargets.tsx" ? ["plot.inert = true"] : [],
    );
  });

  // (ADR-335 Phase 3 — Home · End added to the list, 사용자 답 7(c) 2026-12-07: the first · last
  //  option, as RAC ListBox.)
  it("keys = the four arrows · Home · End · Space · Enter · Escape", () => {
    expect(
      uniq(
        hook.match(/"(Arrow\w+|Home|End|Enter|Escape|PageUp|PageDown| |a|A)"/g),
      ),
    ).toEqual([
      '" "',
      '"ArrowDown"',
      '"ArrowLeft"',
      '"ArrowRight"',
      '"ArrowUp"',
      '"End"',
      '"Enter"',
      '"Escape"',
      '"Home"',
    ]);
    // (No select-all — Ctrl / Cmd + A is not on the list.)
    expect(hook).not.toMatch(/metaKey|ctrlKey/);
  });

  it("pointer = move · leave (hover) · down · up (an unmoved press) — no double click", () => {
    expect(
      uniq(
        hook.match(/on(Pointer\w+|Click|DoubleClick|MouseDown|MouseUp)(?=:)/g),
      ),
    ).toEqual([
      "onPointerDown",
      "onPointerLeave",
      "onPointerMove",
      "onPointerUp",
    ]);
  });
});

describe("ADR-327 — the Chart plot area's D1 list · the hosts", () => {
  it("the hosts add no role · ARIA of their own beyond the kept ones", () => {
    for (const file of ["FamilySceneHost.tsx", "RechartsChart.tsx"]) {
      const host = code(file);
      expect(uniq(host.match(/aria-[a-z]+/g))).toEqual(
        file === "FamilySceneHost.tsx"
          ? ["aria-describedby", "aria-hidden", "aria-label"]
          : ["aria-hidden", "aria-label"],
      );
      expect(uniq(host.match(/role="[a-z]+"/g))).toEqual(
        file === "RechartsChart.tsx" ? ['role="status"'] : [],
      );
      // (The plot area spreads the hook's listbox props — the only place its role comes from.)
      expect(host).toContain("{...pointing.listbox}");
    }
  });

  it("4 · the legend toggles are RAC ToggleButtons — no role · state ARIA · key handler of their own (Phase 4)", () => {
    const toggles = code("legendToggles.tsx");
    expect(toggles).toContain("<ToggleButton");
    // (`aria-label` is the RAC prop — the name; `aria-pressed` comes from RAC's `isSelected`.)
    expect(uniq(toggles.match(/(?<![-a-z])aria-[a-z]+/g))).toEqual([
      "aria-label",
    ]);
    expect(toggles).not.toMatch(/role=|onKey|tabIndex/);
    // (Pointer handlers only note the pointer type for the hover dimming — RAC handles the press.)
    expect(uniq(toggles.match(/on[A-Z][A-Za-z]+(?==)/g))).toEqual([
      "onChange",
      "onPointerDown",
      "onPointerEnter",
      "onPointerMove",
    ]);
  });

  it("6 · the range input is one module — Ctrl / Cmd + wheel · the pan drag · its Escape (ADR-352 Phase 3)", () => {
    const input = code("chartPanZoom.ts");
    expect(uniq(input.match(/addEventListener\("[a-z]+"/g))).toEqual(
      [
        "keydown",
        "lostpointercapture",
        "pointercancel",
        "pointerdown",
        "pointermove",
        "pointerup",
        "wheel",
      ].map((type) => `addEventListener("${type}"`),
    );
    expect(uniq(input.match(/\.key !== "\w+"|\.key === "\w+"/g))).toEqual([
      '.key !== "Escape"',
    ]);
    expect(input).toContain("event.ctrlKey || event.metaKey");
    expect(input).not.toMatch(/role=|aria-|shiftKey|altKey/);
    // (No other chart module reads a wheel or a modifier beyond the range select's Shift.)
    const others = readdirSync(resolve(__dirname, ".."), {
      recursive: true,
      encoding: "utf8",
    }).filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !file.includes(".test.") &&
        file !== "chartPanZoom.ts" &&
        file !== "explore/chartVisitInput.ts",
    );
    const reads = (text: string) =>
      /onWheel|"wheel"|metaKey|ctrlKey/.test(text);
    expect(others.filter((file) => reads(code(file)))).toEqual([]);
    expect(reads('surface.addEventListener("wheel", zoom)')).toBe(true);
  });

  it("6 · the range tools are RAC Toolbar · Button · ToggleButton · Slider — no handler of their own", () => {
    const tools = code("ChartRangeTools.tsx");
    for (const tag of ["<Toolbar", "<Button", "<ToggleButton", "<Slider"])
      expect(tools).toContain(tag);
    expect(tools).not.toMatch(/onKey|onPointer|onClick|tabIndex/);
    expect(uniq(tools.match(/role="[a-z]+"/g))).toEqual(['role="status"']);
    expect(uniq(tools.match(/(?<![-a-z])aria-[a-z]+(?==)/g))).toEqual([
      "aria-hidden",
      "aria-label",
    ]);
  });

  it("8 · drill-down adds no input of its own — RAC Breadcrumbs · Link · Menu · Button · Table (ADR-352 Phase 5)", () => {
    const drill = code("explore/ChartDrill.tsx");
    for (const tag of ["<Breadcrumbs", "<Link", "<MenuTrigger", "<Button"])
      expect(drill).toContain(tag);
    // (The plot's press is the hook's own action path — only with selection · action · pin all off.)
    expect(drill).toContain("{ onAction: enter }");
    expect(drill).toMatch(/=== "none" && !onAction && tooltipPin !== true/);
    // (Pointer handlers only note the pointer type for the legend's dimming, as in 4.)
    expect(uniq(drill.match(/onPointer\w+=\{[^}]+\}/g))).toEqual([
      "onPointerDown={legend.note}",
      "onPointerEnter={legend.note}",
      "onPointerMove={legend.note}",
    ]);
    const table = code("explore/ChartTable.tsx");
    for (const tag of ["<Table", "<Column", "<Row", "<Cell", "<Button"])
      expect(table).toContain(tag);
    for (const [text, roles] of [
      [drill, ['role="status"']],
      [table, ['role="img"']],
      [code("explore/ChartExport.tsx"), []],
    ] as const) {
      expect(uniq(text.match(/role="[a-z]+"/g))).toEqual(roles);
      expect(text).not.toMatch(
        /onKey|onClick|tabIndex|setAttribute|(event|e)\.key\b/,
      );
      expect(
        uniq(text.match(/(?<![-a-z])aria-[a-z]+(?==)/g)).filter(
          (name) => name !== "aria-hidden" && name !== "aria-label",
        ),
      ).toEqual([]);
    }
  });

  it("9 · the visitor's move is one input module and RAC controls (ADR-352 Phase 6)", () => {
    const input = code("explore/chartVisitInput.ts");
    expect(uniq(input.match(/addEventListener\("[a-z]+"/g))).toEqual(
      [
        "keydown",
        "lostpointercapture",
        "pointercancel",
        "pointerdown",
        "pointermove",
        "pointerup",
        "touchstart",
        "wheel",
      ].map((type) => `addEventListener("${type}"`),
    );
    expect(uniq(input.match(/\.key !== "\w+"|\.key === "\w+"/g))).toEqual([
      '.key !== "Escape"',
    ]);
    expect(input).toContain("event.ctrlKey || event.metaKey");
    expect(input).not.toMatch(/role=|aria-|setAttribute|shiftKey|altKey/);

    const visit = code("explore/ChartVisit.tsx");
    for (const tag of [
      "<Toolbar",
      "<Button",
      "<ToggleButton",
      "<MenuTrigger",
      "<Popover",
      "<Dialog",
      "<ListBox",
    ])
      expect(visit).toContain(tag);
    // (The plot's press is the hook's own action path — only with selection · action · pin all off.)
    expect(visit).toContain("{ onAction: enter }");
    expect(visit).toMatch(/=== "none" &&\s*!onAction &&\s*tooltipPin !== true/);
    // (The arrows move a node on the dialog's direction Buttons — RAC's own `onKeyDown`, nowhere else.)
    expect(visit.match(/onKeyDown/g)).toHaveLength(1);
    expect(uniq(visit.match(/"Arrow\w+"/g))).toEqual([
      '"ArrowDown"',
      '"ArrowLeft"',
      '"ArrowRight"',
      '"ArrowUp"',
    ]);
    expect(visit).not.toMatch(
      /onPointer|onClick|tabIndex|setAttribute|addEventListener|role=/,
    );
    expect(uniq(visit.match(/(?<![-a-z])aria-[a-z]+(?==)/g))).toEqual([
      "aria-hidden",
      "aria-label",
    ]);
  });

  it("6 · the Table's link reads the pointer and the focus only", () => {
    const link = readFileSync(
      resolve(__dirname, "../../../catalog/runtime/tableChartSync.ts"),
      "utf8",
    ).replace(/\/\*[\s\S]*?\*\//g, "");
    expect(uniq(link.match(/addEventListener\("[a-z]+"/g))).toEqual(
      ["focusin", "focusout", "pointerleave", "pointerover"].map(
        (type) => `addEventListener("${type}"`,
      ),
    );
    expect(link).not.toMatch(/setAttribute|aria-|\.key ===|preventDefault/);
  });

  it("5 · the pinned details are RAC Button · Popover · Dialog — no role · key · pointer handler of their own (ADR-352 Phase 2)", () => {
    const detail = code("ChartDetail.tsx");
    for (const tag of ["<Button", "<Popover", "<Dialog", "<Heading"])
      expect(detail).toContain(tag);
    // (`aria-label` = the RAC name prop · the 「not available」 text; `aria-hidden` = drawings.)
    expect(uniq(detail.match(/(?<![-a-z])aria-[a-z]+(?==)/g))).toEqual([
      "aria-hidden",
      "aria-label",
    ]);
    // (The notice that a pinned item is gone.)
    expect(uniq(detail.match(/role="[a-z]+"/g))).toEqual(['role="status"']);
    expect(detail).not.toMatch(/onKey|onPointer|onClick|tabIndex/);
    // (Siblings of the listbox — the hosts draw the button after the plot area closes.)
    for (const file of ["FamilySceneHost.tsx", "RechartsChart.tsx"]) {
      const host = code(file);
      expect(host.indexOf("<ChartPinButton")).toBeGreaterThan(
        host.indexOf("{pointing.options}"),
      );
    }
  });
});
