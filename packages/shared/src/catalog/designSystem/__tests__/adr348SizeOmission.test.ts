import { afterEach, describe, expect, it } from "vitest";
import {
  isFilledSizeKey,
  ruleSizeLengthRef,
  ruleSizeLengthRefs,
  s2ControlPaddingY,
} from "@composition/rendering";
import { installThemeMaps } from "../../runtime/themeMaps";
import { setActiveDesignSystem } from "../active";
import { designSystemGeneratedSheets } from "../css";
import { hydrateDesignSystem } from "../hydrate";
import { designSystemOutputIssues } from "../outputChecks";
import { SHADCN_DESIGN_SYSTEM } from "../shadcn";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { validateDesignSystem } from "../validate";

// ADR-348 Phase 2 · G2 — a size that leaves out a key reads the rule's default size, on both consumers.
// The oracle is the generated CSS text (the DOM consumer) and the hydrated table's values (what the
// Canvas resolvers read) — one row per (type · size · key) of the shadcn set deleted one at a time.

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const table = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<string, any>;
const shadcn = SHADCN_DESIGN_SYSTEM.rules as Record<string, any>;
let serial = 0;

function hydrate(rules: Record<string, unknown>) {
  return hydrateDesignSystem({
    id: `omission-${(serial += 1)}`,
    name: "O",
    tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
    rules,
  });
}
const shadcnHydrate = (rules: Record<string, unknown>) =>
  hydrateDesignSystem({
    id: `omission-${(serial += 1)}`,
    name: "O",
    tokens: json(SHADCN_DESIGN_SYSTEM.tokens),
    rules,
  });

const declarations = (body: string) =>
  new Map(
    body
      .split("\n")
      .map((line) => /^\s*([a-z-]+):\s*(.+);$/.exec(line))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => [m[1]!, m[2]!] as const),
  );

