/**
 * ADR-348 §3 — the copies of a rule value that other rule values already say.
 *
 * Four are written into the generated sheet (and read by the Canvas) from a value that has one source:
 *   A. a toggle's part paint (`partStateStyles[<root>].color` · `[<indicator>].background` · `.borderColor`)
 *      = the paint of its variants (the CSS does not write a toggle variant's fill and edge);
 *   B. `structure.stateStyles["--catalog-button-border-width"]` = the `borderWidth` tree without `forcedColors`;
 *   C. `structure.stateStyles.borderRadius.fieldButton` · `borderWidth.fieldButton` = `containerVariants["field-button"]`;
 *   D. `structure.stateStyles.paddingTop` · `paddingBottom` = the centring formula over each size's own
 *      height · font size · line height and B's border variable.
 *
 * The authoring form of a rule (the default table's source, a stored set) does not have them: the place
 * that builds the table (`defineRuleLengthForms`'s caller — the default table's end, `hydrate.ts`) derives
 * them once into the same objects both consumers read, at the key positions the sheet has always had. A
 * stored set that carries one is refused (V7) with the key to delete — the value is never compared again.
 */
import {
  controlPaddingCss,
  isCenteredControlSize,
} from "@composition/rendering";

import { connectSelector } from "../connection/webSelectors";

type Rec = Record<string, unknown>;
const isRec = (value: unknown): value is Rec =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const TOGGLES = ["Checkbox", "Radio", "Switch"];
const BUTTONS = ["Button", "LinkButton"];

/**
 * How the rule a copy is read from spells its part selectors: the installed implementation's (a
 * stored rule — the default), or as written here (the neutral table being built).
 */
type Spell = (neutral: string) => string;
export const NEUTRAL_SPELLING: Spell = (neutral) => neutral;

/** The toggle's label part and its indicator part (`catalogToggleIndicatorSelector` — same strings). */
export function toggleCopyParts(
  type: string,
  spell: Spell = connectSelector,
): {
  root: string;
  indicator: string;
} {
  const root = `& @${type}Button%`;
  const indicator = `${root} ${type === "Checkbox" ? "@.checkbox" : "@.indicator"}`;
  return { root: spell(root), indicator: spell(indicator) };
}

const STATE = ["structure", "stateStyles"] as const;
const BUTTON_COPIES: ReadonlyArray<readonly [readonly string[], string]> = [
  [
    [...STATE, "borderRadius", "fieldButton"],
    'containerVariants["field-button"]',
  ],
  [
    [...STATE, "borderWidth", "fieldButton"],
    'containerVariants["field-button"]',
  ],
  [
    [...STATE, "--catalog-button-border-width"],
    "structure.stateStyles.borderWidth",
  ],
  [[...STATE, "paddingTop"], "sizes (minHeight · fontSize · lineHeight)"],
  [[...STATE, "paddingBottom"], "sizes (minHeight · fontSize · lineHeight)"],
];

/** Every copy of a type: the path in the rule and the value it is derived from (for the refusal's hint). */
export function ruleCopyPaths(
  type: string,
  spell: Spell = connectSelector,
): ReadonlyArray<{ path: readonly string[]; source: string }> {
  if (TOGGLES.includes(type)) {
    const { root, indicator } = toggleCopyParts(type, spell);
    return [
      {
        path: ["partStateStyles", root, "color"],
        source: "variants.*.paint.color",
      },
      {
        path: ["partStateStyles", indicator, "background"],
        source: "variants.*.paint.backgroundColor",
      },
      {
        path: ["partStateStyles", indicator, "borderColor"],
        source: "variants.*.paint.borderColor",
      },
    ];
  }
  if (BUTTONS.includes(type))
    return BUTTON_COPIES.map(([path, source]) => ({ path, source }));
  return [];
}

export const hasRuleCopies = (type: string) => ruleCopyPaths(type).length > 0;

// ── the authoring form ───────────────────────────────────────────────────────────────────────────

