import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  resolveBorderWidthPx,
  resolveToken,
  s2ControlPaddingY,
  type TokenRef,
} from "@composition/rendering";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../runtime/themeMaps";
import { createThemeDefinition } from "../../../theme/themesCollection";
import {
  componentsBundleOrder,
  designSystemComponentsCss,
  designSystemGeneratedSheets,
} from "../css";
import { resolveCatalogRuleCanvasBox } from "../../resolvers/resolveCatalogRuleCanvasBox";
import { setActiveDesignSystem } from "../active";
import { hydrateDesignSystem } from "../hydrate";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import type { ActiveDesignSystem } from "../types";
import { validateDesignSystem } from "../validate";
import { storedRuleOf } from "../authoring";

// ADR-345 Phase 2 · 2b — a set's components bundle CSS (order from `index.css`, sheets from the set's
// table), the stated control padding (§3.1) and the declared sizes (§4.2). Every check reads the
// generated CSS text, not the generator's inputs.

const STYLES = path.resolve(__dirname, "../../../components/styles");
const read = (file: string) => fs.readFileSync(path.join(STYLES, file), "utf8");
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const table = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<string, any>;
let serial = 0;

function hydrate(
  rules: Record<string, unknown> = {},
  tokens: (t: Record<string, any>) => void = () => {},
): ActiveDesignSystem {
  const stored = json(SPECTRUM2_DESIGN_SYSTEM.tokens) as unknown as Record<
    string,
    any
  >;
  tokens(stored);
  const result = hydrateDesignSystem({
    id: `css-probe-${(serial += 1)}`,
    name: "Probe",
    tokens: stored,
    rules,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.rejections));
  return result.set;
}