/** The `selector { … }` blocks of a flat sheet. */
function blocks(css: string): { selector: string; body: string }[] {
  return [...css.matchAll(/^([^\s/@][^\n{]*) \{\n([\s\S]*?)\n\}/gm)].map(
    (m) => ({ selector: m[1]!, body: m[2]! }),
  );
}

/** What the sheet writes for the default size — the block that carries the "Default size" marker. */
function defaultSizeDeclarations(css: string): Map<string, string> {
  const root = blocks(css).find((b) => b.body.includes("/* Default size */"));
  return root
    ? declarations(root.body.slice(root.body.indexOf("/* Default size */")))
    : new Map();
}

/** What the sheet writes for `size` of `type` (a shared root's `:is(…)` selector included). */
function sizeDeclarations(
  css: string,
  type: string,
  size: string,
): Map<string, string> {
  const hit = blocks(css).find(
    (b) =>
      b.selector.includes(`.react-aria-${type}`) &&
      b.selector.endsWith(`[data-size="${size}"]`),
  );
  return hit ? declarations(hit.body) : new Map();
}

/** A length pin's name carries its size (`--catalog-token-button-icon-size-XS`) — the same formula behind it. */
const unpinned = (value: string | undefined) =>
  value?.replace(
    /(--catalog-token-[a-z0-9-]+?)-(?:XXS|XS|S|M|L|XL|XXL)\b/g,
    "$1",
  );
const kebab = (key: string) =>
  key.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

describe("ADR-348 the key-by-key deletion matrix (shadcn set)", () => {
  const rows: {
    type: string;
    size: string;
    key: string;
    root: boolean;
  }[] = [];
  for (const [type, rule] of Object.entries<any>(shadcn))
    for (const [size, block] of Object.entries<any>(rule.sizes ?? {}))
      for (const key of Object.keys(block))
        rows.push({
          type,
          size,
          key,
          root: size === (table[type].defaultSize ?? "M"),
        });

  it("every row is accepted or refused for a stated reason — none generates a different box on the two consumers", () => {
    expect(rows.length).toBeGreaterThan(300);
    const outcome = { ok: 0, centring: 0, derived: 0 };
    let compared = 0;
    for (const { type, size, key, root } of rows) {
      const copy = json(shadcn[type]);
      delete copy.sizes[size][key];
      const result = shadcnHydrate({ [type]: copy });
      const row = `${type}.${size}.${key}`;
      if (!result.ok) {
        // a centring that lost its control shape (V10) · a derived copy this size's value no longer
        // matches (V3 — the Button padding copy, ADR-348 Phase 3 removes it)
        const checks = [...new Set(result.rejections.map((r) => r.check))];
        if (checks.length === 1 && checks[0] === "V10") outcome.centring += 1;
        else if (checks.length === 1 && checks[0] === "V3")
          outcome.derived += 1;
        else throw new Error(`${row}: ${JSON.stringify(result.rejections)}`);
        continue;
      }
      outcome.ok += 1;
      // the generator's own checks pass (no sheet throws · no size lacks what the others write)
      expect(designSystemOutputIssues(result.set), row).toEqual([]);
      if (root) continue;
      const set = result.set;
      const sizes = set.table[type]!.sizes as Record<string, any>;
      const rootName = table[type].defaultSize ?? "M";
      // Canvas: the table the resolvers read holds the default size's value at the deleted key
      // (`paddingY` of a control box is the size's own centring — hydrate states it per block
      //  (`controlPaddingY`) and both consumers read that statement, so it is not the default's number)
      if (key !== "paddingY")
        expect(JSON.stringify(sizes[size][key]), row).toBe(
          JSON.stringify(sizes[rootName][key]),
        );
      // DOM: the sheet writes that value at the size — what the root block writes
      const sheet = designSystemGeneratedSheets(set).get(type)!;
      const rootBlock = defaultSizeDeclarations(sheet);
      const sizeBlock = sizeDeclarations(sheet, type, size);
      if (key === "paddingY" && rootBlock.has("padding")) {
        // the size is centred (a formula over its own height) or states a length — the sheet says the
        // same thing the resolvers read
        const padding = sizeBlock.get("padding") ?? "";
        // (the default size centres → so does every size that leaves paddingY out, over its own height)
        if (sizes[rootName].controlPaddingY === "center")
          expect(sizes[size].controlPaddingY, row).toBe("center");
        if (s2ControlPaddingY(sizes[size]) !== undefined)
          expect(padding, row).toMatch(/^calc\(/);
        // (a `scaled` value is its device formula — `size.unit × n`; a number is its px)
        else
          expect(padding, row).toMatch(
            new RegExp(
              `(^| )${sizes[size].paddingY}px|size-unit\\) \\* ${sizes[size].paddingY} / 1`,
            ),
          );
        compared += 1;
      }
      for (const prop of [kebab(key), `--${kebab(key)}`])
        if (rootBlock.has(prop)) {
          expect(unpinned(sizeBlock.get(prop)), `${row} → ${prop}`).toBe(
            unpinned(rootBlock.get(prop)),
          );
          compared += 1;
        }
    }
    expect(outcome.ok).toBeGreaterThan(300);
    expect(outcome.centring).toBeGreaterThan(0);
    // (a vacuous matrix would pass with no CSS value compared)
    expect(compared).toBeGreaterThan(20);
  });
});

describe("ADR-348 the fill keeps the length forms", () => {
  it("a size that leaves out a relative gap reads the default size's formula, touch branch included", () => {
    const rule = json(shadcn.Switch);
    expect(rule.sizes.M.gap).toBeDefined();
    delete rule.sizes.S.gap;
    const result = shadcnHydrate({ Switch: rule });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const sizes = result.set.table.Switch!.sizes as Record<string, any>;
    const ref = ruleSizeLengthRef(sizes.M, "gap");
    expect(ref).toBeDefined();
    expect(ruleSizeLengthRef(sizes.S, "gap")).toBe(ref);
    expect(ruleSizeLengthRefs(sizes.S)).toHaveProperty("gap");
    expect(sizes.S.gap).toBe(sizes.M.gap);
  });

  it("a relative form whose base the size leaves out reads the default size's base — and no base anywhere is refused, not thrown", () => {
    const rule = json(shadcn.Switch);
    delete rule.sizes.S.fontSize;
    const kept = shadcnHydrate({ Switch: rule });
    expect(kept.ok).toBe(true);
    if (kept.ok) {
      const sizes = kept.set.table.Switch!.sizes as Record<string, any>;
      // (S.gap is an `em` — its base is the default size's text step)
      const m = String(sizes.M.fontSize).slice(1, -1);
      expect(ruleSizeLengthRef(sizes.S, "gap")).toContain(m);
      expect(sizes.S.fontSize).toBe(sizes.M.fontSize);
    }
    const none = json(shadcn.Switch);
    for (const block of Object.values<any>(none.sizes)) delete block.fontSize;
    let result: ReturnType<typeof shadcnHydrate> | undefined;
    expect(() => (result = shadcnHydrate({ Switch: none }))).not.toThrow();
    expect(result!.ok).toBe(false);
    if (!result!.ok)
      expect(result!.rejections.some((r) => r.check === "V10")).toBe(true);
  });

  it("a stated 0 is the size's own", () => {
    const rule = json(shadcn.Switch);
    rule.sizes.S.gap = 0;
    const result = shadcnHydrate({ Switch: rule });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const sizes = result.set.table.Switch!.sizes as Record<string, any>;
    expect(sizes.S.gap).toBe(0);
    expect(ruleSizeLengthRef(sizes.S, "gap")).toBeUndefined();
  });
});

describe("ADR-348 a size that leaves paddingY out takes the default size's choice", () => {
  it("a centring stays the size's own whatever its place in the list (before: sizes after the default took its number)", () => {
    for (const size of ["XS", "L", "XL"]) {
      const rule = json(shadcn.Button);
      delete rule.sizes[size].paddingY;
      const result = shadcnHydrate({ Button: rule });
      expect(result.ok, size).toBe(true);
      if (!result.ok) continue;
      const sizes = result.set.table.Button!.sizes as Record<string, any>;
      expect(sizes[size].controlPaddingY, size).toBe("center");
      // (its own height — not the default size's 7)
      expect(sizes[size].paddingY, size).toBe(s2ControlPaddingY(sizes[size]));
      expect(sizes[size].paddingY, size).not.toBe(sizes.M.paddingY);
    }
  });

  it("a length is the default size's length", () => {
    const rule = json(shadcn.Badge);
    const root = table.Badge.defaultSize ?? "M";
    const [other] = Object.keys(rule.sizes).filter((name) => name !== root);
    rule.sizes[root].paddingY = 3;
    delete rule.sizes[other!].paddingY;
    const result = shadcnHydrate({ Badge: rule });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const sizes = result.set.table.Badge!.sizes as Record<string, any>;
    expect(sizes[other!].paddingY).toBe(3);
  });

  it("an inherited centring that this size's tokens cannot give is refused (V11)", () => {
    const rule = json(table.Input);
    rule.sizes.M.paddingY = "center";
    delete rule.sizes.L.paddingY;
    const tokens = json(SPECTRUM2_DESIGN_SYSTEM.tokens) as any;
    // (L's line is taller than L's control height)
    tokens.controlHeight.L = 10;
    const found = validateDesignSystem({
      id: "centring-l",
      name: "C",
      tokens,
      rules: { Input: rule },
    });
    expect(found.map((r) => `${r.check} ${r.path}`)).toContain(
      "V11 rules.Input.sizes.L.paddingY",
    );
  });
});

describe("ADR-348 a part block left out whole (StatusLight XL indicator)", () => {
  it("is the default size's on the table both consumers read", () => {
    const rule = json(table.StatusLight);
    expect(rule.sizes.M.indicator).toBeDefined();
    delete rule.sizes.XL.indicator;
    const result = hydrate({ StatusLight: rule });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const sizes = result.set.table.StatusLight!.sizes as Record<string, any>;
    expect(sizes.XL.indicator.dotSize).toBe(sizes.M.indicator.dotSize);
    expect(isFilledSizeKey(sizes.XL, "indicator")).toBe(true);
  });
});

describe("ADR-348 V10 · V11 judge the block the size will be", () => {
  const centred = (edit: (rule: any) => void) => {
    const rule = json(table.Input);
    rule.sizes.S.paddingY = "center";
    edit(rule);
    return validateDesignSystem({
      id: "centring",
      name: "C",
      tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
      rules: { Input: rule },
    });
  };

  it("accepts a centring whose font size the default size gives", () => {
    expect(centred((rule) => delete rule.sizes.S.fontSize)).toEqual([]);
  });

  it("refuses it when no size has the font size", () => {
    const found = centred((rule) => {
      for (const block of Object.values<any>(rule.sizes)) delete block.fontSize;
    });
    expect(found.map((r) => `${r.check} ${r.path}`)).toContain(
      "V10 rules.Input.sizes.S.paddingY",
    );
  });
});

describe("ADR-348 the default table's own omission", () => {
  it("the default table leaves no size out of a key its default size has (user decision 2: Accordion XL states text-xl)", () => {
    const left: string[] = [];
    const walk = (type: string, size: string, block: object, path = "") => {
      for (const [key, value] of Object.entries(block)) {
        if (isFilledSizeKey(block, key))
          left.push(`${type}.${size}.${path}${key}`);
        else if (
          typeof value === "object" &&
          value !== null &&
          !Array.isArray(value)
        )
          walk(type, size, value, `${path}${key}.`);
      }
    };
    for (const [type, rule] of Object.entries<any>(table))
      for (const [size, block] of Object.entries<any>(rule.sizes ?? {}))
        walk(type, size, block);
    expect(left).toEqual([]);
    // S2 Disclosure title: XL is title-xl — larger than L
    expect(table.Accordion.sizes.XL.fontSize).toBe("{typography.text-xl}");
    const sheet = designSystemGeneratedSheets(SPECTRUM2_DESIGN_SYSTEM).get(
      "Accordion",
    )!;
    expect(sizeDeclarations(sheet, "Accordion", "XL").get("font-size")).toBe(
      "var(--catalog-token-text-xl)",
    );
  });

  it("no sheet writes an empty declaration", () => {
    for (const [name, css] of designSystemGeneratedSheets(
      SPECTRUM2_DESIGN_SYSTEM,
    ))
      expect(css, name).not.toMatch(/^\s*[a-z-]+:\s*;/m);
  });
});
