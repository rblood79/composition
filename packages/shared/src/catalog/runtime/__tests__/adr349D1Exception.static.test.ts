import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-349 — the Menubar 메뉴 간 전환 예외 and the Navigation Menu 패널 탐색·전환 예외
 * (`.claude/rules/ssot-d1-exceptions.md`) and the two modules that implement them
 * (`menubar.components.tsx` · `navigationMenu.components.tsx`): the role · ARIA · tabindex they
 * write, the keys they take and the pointer / focus handlers they attach are exactly the listed
 * ones, and each is named in the rule. A new one fails here until the rule (a user decision) says so.
 */
const repo = resolve(__dirname, "../../../../../..");
const read = (path: string) => readFileSync(resolve(repo, path), "utf8");
const menubar = read(
  "packages/shared/src/catalog/runtime/menubar.components.tsx",
);
const navigation = read(
  "packages/shared/src/catalog/runtime/navigationMenu.components.tsx",
);
const rule = read(".claude/rules/ssot-d1-exceptions.md");
const breakdown = read(
  "docs/adr/design/349-page-component-interactions-breakdown.md",
);

function paragraph(head: string): string {
  const start = rule.indexOf(head);
  expect(start, `${head} is in the rule`).toBeGreaterThanOrEqual(0);
  const end = rule.indexOf("\n- **", start + 1);
  return rule.slice(start, end < 0 ? undefined : end);
}
/** The closed list's full text lives in the breakdown section the rule links to. */
function section(heading: string): string {
  const start = breakdown.indexOf(`\n### ${heading}\n`);
  expect(start, `${heading} is in the breakdown`).toBeGreaterThanOrEqual(0);
  const end = breakdown.indexOf("\n### ", start + 1);
  return breakdown.slice(start, end < 0 ? undefined : end);
}
const menubarRule =
  paragraph("**Menubar 메뉴 간 전환 예외") + section("Menubar 결정");
const navigationRule =
  paragraph("**Navigation Menu 패널 탐색·전환 예외") +
  section("Navigation Menu 결정");

const sorted = (values: Iterable<string>) => [...new Set(values)].sort();
const matches = (source: string, pattern: RegExp) =>
  [...source.matchAll(pattern)].map((match) => match[1]);
const keys = (source: string) =>
  matches(source, /"(Arrow(?:Left|Right|Up|Down)|Home|End|Tab|Escape|Enter)"/g);
/** JSX handler props (`onX={`) — `onOpenChange` is RAC's `MenuTrigger` prop, not a listener. */
const handlers = (source: string) =>
  matches(source, /\b(on[A-Z][A-Za-z]+)=\{/g).filter(
    (name) => name !== "onOpenChange",
  );
/** ARIA the module writes — `[aria-…]` selectors and `getAttribute` reads are not matches. */
const writtenAria = (source: string) =>
  matches(source, /(?<![\[\w"-])(aria-[a-z]+)=(?:\{|")/g);
const writtenRoles = (source: string) => [
  ...matches(source, /(?<![\[\w-])role="([a-z]+)"/g),
  ...matches(source, /setAttribute\("role", "([a-z]+)"\)/g),
];

describe("ADR-349 — Menubar D1 exception ↔ menubar.components.tsx", () => {
  it("writes the listed role · ARIA · tabindex only", () => {
    expect(sorted(writtenRoles(menubar))).toEqual(["menubar", "menuitem"]);
    expect(sorted(writtenAria(menubar))).toEqual(["aria-disabled"]);
    for (const said of [
      'role="menubar"',
      'role="menuitem"',
      "aria-disabled",
      "tabindex",
    ])
      expect(menubarRule).toContain(said);
    // The only places `tabindex` is written: the roving tab stop and its restore.
    expect(matches(menubar, /(button\.tabIndex) =/g)).toEqual([
      "button.tabIndex",
    ]);
    expect(matches(menubar, /(setAttribute\("tabindex")/g)).toEqual([
      'setAttribute("tabindex"',
    ]);
    expect(menubar).not.toMatch(/setAttribute\("aria-/);
  });

  it("takes the listed keys only", () => {
    expect(sorted(keys(menubar))).toEqual([
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "End",
      "Home",
      "Tab",
    ]);
    // Escape · Enter · Space on an open menu are RAC's — the rule says so.
    expect(menubar).not.toContain('"Escape"');
    expect(menubar).not.toContain('"Enter"');
    for (const said of [
      "방향 화살표",
      "Home · End",
      "글자 한 개",
      "Tab · Shift + Tab",
      "Escape",
      "RAC 것이다",
    ])
      expect(menubarRule).toContain(said);
  });

  it("attaches the listed handlers only", () => {
    expect(sorted(handlers(menubar))).toEqual(
      [
        "onClickCapture",
        "onFocusCapture",
        "onKeyDownCapture",
        "onPointerDownCapture",
        "onPointerOutCapture",
        "onPointerOverCapture",
      ].sort(),
    );
    expect(menubar).not.toContain("addEventListener");
    expect(menubar).toContain("useInteractOutside");
    for (const said of [
      "pointerover",
      "pointerout",
      "pointerdown",
      "click",
      "useInteractOutside",
      "120 ms",
      "isOpen",
      "onOpenChange",
    ])
      expect(menubarRule).toContain(said);
  });
});

describe("ADR-349 — Navigation Menu D1 exception ↔ navigationMenu.components.tsx", () => {
  it("writes the listed ARIA only — one decorative viewport, no role", () => {
    expect(sorted(writtenRoles(navigation))).toEqual([]);
    expect(sorted(writtenAria(navigation))).toEqual(["aria-hidden"]);
    expect(navigation).not.toMatch(/setAttribute\("(?:aria-|role|tabindex)/);
    for (const said of [
      'aria-hidden="true"',
      "role",
      "`nav` 랜드마크",
      "`aria-label`",
      "`aria-labelledby`",
    ])
      expect(navigationRule).toContain(said);
  });

  it("takes the listed keys only", () => {
    expect(sorted(keys(navigation))).toEqual([
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "End",
      "Escape",
      "Home",
    ]);
    expect(navigation).not.toContain('"Tab"');
    expect(navigation).not.toContain('"Enter"');
    for (const said of ["방향 화살표", "Home · End", "Escape", "Enter · Space"])
      expect(navigationRule).toContain(said);
  });

  it("attaches the listed handlers only", () => {
    expect(sorted(handlers(navigation))).toEqual(
      [
        "onBlurCapture",
        "onClickCapture",
        "onKeyDown",
        "onPointerLeave",
        "onPointerOut",
        "onPointerOver",
      ].sort(),
    );
    expect(navigation).not.toContain("addEventListener");
    expect(navigation).toContain("useInteractOutside");
    for (const said of [
      "openOnHover",
      "delay",
      "closeDelay",
      "closeOnSelect",
      "useInteractOutside",
      "blur",
    ])
      expect(navigationRule).toContain(said);
  });
});

describe("ADR-349 — the closed list names both exceptions", () => {
  it("ssot-hierarchy.md lists them and the rule file carries the full text", () => {
    const hierarchy = read(".claude/rules/ssot-hierarchy.md");
    expect(hierarchy).toContain("Menubar 메뉴 간 전환");
    expect(hierarchy).toContain("Navigation Menu 패널 탐색·전환");
  });
});
