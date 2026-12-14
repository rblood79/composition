// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { setDesignSystemBundleCss } from "../../designSystem/bundleCss";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../designSystem/spectrum2";
import type { ActiveDesignSystem } from "../../designSystem/types";
import {
  applyDesignSystemCss,
  DESIGN_SYSTEM_BUNDLE_ID,
  staticComponentsBundleSheet,
} from "../designSystemCss.dom";

// ADR-345 Phase 2 (2c) — another set's components bundle takes the static bundle's place (the
// static sheet is disabled, never appended to); the default set puts the static sheet back.

const ORDER =
  "@layer preview-system, shared-tokens, builder-system, components, utilities;";
const probe: ActiveDesignSystem = {
  ...SPECTRUM2_DESIGN_SYSTEM,
  id: "probe-css",
};

function page() {
  document.head.innerHTML = "";
  const before = document.createElement("style");
  before.textContent = "@font-face { font-family: X; src: local(X); }";
  const statics = document.createElement("style");
  statics.textContent = `${ORDER} @layer components { .a { color: red } }`;
  const after = document.createElement("style");
  after.id = "runtime-theme-vars";
  after.textContent = ":root { --x: 1 }";
  document.head.append(before, statics, after);
  return { statics };
}

afterEach(() => {
  document.head.innerHTML = "";
});

describe("ADR-345 2c — the components bundle follows the set", () => {
  it("replaces the static bundle in its place, and puts it back for the default set", () => {
    const { statics } = page();
    expect(staticComponentsBundleSheet(document)?.ownerNode).toBe(statics);
    setDesignSystemBundleCss(
      probe,
      `${ORDER} @layer components { .a { color: blue } }`,
    );
    applyDesignSystemCss(probe);
    const runtime = document.getElementById(DESIGN_SYSTEM_BUNDLE_ID)!;
    expect(runtime.previousElementSibling).toBe(statics);
    expect(statics.sheet!.disabled).toBe(true);
    expect(runtime.textContent).toContain("blue");
    // (Applying again keeps one element.)
    applyDesignSystemCss(probe);
    expect(
      document.querySelectorAll(`#${DESIGN_SYSTEM_BUNDLE_ID}`).length,
    ).toBe(1);
    applyDesignSystemCss(SPECTRUM2_DESIGN_SYSTEM);
    expect(document.getElementById(DESIGN_SYSTEM_BUNDLE_ID)).toBeNull();
    expect(statics.sheet!.disabled).toBe(false);
  });

  it("keeps the static bundle when this document holds no bundle for the set", () => {
    const { statics } = page();
    applyDesignSystemCss({ ...probe, id: "probe-missing" });
    expect(document.getElementById(DESIGN_SYSTEM_BUNDLE_ID)).toBeNull();
    expect(statics.sheet!.disabled).toBe(false);
  });
});
