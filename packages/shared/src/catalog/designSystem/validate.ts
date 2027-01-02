/**
 * ADR-345 §4 — `validateDesignSystem`: a stored design system set (JSON) → the reasons it is refused.
 * Allowlist, not denylist: a key the default table never uses at that place, a value outside the closed
 * grammar, a token name no table has — each is refused. Which table: the one of the document contract
 * version (`contract.ts` — ADR-359); `designSystemConnectionIssues` asks the same of this build's own.
 *
 * This module judges without the CSS generator (Preview · Publish may import it — breakdown §4.2 「검사
 * 시점」). The checks that generate (V12 — every target · size · state's output) and that read every
 * color model's palette (V5 — contrast) live with the generator (Phase 2 · 2b).
 *
 * The same judgement serves the gates: the default set's own replaceable rules pass every check here
 * (`adr345Validate.test.ts`), and V1 · V3 · V9 read the functions the static gates read.
 */
import { ruleCopyKeys, toggleVariantPaintIssues } from "../rule/ruleCopies";
import {
  parseRuleLengthTerms,
  ruleLengthRef,
  s2ControlPaddingY,
  type RuleLengthForm,
} from "@composition/rendering";
import {
  candidateTokenResolver,
  type CandidateTokenResolver,
} from "./candidateTokens";
import { ruleConditionIssues } from "./conditionConsumers";
import { ruleForegroundIssues } from "./contrastPairs";
import {
  DEFAULT_DESIGN_SYSTEM_ID,
  DESIGN_SYSTEM_ID_PATTERN,
} from "./defaultId";
import {
  runningDesignSystemContract,
  storedDesignSystemContract,
  type DesignSystemContract,
} from "./contract";
import { requireWholeDefaultRuleTable } from "./defaultRuleTableSource";
import type { DesignSystemTokens } from "./types";

export type DesignSystemCheck =
  | "shape"
  | "V1"
  | "V2"
  | "V3"
  | "V4"
  | "V5"
  | "V6"
  | "V7"
  | "V8"
  | "V9"
  | "V10"
  | "V11"
  | "V12";

export interface DesignSystemRejection {
  readonly check: DesignSystemCheck;
  /** Where in the stored form (`rules.Button.sizes.M.paddingX` · `tokens.radius.md`). */
  readonly path: string;
  readonly message: string;
}

type Json = Readonly<Record<string, unknown>>;
const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// ── the rule shape — keys the default table uses, by place ────────────────────────────────────────

/** Places whose keys are names (a variant · a size · a language · a data attribute and its value). */
const NAME_MAPS: ReadonlySet<string> = new Set([
  "variants",
  "sizes",
  "densities",
  "localeTypography",
  "containerVariants",
  "containerVariants.*",
  "fillStyleValues",
]);
/** A selector key (`& .x` · `.react-aria-X` · `[data-x]` · `:hover`) — a shape a set may not add (V7). */
const isSelectorKey = (key: string) => /[&.[\]:>\s]/.test(key);
/** The condition trees — their keys are the condition vocabulary (V3), their leaves values. */
const isTreePlace = (place: string) =>
  /^variants\.\*\.paint\.[^.]+$/.test(place) ||
  /^structure\.stateStyles\.[^.]+$/.test(place) ||
  /^partStateStyles\.<selector>\.[^.]+$/.test(place);

const child = (place: string, key: string) =>
  NAME_MAPS.has(place)
    ? `${place}.*`
    : isSelectorKey(key)
      ? `${place}.<selector>`
      : place
        ? `${place}.${key}`
        : key;

interface RuleShape {
  /** Every place of the default table (any type). */
  readonly places: ReadonlySet<string>;
  /** Per type, the selector keys at each place (`<place>|<selector>`). */
  readonly selectors: ReadonlyMap<string, ReadonlySet<string>>;
  /** The token ref heads the default table reads (`color` · `spacing` · `size.height` …). */
  readonly refHeads: ReadonlySet<string>;
  /** Every token ref the default table reads — a name outside the token maps (`{focus.ring.default}`). */
  readonly refs: ReadonlySet<string>;
}

