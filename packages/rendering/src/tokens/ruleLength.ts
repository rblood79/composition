/**
 * ADR-295 Phase 3c-3 — the relative length forms of Decision 3 in a rule's size block.
 *
 * S2 writes a padding · gap in one of four forms, and two of them are relative: a control's
 * padding-inline is a ratio of its height (`edge-to-text` = height × 3/8, a Button's `pill` = height / 2)
 * and an icon-to-text · label-to-control gap a ratio of its font (`text-to-visual` = 6/14 em, touch 8/17 em;
 * `text-to-control` = 10/14 em). A rule size block declares them as forms — `ofHeight(3, 8)` ·
 * `em(6, 14, [8, 17])` — next to the size's height and font tokens.
 *
 * Each form becomes one length ref, `{length.<base token>*<a>/<b>[~<touch a>/<touch b>]}` (the base is the
 * block's own `{size.height.<S>}` · `{typography.text-<x>}`), and every consumer reads that one ref:
 * - the Canvas · the engine · the panels read the number in the installed maps (`resolveToken` — desktop
 *   for the Canvas, the touch set in the G2 harness's touch arm): `defineRuleLengthForms` turns the key
 *   into a getter, so the readers of a number stay as they are;
 * - the generated CSS and the DOM inline write the formula over the device variables (`ruleLengthCss`),
 *   so the touch set (× 1.25 height, 17 base font, the touch coefficient) reaches them;
 * - a library definition keeps the ref as a token use, so the resolver remembers where the number came
 *   from (`catalogResolvedTokenRef`) and the DOM can write the formula for a record still at it.
 */
import type { TokenRef } from "../types/token.types";
import { tokenToCSSLength, tokenToCSSVar } from "./tokenResolver";
import { withCatalogTokenVars } from "./catalogTokenVars";
import {
  type RuleLengthTerm,
  parseRuleLengthTerms,
  DEVICE_TOUCH_REF,
} from "./ruleLengthPx";
export {
  type RuleLengthTerm,
  parseRuleLengthTerms,
  DEVICE_TOUCH_REF,
  ruleLengthPx,
} from "./ruleLengthPx";

export type RuleLengthForm =
  | { readonly ofHeight: readonly [number, number] }
  | { readonly scaled: number }
  | { readonly center: { readonly height?: string; readonly font?: string } }
  | {
      readonly em: readonly [number, number];
      readonly touch?: { readonly em: readonly [number, number] };
    };

const FORM = Symbol("ruleLengthForm");
type MarkedForm = RuleLengthForm & { readonly [FORM]: true };

/**
 * A padding · gap of the size's control height × a / b (S2 `self(height)` ratios). Typed as the number
 * it reads as: `defineRuleLengthForms` replaces it with a getter before the table is read.
 */
export function ofHeight(a: number, b: number): number {
  return { ofHeight: [a, b], [FORM]: true } as MarkedForm as unknown as number;
}

/**
 * ADR-295 후속 — a fixed S2 sizing number (S2 `size(n)`, or a plain number on a sizing property: rem ×
 * `--s2-scale`) — desktop n px, touch n × 1.25. Its ref is `{length.size.unit*n/1}`. Typed as the number it
 * reads as.
 */
export function scaled(px: number): number {
  return { scaled: px, [FORM]: true } as MarkedForm as unknown as number;
}

/** The length ref of a fixed S2 sizing number (`scaled(n)` outside a size block — a part · selector style). */
export function scaledLengthRef(px: number): TokenRef {
  return `{length.size.unit*${px}/1}` as TokenRef;
}

/**
 * A padding · gap of the size's font × a / b (S2 `fontRelative(a, b)`); `touch` = the coefficient S2's
 * `touch:` condition writes instead (`text-to-visual` 6/14 → 8/17). Typed as the number it reads as.
 */
export function em(a: number, b: number, touch?: [number, number]): number {
  return {
    em: [a, b],
    ...(touch ? { touch: { em: touch } } : {}),
    [FORM]: true,
  } as MarkedForm as unknown as number;
}