function without(node: Rec, path: readonly string[]): Rec {
  const [key, ...rest] = path as [string, ...string[]];
  if (!(key in node)) return node;
  if (rest.length === 0) {
    const copy = { ...node };
    delete copy[key];
    return copy;
  }
  const child = node[key];
  if (!isRec(child)) return node;
  const next = without(child, rest);
  if (next === child) return node;
  const copy = { ...node };
  // (a part · a tree the copy was all of is gone with it — the table builds it again)
  if (rest.length === 1 && Object.keys(next).length === 0) delete copy[key];
  else copy[key] = next;
  return copy;
}

/**
 * The rule without its copies — a new object along the copies' paths, everything else shared (the size
 * blocks' getters stay). The rule itself when it has none.
 */
export function stripRuleCopies<T>(
  type: string,
  rule: T,
  spell: Spell = connectSelector,
): T {
  if (!isRec(rule)) return rule;
  let out: Rec = rule;
  for (const { path } of ruleCopyPaths(type, spell)) out = without(out, path);
  return out as T;
}

const at = (node: unknown, path: readonly string[]): unknown =>
  path.reduce<unknown>(
    (value, key) => (isRec(value) ? value[key] : undefined),
    node,
  );

/** The copies a stored rule carries: the key (rule path) and the value it is derived from. */
export function ruleCopyKeys(
  type: string,
  rule: unknown,
): Array<{ path: string; source: string }> {
  return ruleCopyPaths(type)
    .filter(({ path }) => at(rule, path) !== undefined)
    .map(({ path, source }) => ({ path: path.join("."), source }));
}

/** A toggle's part paint is derived from its variants — they must all say the same (the old V3 mirror). */
export function toggleVariantPaintIssues(
  type: string,
  rule: unknown,
): Array<{ path: string; property: string }> {
  if (!TOGGLES.includes(type) || !isRec(rule) || !isRec(rule.variants))
    return [];
  const variants = Object.entries(rule.variants).filter(([, v]) => isRec(v));
  const out: Array<{ path: string; property: string }> = [];
  for (const property of ["backgroundColor", "borderColor", "color"]) {
    const json = (variant: unknown) =>
      JSON.stringify(at(variant, ["paint", property]) ?? null);
    const first = variants[0] ? json(variants[0][1]) : undefined;
    for (const [name, variant] of variants)
      if (json(variant) !== first)
        out.push({ path: `variants.${name}.paint.${property}`, property });
  }
  return out;
}

// ── the runtime form ─────────────────────────────────────────────────────────────────────────────

type Place = { first?: true; before?: string; after?: string };

/** `obj` with `key` set: in place when it is there, else at `place` (the sheet's key order). */
function put(obj: Rec, key: string, value: unknown, place: Place = {}): Rec {
  const entries = Object.entries(obj);
  const at = entries.findIndex(([name]) => name === key);
  if (at >= 0) {
    entries[at] = [key, value];
    return Object.fromEntries(entries);
  }
  const anchor = place.before ?? place.after;
  const found = anchor ? entries.findIndex(([name]) => name === anchor) : -1;
  const index = place.first
    ? 0
    : found < 0
      ? entries.length
      : place.before
        ? found
        : found + 1;
  entries.splice(index, 0, [key, value]);
  return Object.fromEntries(entries);
}

const BORDER_CSS = "var(--catalog-button-border-width)";
const plainPx = (value: unknown) =>
  typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)
    ? `${value}px`
    : value;

function deriveToggle(type: string, rule: Rec, spell: Spell): Rec {
  const { root, indicator } = toggleCopyParts(type, spell);
  const paint = Object.values(isRec(rule.variants) ? rule.variants : {}).find(
    isRec,
  )?.paint;
  const [background, borderColor, color] = [
    at(paint, ["backgroundColor"]),
    at(paint, ["borderColor"]),
    at(paint, ["color"]),
  ];
  const parts: Rec = isRec(rule.partStateStyles) ? rule.partStateStyles : {};
  const rootPart = isRec(parts[root]) ? parts[root] : {};
  const indicatorPart = isRec(parts[indicator]) ? parts[indicator] : {};
  let next = parts;
  if (color !== undefined)
    next = put(next, root, { color, ...rootPart }, { first: true });
  if (background !== undefined || borderColor !== undefined)
    next = put(next, indicator, {
      ...(borderColor !== undefined ? { borderColor } : {}),
      ...(background !== undefined ? { background } : {}),
      ...indicatorPart,
    });
  return next === parts ? rule : { ...rule, partStateStyles: next };
}