const TOKEN_REF = /\{([a-z][a-z0-9-]*)\.([^{}]+)\}/g;
const refHead = (category: string, name: string) =>
  category === "size" || category === "border" || category === "typography"
    ? `${category}.${name.split(/[.-]/)[0]}`
    : category;

const shapes = new WeakMap<DesignSystemContract, RuleShape>();
function ruleShape(contract: DesignSystemContract): RuleShape {
  const known = shapes.get(contract);
  if (known) return known;
  const places = new Set<string>();
  const selectors = new Map<string, Set<string>>();
  const refHeads = new Set<string>();
  const refs = new Set<string>();
  const strings = (value: string) => {
    for (const match of value.matchAll(TOKEN_REF)) {
      refHeads.add(refHead(match[1]!, match[2]!));
      refs.add(match[0]);
    }
  };
  const walk = (type: string, value: unknown, place: string): void => {
    if (typeof value === "string") {
      // (a selector in a value place — `nested[].selector` — is a target like a selector key)
      if (place.endsWith(".selector")) {
        const set = selectors.get(type) ?? new Set<string>();
        set.add(`${place}|${value}`);
        selectors.set(type, set);
      }
      return strings(value);
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(type, item, `${place}.[]`);
      return;
    }
    if (!isRecord(value)) return;
    if (isTreePlace(place)) return treeStrings(value, strings);
    for (const key of Object.keys(value)) {
      const next = child(place, key);
      places.add(next);
      if (next.endsWith(".<selector>") || (!place && isSelectorKey(key))) {
        const set = selectors.get(type) ?? new Set<string>();
        set.add(`${place}|${key}`);
        selectors.set(type, set);
      }
      walk(type, value[key], next);
    }
  };
  for (const [type, rule] of Object.entries(contract.table))
    walk(type, rule, "");
  const shape = { places, selectors, refHeads, refs };
  shapes.set(contract, shape);
  return shape;
}

function treeStrings(tree: unknown, visit: (value: string) => void): void {
  if (typeof tree === "string") return visit(tree);
  if (Array.isArray(tree))
    return tree.forEach((item) => treeStrings(item, visit));
  if (isRecord(tree))
    for (const value of Object.values(tree)) treeStrings(value, visit);
}

// ── values ───────────────────────────────────────────────────────────────────────────────────────

const COLOR_LITERAL =
  /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/;