/**
 * A gap that centres a line in a control height (S2 `centerPadding(height)` = (height − 1lh) / 2): a field's
 * label-to-control gap (`--field-gap` = `centerPadding('var(--field-height)')`). `height` = the size whose
 * `{size.height.<S>}` is the base (a field root has no height token of its own), else the block's height ·
 * minHeight token. The line is `font`'s line (`text-sm` → `{typography.text-sm--line-height}` — a field root
 * whose own font is not the S2 field font of its size), else the block's line-height token, else its font's
 * line. Typed as the number it reads as.
 */
export function centerPadding(height?: string, font?: string): number {
  return {
    center: { ...(height ? { height } : {}), ...(font ? { font } : {}) },
    [FORM]: true,
  } as MarkedForm as unknown as number;
}

function isForm(value: unknown): value is MarkedForm {
  return typeof value === "object" && value !== null && FORM in value;
}

const HEIGHT_REF = /^\{size\.height\.[A-Z]+\}$/;
const FONT_REF = /^\{typography\.text-[a-z0-9]+(?:-[a-z0-9]+)*\}$/;
const LINE_REF = /^\{typography\.text-[a-z0-9]+--line-height\}$/;

/** The length ref of a form in a size block (its base = the block's height · font token). */
export function ruleLengthRef(
  form: RuleLengthForm,
  block: Readonly<Record<string, unknown>>,
): TokenRef {
  const ratio = (pair: readonly [number, number]) => `${pair[0]}/${pair[1]}`;
  if ("scaled" in form) return scaledLengthRef(form.scaled);
  if ("center" in form) {
    const height = form.center.height
      ? `{size.height.${form.center.height}}`
      : ([block.height, block.minHeight].find(
          (value) => typeof value === "string" && HEIGHT_REF.test(value),
        ) as string | undefined);
    const line = form.center.font
      ? `{typography.${form.center.font}--line-height}`
      : typeof block.lineHeight === "string" && LINE_REF.test(block.lineHeight)
        ? block.lineHeight
        : typeof block.fontSize === "string" && FONT_REF.test(block.fontSize)
          ? `${block.fontSize.slice(0, -1)}--line-height}`
          : undefined;
    if (!height || !HEIGHT_REF.test(height) || !line)
      throw new Error(
        `ADR-295 centerPadding needs a {size.height.<S>} base and a {typography.text-<x>} line in its size block`,
      );
    return `{length.${height.slice(1, -1)}*1/2+${line.slice(1, -1)}*-1/2}` as TokenRef;
  }
  if ("ofHeight" in form) {
    const base = [block.height, block.minHeight].find(
      (value) => typeof value === "string" && HEIGHT_REF.test(value),
    ) as string | undefined;
    if (!base)
      throw new Error(
        `ADR-295 ofHeight needs a {size.height.<S>} height or minHeight in its size block`,
      );
    return `{length.${base.slice(1, -1)}*${ratio(form.ofHeight)}}` as TokenRef;
  }
  const font = block.fontSize;
  if (typeof font !== "string" || !FONT_REF.test(font))
    throw new Error(
      `ADR-295 em needs a {typography.text-<x>} fontSize in its size block`,
    );
  const touch = form.touch ? `~${ratio(form.touch.em)}` : "";
  return `{length.${font.slice(1, -1)}*${ratio(form.em)}${touch}}` as TokenRef;
}

/**
 * A one-term length ref (`{length.<base>*<a>/<b>[~<c>/<d>][±<px>]}` — a rule's relative padding · gap) → its
 * parts, else `undefined` (several terms: `parseRuleLengthTerms`).
 */
export function parseRuleLengthRef(
  ref: string,
): (RuleLengthTerm & { add: number }) | undefined {
  const parsed = parseRuleLengthTerms(ref);
  return parsed?.terms.length === 1
    ? { ...parsed.terms[0]!, add: parsed.add }
    : undefined;
}

/**
 * The CSS of a length ref over the device variables: `calc(<base> * a / b [± px])`, with a touch coefficient
 * `calc(<base> * (a / b + (c / d − a / b) × touch flag) [± px])` (`--catalog-token-size-device-touch`); several
 * terms are summed (`calc(<term> + <term> …)`). A font's line base (`{typography.<x>--line-height}` — unitless
 * in CSS) is that font × the line ratio.
 */