/** The declarations of the block `selector { … }` in a sheet (the first one). */
function block(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no block ${selector}`);
  const body = css.slice(
    css.indexOf("{", start) + 1,
    css.indexOf("\n}", start),
  );
  return new Map(
    body
      .split("\n")
      .map((line) => /^\s*([a-z-]+):\s*(.+);$/.exec(line))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => [m[1]!, m[2]!]),
  );
}

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

describe("ADR-345 components bundle CSS", () => {
  it("makes the default set's generated sheets byte for byte as the files", () => {
    const sheets = designSystemGeneratedSheets(SPECTRUM2_DESIGN_SYSTEM);
    const files = fs
      .readdirSync(path.join(STYLES, "generated"))
      .filter((file) => file.endsWith(".css"))
      .map((file) => file.slice(0, -4))
      .sort();
    expect([...sheets.keys()].sort()).toEqual(files);
    for (const name of files)
      expect(sheets.get(name), name).toBe(read(`generated/${name}.css`));
  });

  it("takes the order from index.css — a generated file it does not import stays out", () => {
    const order = componentsBundleOrder(read("index.css"));
    const generated = order.flatMap((entry) =>
      entry.kind === "generated" ? [entry.name] : [],
    );
    const imports = [
      ...read("index.css").matchAll(
        /^@import "\.\/generated\/([^"/]+)\.css"/gm,
      ),
    ].map((m) => m[1]);
    expect(generated).toEqual(imports);
    expect(order.filter((e) => e.kind === "theme-seed")).toHaveLength(1);
    // (Avatar has a generated file the bundle does not import — `UNLOADED_GENERATED_CSS`)
    expect(fs.existsSync(path.join(STYLES, "generated/Avatar.css"))).toBe(true);
    expect(generated).not.toContain("Avatar");
    const set = hydrate();
    const bundle = designSystemComponentsCss(set, read);
    expect(bundle).not.toMatch(/^@import\s/m);
    expect(bundle).not.toContain(".react-aria-Avatar {");
    expect(bundle).toContain(".react-aria-LinkButton {");
  });

  it("generates a set whose control heights changed while its tokens are installed (h10)", () => {
    const set = hydrate({}, (t) => {
      t.controlHeight.M = 40;
    });
    installThemeMaps(
      resolveThemeSnapshot(createThemeDefinition("t", "T"), {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
        designSystem: set,
      }),
    );
    // (the default set's unchanged desktop number 7 is not compared to the new formula)
    const sheets = designSystemGeneratedSheets(set);
    const m = block(
      sheets.get("LinkButton")!,
      '.react-aria-LinkButton[data-size="M"]',
    );
    expect(m.get("padding")).toMatch(
      /^calc\(\(var\(--catalog-token-size-height-M\) - /,
    );
    // the Canvas reads the same formula in the installed maps
    const size = table.LinkButton.sizes.M;
    const line = resolveToken(size.lineHeight as TokenRef) as number;
    expect(s2ControlPaddingY(size)).toBe(
      (40 - line - resolveBorderWidthPx(size.borderWidth) * 2) / 2,
    );
  });

  it("writes a replaced rule's declared 0 and keeps the default set's skip", () => {
    const rule = storedRuleOf("DateField");
    rule.sizes.S.gap = 0;
    const set = hydrate({ DateField: rule });
    const s = block(
      designSystemGeneratedSheets(set).get("DateField")!,
      '.react-aria-DateField[data-size="S"]',
    );
    expect(s.get("gap")).toBe("0px");
    const dflt = block(
      read("generated/DateField.css"),
      '.react-aria-DateField[data-size="S"]',
    );
    expect(dflt.get("gap")).not.toBe("0px");
  });
});

describe("ADR-345 stated control padding (§3.1)", () => {
  it('centres "center" in the set\'s tokens and writes a stated length as it is', () => {
    const rule = storedRuleOf("LinkButton");
    rule.sizes.M.paddingY = "center";
    rule.sizes.L.paddingY = 3;
    const set = hydrate({ LinkButton: rule });
    const sheet = designSystemGeneratedSheets(set).get("LinkButton")!;
    const m = block(sheet, '.react-aria-LinkButton[data-size="M"]');
    const l = block(sheet, '.react-aria-LinkButton[data-size="L"]');
    expect(m.get("padding")).toMatch(/^calc\(/);
    expect(l.get("padding")).toMatch(/^3px /);
    const sizes = set.table.LinkButton!.sizes as Record<string, any>;
    // (the number readers get the centring; the Canvas does not infer a centring from the 3)
    expect(sizes.M.paddingY).toBe(s2ControlPaddingY(table.LinkButton.sizes.M));
    expect(s2ControlPaddingY(sizes.L)).toBeUndefined();
  });

  it("the Canvas box reads the stated choice — a stated length is not centred again", () => {
    const rule = storedRuleOf("LinkButton");
    rule.sizes.M.paddingY = "center";
    rule.sizes.L.paddingY = 3;
    const set = hydrate({ LinkButton: rule }, (t) => {
      t.controlHeight.M = 40;
    });
    setActiveDesignSystem(set);
    installThemeMaps(
      resolveThemeSnapshot(createThemeDefinition("t", "T"), {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
        designSystem: set,
      }),
    );
    const l = resolveCatalogRuleCanvasBox("LinkButton", "L");
    expect([l.paddingTop, l.paddingBottom]).toEqual([3, 3]);
    const m = resolveCatalogRuleCanvasBox("LinkButton", "M");
    const size = table.LinkButton.sizes.M;
    const line = resolveToken(size.lineHeight as TokenRef) as number;
    expect(m.paddingTop).toBe(
      (40 - line - resolveBorderWidthPx(size.borderWidth) * 2) / 2,
    );
  });

  it("keeps the default's centring for a number equal to the default's (self-replacement)", () => {
    // (a JSON copy holds the relative paddingX as its desktop px — only the vertical part is compared)
    const vertical = (padding: string | undefined) => {
      let depth = 0;
      for (let i = 0; i < (padding ?? "").length; i += 1) {
        if (padding![i] === "(") depth += 1;
        if (padding![i] === ")") depth -= 1;
        if (padding![i] === " " && depth === 0) return padding!.slice(0, i);
      }
      return padding;
    };
    const set = hydrate({ LinkButton: storedRuleOf("LinkButton") });
    const sheet = designSystemGeneratedSheets(set).get("LinkButton")!;
    for (const size of ["S", "M", "L", "XL"]) {
      const selector = `.react-aria-LinkButton[data-size="${size}"]`;
      const own = vertical(block(sheet, selector).get("padding"));
      expect(own).toMatch(/^calc\(/);
      expect(own).toBe(
        vertical(
          block(read("generated/LinkButton.css"), selector).get("padding"),
        ),
      );
    }
  });

  it("refuses centring off the control shape and a negative centring — a missing paddingY is the default size's (ADR-348)", () => {
    const tokens = json(SPECTRUM2_DESIGN_SYSTEM.tokens) as unknown as Record<
      string,
      any
    >;
    const off = storedRuleOf("LinkButton");
    off.sizes.M.paddingY = "center";
    off.sizes.M.minHeight = 32;
    const missing = storedRuleOf("LinkButton");
    delete missing.sizes.L.paddingY;
    const checks = validateDesignSystem({
      id: "padding-probe",
      name: "P",
      tokens,
      rules: { LinkButton: off },
    }).concat(
      validateDesignSystem({
        id: "padding-probe",
        name: "P",
        tokens,
        rules: { LinkButton: missing },
      }),
    );
    expect(checks.map((r) => `${r.check} ${r.path}`)).toEqual([
      "V10 rules.LinkButton.sizes.M.paddingY",
    ]);
    const dense = storedRuleOf("LinkButton");
    dense.densities = { compact: { paddingY: "center" } };
    expect(
      validateDesignSystem({
        id: "padding-probe",
        name: "P",
        tokens,
        rules: { LinkButton: dense },
      })
        .filter((r) => r.check === "V10")
        .map((r) => r.path),
    ).toEqual(["rules.LinkButton.densities.compact.paddingY"]);
    const low = json(tokens);
    low.controlHeight.M = 10;
    const centred = storedRuleOf("LinkButton");
    centred.sizes.M.paddingY = "center";
    expect(
      validateDesignSystem({
        id: "padding-probe",
        name: "P",
        tokens: low,
        rules: { LinkButton: centred },
      }).map((r) => `${r.check} ${r.path}`),
    ).toEqual(["V11 rules.LinkButton.sizes.M.paddingY"]);
  });
});