/** Outside a token ref, none of these may appear in a value written into a sheet (V7 · R4). */
const FORBIDDEN_TEXT = /[;@\\<>{}"'`]|url\(|expression\(|\/\*|\*\//i;

function tokenNameExists(
  category: string,
  name: string,
  contract: DesignSystemContract,
): boolean {
  if (category === "length") {
    const parsed = parseRuleLengthTerms(`{length.${name}}`);
    return (
      parsed !== undefined &&
      parsed.terms.every((term) => {
        const base = term.base.match(/^\{([a-z]+)\.(.+)\}$/);
        return base ? tokenNameExists(base[1]!, base[2]!, contract) : false;
      })
    );
  }
  return (
    Object.hasOwn(contract.tokenNames, category) &&
    contract.tokenNames[category]!.includes(name)
  );
}

/**
 * A changed string value (an unchanged one is the default set's own — never refused): the closed grammar,
 * no color literal, every token ref naming a token.
 */
function checkValue(
  value: string,
  path: string,
  out: DesignSystemRejection[],
  contract: DesignSystemContract,
): void {
  if (COLOR_LITERAL.test(value))
    out.push({
      check: "V4",
      path,
      message: `a color literal — use a {color.*} token (${value})`,
    });
  if (FORBIDDEN_TEXT.test(value.replace(TOKEN_REF, "")))
    out.push({
      check: "V7",
      path,
      message: `outside the value grammar (${value})`,
    });
  const heads = ruleShape(contract).refHeads;
  for (const match of value.matchAll(TOKEN_REF)) {
    const [ref, category, name] = match as unknown as [string, string, string];
    if (
      !tokenNameExists(category, name, contract) &&
      !ruleShape(contract).refs.has(ref)
    )
      out.push({ check: "V2", path, message: `${ref} names no token` });
    else if (!heads.has(refHead(category, name)))
      out.push({
        check: "V11",
        path,
        message: `${ref} is outside the token dependency table`,
      });
  }
}

// ── relative lengths ($length — V10) ─────────────────────────────────────────────────────────────

const finitePair = (pair: unknown) =>
  Array.isArray(pair) &&
  pair.length === 2 &&
  pair.every((n) => typeof n === "number" && Number.isFinite(n)) &&
  pair[1] !== 0;

function lengthFormProblem(form: unknown): string | undefined {
  if (!isRecord(form)) return "not a length form";
  const keys = Object.keys(form);
  if ("ofHeight" in form)
    return keys.length === 1 && finitePair(form.ofHeight)
      ? undefined
      : "ofHeight takes [a, b]";
  if ("scaled" in form)
    return keys.length === 1 &&
      typeof form.scaled === "number" &&
      Number.isFinite(form.scaled)
      ? undefined
      : "scaled takes a number";
  if ("em" in form) {
    if (!finitePair(form.em)) return "em takes [a, b]";
    if (keys.some((key) => key !== "em" && key !== "touch"))
      return "em takes em · touch only";
    if (
      form.touch !== undefined &&
      !(isRecord(form.touch) && finitePair(form.touch.em))
    )
      return "em's touch takes { em: [a, b] }";
    return undefined;
  }
  if ("center" in form) {
    const center = form.center;
    if (keys.length !== 1 || !isRecord(center))
      return "center takes { height?, font? }";
    const ok =
      Object.keys(center).every((key) => key === "height" || key === "font") &&
      (center.height === undefined ||
        (typeof center.height === "string" &&
          /^[A-Z]{1,3}$/.test(center.height))) &&
      (center.font === undefined ||
        (typeof center.font === "string" &&
          /^text-[a-z0-9-]+$/.test(center.font)));
    return ok ? undefined : "center takes a size name and a text step";
  }
  return "not one of ofHeight · scaled · em · center";
}

/** A size · density block (or a part block in it) — the only place a `$length` stands (V10). */
const isLengthBlock = (place: string) =>
  /^(sizes|densities)\.\*(\.[^.]+)?$/.test(place);

// ── the walk ─────────────────────────────────────────────────────────────────────────────────────

function walkRule(
  type: string,
  value: unknown,
  base: unknown,
  place: string,
  path: string,
  out: DesignSystemRejection[],
  contract: DesignSystemContract,
): void {
  if (typeof value === "string") {
    if (value === base) return;
    if (place.endsWith(".selector")) {
      if (!ruleShape(contract).selectors.get(type)?.has(`${place}|${value}`))
        out.push({
          check: "V7",
          path,
          message: `a selector the default ${type} does not have — a set may change values, not add targets`,
        });
      return;
    }
    return checkValue(value, path, out, contract);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      out.push({ check: "V8", path, message: "not a finite number" });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      walkRule(
        type,
        item,
        Array.isArray(base) ? base[index] : undefined,
        `${place}.[]`,
        `${path}[${index}]`,
        out,
        contract,
      ),
    );
    return;
  }
  if (!isRecord(value)) return;
  if ("$length" in value) {
    const parentPlace = place.slice(0, place.lastIndexOf("."));
    if (!isLengthBlock(parentPlace) || Object.keys(value).length !== 1) {
      out.push({
        check: "V10",
        path,
        message: "a relative length stands only in a size · density block",
      });
      return;
    }
    const problem = lengthFormProblem(value.$length);
    if (problem) out.push({ check: "V10", path, message: problem });
    return;
  }
  if (isTreePlace(place)) return walkTree(value, base, path, out, contract);
  const { places, selectors } = ruleShape(contract);
  const baseRecord = isRecord(base) ? base : undefined;
  for (const [key, item] of Object.entries(value)) {
    const next = child(place, key);
    const at = `${path}.${key}`;
    if (next.endsWith(".<selector>") || (!place && isSelectorKey(key))) {
      if (!selectors.get(type)?.has(`${place}|${key}`)) {
        out.push({
          check: "V7",
          path: at,
          message: `a selector the default ${type} does not have — a set may change values, not add targets`,
        });
        continue;
      }
    } else if (!places.has(next)) {
      out.push({
        check: "V7",
        path: at,
        message: "a key the rule shape does not have",
      });
      continue;
    }
    walkRule(type, item, baseRecord?.[key], next, at, out, contract);
  }
  // (a size block's own forms are judged with the default size behind them — `checkSizeLengthBases`)
  if (isLengthBlock(place) && !/^sizes\.\*$/.test(place)) {
    // (a $length's base tokens are its own block's — `ruleLengthRef` judges the form against the block)
    for (const [key, item] of Object.entries(value))
      if (
        isRecord(item) &&
        "$length" in item &&
        !lengthFormProblem(item.$length)
      )
        try {
          ruleLengthRef(item.$length as RuleLengthForm, value);
        } catch (error) {
          out.push({
            check: "V10",
            path: `${path}.${key}`,
            message: (error as Error).message,
          });
        }
  }
}