export function ruleLengthCss(ref: string): string | undefined {
  const parsed = parseRuleLengthTerms(ref);
  if (!parsed) return undefined;
  const term = (part: RuleLengthTerm) => {
    const base = withCatalogTokenVars(tokenToCSSLength(part.base));
    return part.touch
      ? `${base} * (${part.ratioText} + (${part.touch.ratioText} - ${part.ratioText}) * ${tokenToCSSVar(DEVICE_TOUCH_REF)})`
      : `${base} * ${part.ratioText}`;
  };
  const add =
    parsed.add === 0
      ? ""
      : ` ${parsed.add < 0 ? "-" : "+"} ${Math.abs(parsed.add)}px`;
  return `calc(${parsed.terms.map(term).join(" + ")}${add})`;
}

/**
 * A component's pin of a relative padding · gap (`--catalog-token-button-padding-x-M`):
 * no sheet declares it (the builder document no longer loads the generated sheets — ADR-305), so the Preview · Publish read the form's formula behind it (`var(<pin>, <formula>)`).
 */
export function lengthPinVar(
  component: string,
  key: string,
  size: string,
): string {
  const kebab = (name: string) =>
    name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  return `--catalog-token-${kebab(component)}-${kebab(key)}-${size}`;
}

const LENGTH_REFS = new WeakMap<object, Record<string, TokenRef>>();

/** The length ref a size block's key reads (`undefined` = a literal · token · no form). */
export function ruleSizeLengthRef(
  block: object,
  key: string,
): TokenRef | undefined {
  return LENGTH_REFS.get(block)?.[key];
}

/** All length refs of a size block (carried onto a copy — the CSS generator's `SizeSpec`). */
export function ruleSizeLengthRefs(
  block: object,
): Readonly<Record<string, TokenRef>> | undefined {
  return LENGTH_REFS.get(block);
}

/** The keys a form reads its base token from (`ruleLengthRef`). */
const BASE_KEYS = ["height", "minHeight", "fontSize", "lineHeight"] as const;

/** `block` with the base keys it leaves out taken from `behind` (the default size) — a view, not a copy of values. */
function withBases(
  block: Record<string, unknown>,
  behind: object,
): Record<string, unknown> {
  const from = behind as Record<string, unknown>;
  const view: Record<string, unknown> = { ...block };
  for (const key of BASE_KEYS)
    if (!(key in view) && key in from) view[key] = from[key];
  return view;
}

/** The keys a size block was given from the rule's default size (ADR-348 — `fillRuleSizeOmissions`). */
const FILLED = new WeakMap<object, Map<string, object>>();

/**
 * ADR-359 — what is recorded of a size block, carried onto a copy that spells the rule otherwise
 * (`connectRules`): its length refs and the keys it reads from the default size.
 */
export function carryRuleSizeRecords(from: object, to: object): void {
  const refs = LENGTH_REFS.get(from);
  if (refs) LENGTH_REFS.set(to, refs);
  const filled = FILLED.get(from);
  if (filled) FILLED.set(to, filled);
}

/** True when `key` of `block` is not the author's own — it reads the rule's default size (ADR-348). */
export function isFilledSizeKey(block: object, key: string): boolean {
  return FILLED.get(block)?.has(key) ?? false;
}

const isPlainBlock = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  !isForm(value);

/** The rule's default size — the size a size left out of a key reads it from (`defaultSize`, else M). */
const defaultSizeOf = (rule: { defaultSize?: string }) =>
  rule.defaultSize ?? "M";

/**
 * ADR-348 — a size block that leaves out a key the rule's default size has reads the default size's value
 * (the cascade the generated sheet writes: the root block holds the default size, a size block overrides
 * it). The same block object gets a getter, so every reader of the table (a direct `sizes[S].gap`, the
 * CSS generator, the Canvas resolvers) reads it, and the default size's length ref carries over (the
 * formula stays the default size's — a size does not rescale an inherited `em`). A key the block states
 * (0 included) is its own. A part block (`indicator`) left out whole is the default's; a part block
 * stated in part is filled the same way inside. A block shared by two rules whose default sizes differ
 * and that is missing the same key throws — one block, one source.
 */
