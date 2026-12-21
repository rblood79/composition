// @vitest-environment jsdom
/**
 * A theme's design system replaces the static components bundle sheet as a whole
 * (`applyDesignSystemCss` disables it). When Publish's own reset sat in that same sheet, a set
 * other than the default lost the reset with it: `* { box-sizing: border-box }` went, a virtual
 * Table row (`border-bottom: 1px`, height from RAC) measured 1 px taller each pass, and the Table
 * grew without end. The reset is its own sheet, after the bundle.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  injectPublishBaseStyles,
  PUBLISH_BASE_STYLES_ID,
} from "../publishBaseStyles";

const ENTRY = resolve(__dirname, "../styles/index.css");
const BASE = resolve(__dirname, "../styles/publish-base.css");

/** A document as Publish loads it: the static bundle sheet (its first rule is the layer order). */
function publishDocument(): Document {
  const doc = document.implementation.createHTMLDocument("publish");
  const bundle = doc.createElement("style");
  bundle.textContent =
    "@layer preview-system, shared-tokens, builder-system, components, utilities;\n.react-aria-Row { color: red; }";
  doc.head.appendChild(bundle);
  return doc;
}

describe("Publish reset is not part of the components bundle sheet", () => {
  it("the entry stylesheet carries no rule of its own — only the bundle's import", () => {
    const css = readFileSync(ENTRY, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/@import\s+[^;]+;/g, "")
      .trim();
    expect(css).toBe("");
  });

  it("the reset is a sheet of its own, after the bundle sheet", () => {
    const doc = publishDocument();
    const bundle = doc.head.firstElementChild;
    injectPublishBaseStyles(doc);
    const base = doc.getElementById(PUBLISH_BASE_STYLES_ID)!;
    // (jsdom reads no `@layer`, so `applyDesignSystemCss` cannot find the bundle sheet here — the live
    //  check is a theme of another set in the Preview window.)
    expect(base).not.toBe(bundle);
    expect(doc.head.lastElementChild).toBe(base);
  });

  it("the base sheet holds the reset the bundle sheet used to carry", () => {
    const css = readFileSync(BASE, "utf8");
    expect(css).toMatch(
      /\*::before,\s*\*::after\s*\{\s*box-sizing:\s*border-box/,
    );
    expect(css).toMatch(/line-height:\s*1\.5/);
  });

  it("is injected once", () => {
    const doc = publishDocument();
    injectPublishBaseStyles(doc);
    injectPublishBaseStyles(doc);
    expect(doc.querySelectorAll(`#${PUBLISH_BASE_STYLES_ID}`)).toHaveLength(1);
  });
});