// ── size blocks left out of a key (ADR-348) ──────────────────────────────────────────────────────

/**
 * The block a size really is once the rule's default size is behind it (`defineRuleLengthForms` — a key
 * left out reads the default size's). `paddingY` is the block's own: a centring is judged on the block
 * that states it. The default size itself, and a rule with none, are the block as written.
 */
function withDefaultSize(rule: Json, name: string, block: Json): Json {
  const sizes = isRecord(rule.sizes) ? rule.sizes : {};
  const root =
    sizes[typeof rule.defaultSize === "string" ? rule.defaultSize : "M"];
  if (!isRecord(root) || root === block) return block;
  const { paddingY: _paddingY, controlPaddingY: _state, ...inherited } = root;
  return { ...inherited, ...block };
}

/**
 * V10 — a relative length (`ofHeight` · `em` · `center`) of a size block reads its base token from the
 * block, else from the rule's default size. Neither has it = refused here, so `defineRuleLengthForms`
 * (which throws on it) never meets it.
 */
function checkSizeLengthBases(
  type: string,
  rule: Json,
  out: DesignSystemRejection[],
): void {
  if (!isRecord(rule.sizes)) return;
  for (const [name, block] of Object.entries(rule.sizes)) {
    if (!isRecord(block)) continue;
    const effective = withDefaultSize(rule, name, block);
    for (const [key, item] of Object.entries(block))
      if (
        isRecord(item) &&
        "$length" in item &&
        !lengthFormProblem(item.$length)
      )
        try {
          ruleLengthRef(item.$length as RuleLengthForm, effective);
        } catch (error) {
          out.push({
            check: "V10",
            path: `rules.${type}.sizes.${name}.${key}`,
            message: (error as Error).message,
          });
        }
  }
}

// ── glyph colors (V5 — the part that needs no palette) ───────────────────────────────────────────

/**
 * ADR-348 — an active glyph color must be a `{color.*}` token: the contrast pairs name roles, so a
 * `transparent` · `currentColor` · named color would pass V5 unjudged (the palette part of V5 —
 * `contrastChecks.ts` — judges the tokens).
 */
function checkForeground(
  type: string,
  rule: Json,
  out: DesignSystemRejection[],
): void {
  try {
    for (const issue of ruleForegroundIssues(rule as never))
      out.push({
        check: "V5",
        path: `rules.${type}.variants.${issue.variant}.paint.color`,
        message: `${issue.value} is no {color.*} token — a glyph color names its role so the contrast can be judged (${issue.state})`,
      });
  } catch {
    // (a malformed tree is refused by the walk — V3 · V7)
  }
}

// ── control padding (§3.1 — V10 · V11 · V12) ─────────────────────────────────────────────────────

const CONTROL_HEIGHT = /^\{size\.height\.[A-Z]+\}$/;

/**
 * A replaced rule's size blocks in the control shape (`minHeight` a `{size.height.*}` token with a token
 * font size and line height — `s2ControlPaddingY`'s own test): `paddingY` is `"center"` or a length (0
 * included) — a missing one is read as 0 by the Canvas and as the centring by the CSS (V12). `"center"`
 * needs the shape (V10) and, in the set's own tokens, a finite padding ≥ 0 (V11).
 */