function deriveButton(rule: Rec): Rec {
  const structure = rule.structure;
  if (!isRec(structure) || !isRec(structure.stateStyles)) return rule;
  let state: Rec = structure.stateStyles;
  // C — the field button's corner and edge, from the blocks the DOM and the Canvas both read
  const blocks = at(rule, ["containerVariants", "field-button"]);
  if (isRec(blocks)) {
    const radius: Rec = {};
    const width: Rec = {};
    for (const [size, block] of Object.entries(blocks)) {
      const styles = at(block, ["styles"]);
      const r = at(styles, ["border-radius"]);
      const w = at(styles, ["border-width"]);
      if (typeof r === "string") radius[size] = r;
      if (w !== undefined) width[size] = plainPx(w);
    }
    if (Object.keys(radius).length > 0)
      state = put(
        state,
        "borderRadius",
        {
          ...(isRec(state.borderRadius) ? state.borderRadius : {}),
          fieldButton: radius,
        },
        { first: true },
      );
    if (Object.keys(width).length > 0)
      state = put(state, "borderWidth", {
        ...put(
          isRec(state.borderWidth) ? state.borderWidth : {},
          "fieldButton",
          width,
          {
            before: "forcedColors",
          },
        ),
      });
  }
  // B — the border the padding formula reads: the width tree, not forced colors' edge
  if (isRec(state.borderWidth)) {
    const { forcedColors: _forced, ...tree } = state.borderWidth;
    state = put(state, "--catalog-button-border-width", tree, {
      before: "forcedColorAdjust",
    });
  }
  // D — the centring over each size's own line (a size that states an explicit padding has none)
  const sizes = rule.sizes;
  if (isRec(sizes)) {
    const names = Object.keys(sizes);
    const blocksOf = names.map((name) => sizes[name] as Rec);
    if (
      names.length > 0 &&
      blocksOf.every((block) => isRec(block) && isCenteredControlSize(block))
    ) {
      const css = (block: Rec) => controlPaddingCss(block as never, BORDER_CSS);
      const rootSize = String(rule.defaultSize ?? "M");
      const tree = {
        default: css((sizes[rootSize] ?? blocksOf[0]) as Rec),
        size: Object.fromEntries(
          names.map((name, i) => [name, css(blocksOf[i]!)]),
        ),
      };
      state = put(state, "paddingTop", tree, { after: "outlineColor" });
      state = put(state, "paddingBottom", tree, { after: "paddingTop" });
    }
  }
  return state === structure.stateStyles
    ? rule
    : { ...rule, structure: { ...structure, stateStyles: state } };
}

/**
 * Derive a type's copies into `rule` (in place — the table's own rule object, after its lengths are
 * defined and its control padding is stated). Idempotent: a copy that is there is rebuilt from its source.
 */
export function deriveRuleCopies(
  type: string,
  rule: Rec,
  spell: Spell = connectSelector,
): void {
  if (!hasRuleCopies(type)) return;
  const base = stripRuleCopies(type, rule, spell);
  const derived = TOGGLES.includes(type)
    ? deriveToggle(type, base, spell)
    : deriveButton(base);
  for (const key of Object.keys(derived))
    if (derived[key] !== rule[key]) rule[key] = derived[key];
}

/** The default table's copies, once its relative lengths are defined (the end of `componentRulesTable.ts`). */
export function deriveTableCopies(
  table: Record<string, unknown>,
  spell: Spell = connectSelector,
): void {
  for (const [type, rule] of Object.entries(table))
    if (isRec(rule)) deriveRuleCopies(type, rule, spell);
}