function fillOmissions(root: object, block: object): void {
  const from = root as Record<string, unknown>;
  const into = block as Record<string, unknown>;
  for (const key of Object.keys(from)) {
    if (key === "controlPaddingY") continue;
    const filled = FILLED.get(block)?.get(key);
    if (Object.prototype.hasOwnProperty.call(into, key)) {
      if (filled !== undefined && filled !== root)
        throw new Error(
          `ADR-348 a size block shared by two rules is left out of "${key}" while their default sizes differ`,
        );
      if (
        filled === undefined &&
        isPlainBlock(into[key]) &&
        isPlainBlock(from[key])
      )
        fillOmissions(from[key] as object, into[key] as object);
      continue;
    }
    Object.defineProperty(into, key, {
      enumerable: true,
      configurable: true,
      get: () => from[key],
    });
    const marks = FILLED.get(block) ?? new Map<string, object>();
    marks.set(key, root);
    FILLED.set(block, marks);
    const ref = LENGTH_REFS.get(root)?.[key];
    if (ref) LENGTH_REFS.set(block, { ...LENGTH_REFS.get(block), [key]: ref });
  }
}

/**
 * The size blocks' forms → getters reading the installed maps (`resolve` = `resolveToken`), then the keys
 * a size leaves out → the rule's default size's (ADR-348). Run once on the rule table after it is built
 * (the default table) and on a set's replaced rules (`hydrateDesignSystem`); a block shared by several
 * rules is converted once.
 *
 * Order, so a form's base is the one the block really has: (1) the default size's forms are converted
 * against its own keys, (2) every other size's forms against its own keys with the default size's behind
 * them — a form on a size that leaves out `fontSize` reads the default size's text step — (3) the keys a
 * size left out are given getters (the forms are refs by then, and a given key keeps the default size's
 * ref).
 */
export function defineRuleLengthForms(
  rules: Readonly<
    Record<
      string,
      {
        sizes?: Readonly<Record<string, object>>;
        densities?: Readonly<Record<string, object>>;
        defaultSize?: string;
      }
    >
  >,
  resolve: (ref: TokenRef) => unknown,
): void {
  const blocks = (block: object): object[] => [
    block,
    // (ADR-295 후속: a nested part block — `indicator: { dotSize: scaled(8) }` — reads its own forms.)
    ...Object.values(block).filter(
      (value): value is object =>
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value) &&
        !isForm(value),
    ),
  ];
  const convert = (block: object, behind?: object): void => {
    const record = block as Record<string, unknown>;
    // (the keys a form reads its base from — the block's own, else the default size's)
    const view = behind ? withBases(record, behind) : record;
    for (const [key, value] of Object.entries(record)) {
      if (!isForm(value)) continue;
      const ref = ruleLengthRef(value, view);
      LENGTH_REFS.set(block, { ...LENGTH_REFS.get(block), [key]: ref });
      Object.defineProperty(record, key, {
        enumerable: true,
        configurable: true,
        get: () => {
          const px = resolve(ref);
          return typeof px === "number" ? px : 0;
        },
      });
    }
  };
  for (const rule of Object.values(rules)) {
    const sizes = rule.sizes ?? {};
    const name = defaultSizeOf(rule);
    const root = sizes[name];
    if (root) blocks(root).forEach((block) => convert(block));
    for (const [other, block] of Object.entries(sizes))
      if (other !== name) {
        const [top, ...nested] = blocks(block);
        convert(top!, root);
        nested.forEach((part) => convert(part));
      }
    // (ADR-295 후속: a density block's S2 minimum — `scaled(n)`.)
    for (const block of Object.values(rule.densities ?? {}))
      blocks(block).forEach((part) => convert(part));
    if (root)
      for (const [other, block] of Object.entries(sizes))
        if (other !== name) fillOmissions(root, block);
  }
}