function checkControlPadding(
  type: string,
  rule: Json,
  read: () => CandidateTokenResolver | undefined,
  out: DesignSystemRejection[],
): void {
  // (`"center"` is a size block's paddingY only — anywhere else a consumer would take the string)
  const misplaced = (value: unknown, path: string): void => {
    if (!isRecord(value)) return;
    for (const [key, item] of Object.entries(value)) {
      if (key === "paddingY" && item === "center")
        out.push({
          check: "V10",
          path: `${path}.${key}`,
          message: "center stands only as a size block's paddingY",
        });
      misplaced(item, `${path}.${key}`);
    }
  };
  for (const [key, item] of Object.entries(rule))
    if (key === "sizes" && isRecord(item))
      for (const [name, block] of Object.entries(item)) {
        if (!isRecord(block)) continue;
        for (const [k, v] of Object.entries(block))
          misplaced(v, `rules.${type}.sizes.${name}.${k}`);
      }
    else misplaced({ [key]: item }, `rules.${type}`);
  if (!isRecord(rule.sizes)) return;
  for (const [name, block] of Object.entries(rule.sizes)) {
    if (!isRecord(block)) continue;
    const path = `rules.${type}.sizes.${name}.paddingY`;
    // (ADR-348 — a size left out of a key reads the rule's default size: judge the block it will be)
    const effective = withDefaultSize(rule, name, block);
    const shape =
      typeof effective.minHeight === "string" &&
      CONTROL_HEIGHT.test(effective.minHeight) &&
      typeof effective.fontSize === "string" &&
      typeof effective.lineHeight === "string";
    // (ADR-348 — a size that leaves paddingY out takes the default size's choice: a centring is the
    //  size's own, over its own height — judged here when the block has the control shape)
    const root = isRecord(rule.sizes)
      ? rule.sizes[
          typeof rule.defaultSize === "string" ? rule.defaultSize : "M"
        ]
      : undefined;
    const inherited =
      block.paddingY === undefined &&
      isRecord(root) &&
      root !== block &&
      root.paddingY === "center" &&
      shape;
    if (block.paddingY === "center" || inherited) {
      if (!shape) {
        out.push({
          check: "V10",
          path,
          message:
            "center needs the control shape — minHeight {size.height.*} with a token font size and line height",
        });
        continue;
      }
      const resolve = read();
      if (!resolve) continue;
      const px = s2ControlPaddingY(
        { ...effective, controlPaddingY: "center" },
        resolve,
      );
      if (px === undefined || !Number.isFinite(px) || px < 0)
        out.push({
          check: "V11",
          path,
          message: `center gives ${px} with this set's tokens — the line is taller than the control`,
        });
    }
  }
}

const BRANCH_NAME = /^[A-Za-z0-9_-]+$/;
/** A leaf object of a tree (a paint gradient `[{ to, stops }]`) — its strings are values. */
function walkLeaf(
  value: unknown,
  base: unknown,
  path: string,
  out: DesignSystemRejection[],
  contract: DesignSystemContract,
): void {
  if (typeof value === "string") {
    if (value !== base) checkValue(value, path, out, contract);
    return;
  }
  if (Array.isArray(value))
    return value.forEach((item, index) =>
      walkLeaf(
        item,
        Array.isArray(base) ? base[index] : undefined,
        `${path}[${index}]`,
        out,
        contract,
      ),
    );
  if (isRecord(value))
    for (const [key, item] of Object.entries(value))
      walkLeaf(
        item,
        isRecord(base) ? base[key] : undefined,
        `${path}.${key}`,
        out,
        contract,
      );
}

function walkTree(
  tree: unknown,
  base: unknown,
  path: string,
  out: DesignSystemRejection[],
  contract: DesignSystemContract,
): void {
  if (typeof tree === "string") {
    if (tree !== base) checkValue(tree, path, out, contract);
    return;
  }
  if (typeof tree === "number" || typeof tree === "boolean" || tree === null)
    return;
  if (Array.isArray(tree)) return walkLeaf(tree, base, path, out, contract);
  if (!isRecord(tree)) return;
  const baseRecord = isRecord(base) ? base : undefined;
  for (const [key, branch] of Object.entries(tree)) {
    const at = `${path}.${key}`;
    const byValue = contract.valueConditions.includes(key);
    if (
      !byValue &&
      key !== "default" &&
      key !== "domOnly" &&
      !contract.conditions.includes(key)
    ) {
      out.push({ check: "V3", path: at, message: `${key} is no condition` });
      continue;
    }
    if (key === "domOnly") {
      if (!sameJson(branch, baseRecord?.domOnly))
        out.push({
          check: "V7",
          path: at,
          message: "a raw selector branch — the default table's only",
        });
      continue;
    }
    if (byValue) {
      if (!isRecord(branch)) {
        out.push({
          check: "V3",
          path: at,
          message: `${key} takes a branch per value`,
        });
        continue;
      }
      const baseBranch = isRecord(baseRecord?.[key])
        ? baseRecord[key]
        : undefined;
      for (const [name, sub] of Object.entries(branch)) {
        if (!BRANCH_NAME.test(name))
          out.push({
            check: "V7",
            path: `${at}.${name}`,
            message: "a branch name outside [A-Za-z0-9_-]",
          });
        walkTree(sub, baseBranch?.[name], `${at}.${name}`, out, contract);
      }
      continue;
    }
    walkTree(branch, baseRecord?.[key], at, out, contract);
  }
}

// ── D1 · D2 (V6) · roots (V9) ────────────────────────────────────────────────────────────────────

const keySet = (value: unknown) =>
  isRecord(value) ? [...Object.keys(value)].sort().join(",") : "";
const sameJson = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function checkD1D2(
  type: string,
  rule: Json,
  base: Json,
  out: DesignSystemRejection[],
): void {
  const at = `rules.${type}`;
  for (const key of ["defaultVariant", "defaultSize"] as const)
    if (!sameJson(rule[key], base[key]))
      out.push({
        check: "V6",
        path: `${at}.${key}`,
        message: "a D2 default — the same in every set",
      });
  for (const key of ["variants", "sizes"] as const)
    if (keySet(rule[key]) !== keySet(base[key]))
      out.push({
        check: "V6",
        path: `${at}.${key}`,
        message: "the D2 option values — the same in every set",
      });
  // (ADR-348 — where the glyph stands is the contrast check's input: a set that moves it moves what V5 judges)
  if (!sameJson(rule.contrastFace, base.contrastFace))
    out.push({
      check: "V6",
      path: `${at}.contrastFace`,
      message: "the face the glyph color stands on — the same in every set",
    });
  const structure = isRecord(rule.structure) ? rule.structure : undefined;
  const baseStructure = isRecord(base.structure) ? base.structure : undefined;
  if (Boolean(structure) !== Boolean(baseStructure)) {
    out.push({
      check: "V6",
      path: `${at}.structure`,
      message: "the generated sheet's presence — the same in every set",
    });
    return;
  }
  for (const key of ["element", "archetype"] as const)
    if (!sameJson(structure?.[key], baseStructure?.[key]))
      out.push({
        check: "V6",
        path: `${at}.structure.${key}`,
        message: "the DOM element — D1",
      });
  for (const key of ["classAliases", "skipCSSGeneration"] as const)
    if (!sameJson(structure?.[key], baseStructure?.[key]))
      out.push({
        check: "V9",
        path: `${at}.structure.${key}`,
        message: "a required target — the same in every set",
      });
}

/** The types that share a DOM root with `type` (TextField · TextArea — §4.2). */
function rootGroup(type: string, contract: DesignSystemContract): string[] {
  const { rootOwners, table } = contract;
  const owner = rootOwners[type] ?? type;
  return Object.keys(table).filter(
    (other) => other === owner || rootOwners[other] === owner,
  );
}

// ── tokens (V8 · V11) ────────────────────────────────────────────────────────────────────────────

const SHADOW_TEXT = /^[0-9a-z .,()%-]*$/i;
type Range = (n: number) => boolean;
const NUMBER_TABLES: readonly [keyof DesignSystemTokens, Range][] = [
  ["radius", (n) => n >= 0],
  ["controlHeight", (n) => n > 0],
  ["iconSize", (n) => n > 0],
  ["fieldButtonSize", (n) => n > 0],
  ["controlHeightSm", (n) => n > 0],
  ["spacing", (n) => n >= 0],
  ["borderWidth", (n) => n >= 0],
];

function checkTokens(
  tokens: unknown,
  out: DesignSystemRejection[],
  contract: DesignSystemContract,
): void {
  if (!isRecord(tokens)) {
    out.push({ check: "shape", path: "tokens", message: "not an object" });
    return;
  }
  const known = new Set(
    Object.keys(contract.setTokens).map((name) => name.split(".")[0]!),
  );
  for (const key of Object.keys(tokens))
    if (!known.has(key) && key !== "devices")
      out.push({
        check: "V7",
        path: `tokens.${key}`,
        message: "no such token table",
      });
  const table = (
    name: string,
    value: unknown,
    ok: (item: unknown) => boolean,
  ) => {
    const names = contract.setTokens[name] ?? [];
    if (!isRecord(value)) {
      out.push({
        check: "shape",
        path: `tokens.${name}`,
        message: "not an object",
      });
      return;
    }
    for (const key of names)
      if (!(key in value))
        out.push({
          check: "V2",
          path: `tokens.${name}.${key}`,
          message: "a token name every set has",
        });
    for (const [key, item] of Object.entries(value)) {
      if (!names.includes(key))
        out.push({
          check: "V7",
          path: `tokens.${name}.${key}`,
          message: "a token name the sets do not share",
        });
      else if (!ok(item))
        out.push({
          check: "V8",
          path: `tokens.${name}.${key}`,
          message: `out of range (${String(item)})`,
        });
    }
  };
  const finite = (range: Range) => (item: unknown) =>
    typeof item === "number" && Number.isFinite(item) && range(item);
  for (const [name, range] of NUMBER_TABLES) {
    // (optional: a set stored before the table existed takes S2's)
    if (
      (name === "fieldButtonSize" || name === "controlHeightSm") &&
      tokens[name] === undefined
    )
      continue;
    table(name, tokens[name], finite(range));
  }
  const typographyTokens = tokens.typography;
  if (!isRecord(typographyTokens))
    out.push({
      check: "shape",
      path: "tokens.typography",
      message: "not an object",
    });
  else {
    if (!finite((n) => n > 0 && n <= 64)(typographyTokens.base))
      out.push({
        check: "V8",
        path: "tokens.typography.base",
        message: "a font size in (0, 64]",
      });
    if (!finite((n) => n >= 1 && n <= 2)(typographyTokens.ratio))
      out.push({
        check: "V8",
        path: "tokens.typography.ratio",
        message: "a ratio in [1, 2]",
      });
    table(
      "typography.steps",
      typographyTokens.steps,
      finite(() => true),
    );
  }
  const shadows = tokens.shadows;
  if (!isRecord(shadows))
    out.push({
      check: "shape",
      path: "tokens.shadows",
      message: "not an object",
    });
  else
    for (const mode of ["light", "dark"] as const) {
      table(
        `shadows.${mode}`,
        shadows[mode],
        (item) => typeof item === "string" && SHADOW_TEXT.test(item),
      );
    }
  const devices = tokens.devices;
  if (devices !== undefined) {
    const touch = isRecord(devices) ? devices.touch : undefined;
    if (
      !isRecord(devices) ||
      Object.keys(devices).some((key) => key !== "touch")
    )
      out.push({
        check: "V7",
        path: "tokens.devices",
        message: "takes touch only",
      });
    else if (touch !== undefined) {
      if (
        !isRecord(touch) ||
        Object.keys(touch).sort().join(",") !== "fontBase,scale"
      )
        out.push({
          check: "V7",
          path: "tokens.devices.touch",
          message: "takes scale · fontBase",
        });
      else {
        if (!finite((n) => n >= 1 && n <= 2)(touch.scale))
          out.push({
            check: "V8",
            path: "tokens.devices.touch.scale",
            message: "a scale in [1, 2]",
          });
        if (!finite((n) => n > 0 && n <= 64)(touch.fontBase))
          out.push({
            check: "V8",
            path: "tokens.devices.touch.fontBase",
            message: "a font size in (0, 64]",
          });
      }
    }
  }
}

// ── entry ────────────────────────────────────────────────────────────────────────────────────────

/**
 * The reasons `definition` is refused — empty = accepted (as far as this module judges; V5 · V12 are
 * the generator side's). Judged by the stored contract of the document version, not by this build's
 * own names (`contract.ts`). Never throws on any input.
 */
export function validateDesignSystem(
  definition: unknown,
): DesignSystemRejection[] {
  return rejectionsOf(definition, storedDesignSystemContract());
}

/**
 * What of a sound stored set this build has no place for — empty = it can be drawn. The set is not
 * broken: it stays in the document, and is not applied or published (ADR-359 §8.4).
 */
export function designSystemConnectionIssues(
  definition: unknown,
): DesignSystemRejection[] {
  // (the checks walk the default table: a table that holds only a document's rows is not it)
  requireWholeDefaultRuleTable("designSystemConnectionIssues");
  return rejectionsOf(definition, runningDesignSystemContract());
}

function rejectionsOf(
  definition: unknown,
  contract: DesignSystemContract,
): DesignSystemRejection[] {
  const out: DesignSystemRejection[] = [];
  if (!isRecord(definition))
    return [{ check: "shape", path: "", message: "not an object" }];
  for (const key of Object.keys(definition))
    if (!["id", "name", "tokens", "rules"].includes(key))
      out.push({ check: "V7", path: key, message: "no such field" });
  if (
    typeof definition.id !== "string" ||
    !DESIGN_SYSTEM_ID_PATTERN.test(definition.id)
  )
    out.push({
      check: "shape",
      path: "id",
      message: "an id of [a-z0-9-], starting with a letter",
    });
  else if (definition.id === DEFAULT_DESIGN_SYSTEM_ID)
    out.push({ check: "shape", path: "id", message: "the default set's id" });
  if (
    typeof definition.name !== "string" ||
    !definition.name.trim() ||
    definition.name.length > 100
  )
    out.push({
      check: "shape",
      path: "name",
      message: "a name of 1 to 100 characters",
    });
  checkTokens(definition.tokens, out, contract);
  // (the candidate tokens, read once and only when they passed their own checks)
  let reader: CandidateTokenResolver | null | undefined;
  const read = () => {
    if (reader === undefined)
      reader = out.some((r) => r.path.startsWith("tokens"))
        ? null
        : candidateTokenResolver(definition.tokens as DesignSystemTokens);
    return reader ?? undefined;
  };
  const rules = definition.rules;
  if (!isRecord(rules)) {
    out.push({ check: "shape", path: "rules", message: "not an object" });
    return out;
  }
  for (const [type, rule] of Object.entries(rules)) {
    const at = `rules.${type}`;
    const base = contract.table[type];
    if (!base) {
      out.push({
        check: "V1",
        path: at,
        message: "no such type in the default set",
      });
      continue;
    }
    const refusal = contract.refusals[type];
    if (refusal) {
      out.push({
        check: "V1",
        path: at,
        message: `a set may not replace it (${refusal})`,
      });
      continue;
    }
    if (!isRecord(rule)) {
      out.push({ check: "shape", path: at, message: "not an object" });
      continue;
    }
    for (const member of rootGroup(type, contract))
      if (!(member in rules))
        out.push({
          check: "V9",
          path: at,
          message: `shares its DOM root with ${member} — replace both`,
        });
    checkD1D2(type, rule, base, out);
    // (ADR-348 — a value the table derives from another is never written: the key to delete is named)
    for (const copy of ruleCopyKeys(type, rule))
      out.push({
        check: "V7",
        path: `${at}.${copy.path}`,
        message: `derived from ${copy.source} — delete this key, the table builds it`,
      });
    for (const issue of toggleVariantPaintIssues(type, rule))
      out.push({
        check: "V3",
        path: `${at}.${issue.path}`,
        message: `the toggle's part ${issue.property} is derived from its variants — every variant paints the same`,
      });
    const before = out.length;
    walkRule(type, rule, base, "", at, out, contract);
    checkForeground(type, rule, out);
    checkSizeLengthBases(type, rule, out);
    checkControlPadding(type, rule, read, out);
    // (a key that is no condition stops the tree walk below — already refused above)
    if (out.slice(before).some((r) => r.check === "V3")) continue;
    for (const issue of ruleConditionIssues(
      type,
      rule as unknown as Parameters<typeof ruleConditionIssues>[1],
      base as unknown as Parameters<typeof ruleConditionIssues>[2],
      contract,
    ))
      out.push({
        check: "V3",
        path: issue.path.startsWith(type)
          ? `rules.${issue.path}`
          : `${at}.${issue.path}`,
        message: `${issue.condition} — ${issue.reason}`,
      });
  }
  return out;
}
