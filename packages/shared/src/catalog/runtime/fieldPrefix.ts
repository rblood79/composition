import {
  borderWidthToCSS,
  controlPaddingCss,
  cssVarToTokenRef,
  isCenteredControlSize,
  resolveToken,
  s2ControlPaddingY,
  type TokenRef,
} from "@composition/rendering";
import { catalogRuleLengthCss } from "./deviceTypography";
import { activeComponentRulesTable } from "../designSystem/active";
import { PICKER_INVALID_ICON } from "../document/pickerTrigger";
import type { ComponentRule } from "../../types/catalog-style.types";
import type { CatalogConsumerNode } from "./compositionRoot";
import {
  CATALOG_BOXED_FIELDS,
  CATALOG_TEXT_ENTRY_FIELDS,
} from "../../domain/componentTraits";
import { isAutoSizeValue } from "../../utils/fillSizing";
import { catalogLengthPx } from "./lengthPx";

type CatalogRecordLookup = (id: string) => CatalogConsumerNode | undefined;
type CatalogTypeOf = (node: CatalogConsumerNode) => string;

/** A node's parent past the layout frames it sits in (`presence.ts` `catalogPartParent`). */
function partParent(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode | undefined {
  let parent = get(node.parentId);
  while (parent && typeOf(parent) === "frame") parent = get(parent.parentId);
  return parent;
}

/**
 * ADR-259 Phase 2 — S2 `prefix` ("a non-interactive element that appears before the input" —
 * TextField · TextArea · NumberField · ComboBox · ColorField). The prefix is a Text or Icon node
 * (`slot="prefix"`) in the field's control `Group` (S2's `FieldGroup` — `Field.tsx:255, 290-313`),
 * before its Input. Every prefix field has that Group (2026-11-14).
 *
 * A Group holding a prefix is the field's box (S2 `FieldGroup`): it draws the Input rule's box at
 * the field's size and state — the DOM by the Input rule's sheet (`classAliases` `FieldBox`), the
 * Canvas by running the Input rule in the Group's box — and the Input inside lays its box down
 * (`catalogFieldBoxInputStyle`, read by both consumers).
 */
export const CATALOG_PREFIX_FIELDS: ReadonlySet<string> = new Set([
  "TextField",
  "TextArea",
  "NumberField",
  "ComboBox",
  "ColorField",
]);
/**
 * Fields whose control is not named by its prefix: S2's TextArea reads `TextAreaContext`, which
 * its `FieldGroup` does not extend (G0 oracle — "Price", not "Price $").
 */
export const CATALOG_PREFIX_UNNAMED_FIELDS: ReadonlySet<string> = new Set([
  "TextArea",
]);
export { CATALOG_BOXED_FIELDS } from "../../domain/componentTraits";
/** The DOM class the Input rule's sheet also styles (`classAliases`) — the prefix Group's box. */
export const CATALOG_FIELD_BOX_CLASS = "react-aria-FieldBox";

const PREFIX_TYPES: ReadonlySet<string> = new Set(["Text", "Icon"]);

/** Whether a node is a field's prefix (a Text · Icon in the `prefix` slot). */
export function catalogIsFieldPrefix(
  node: CatalogConsumerNode,
  typeOf: CatalogTypeOf,
): boolean {
  return node.props.slot === "prefix" && PREFIX_TYPES.has(typeOf(node));
}

/** The box parts a field box lays down: an Input, a DatePicker's DateInput, a TokenField's TokenInput. */
const BOX_INPUT_TYPES: ReadonlySet<string> = new Set([
  "Input",
  "DateInput",
  "TokenInput",
]);

/**
 * A field's box Group and its parts: the field's control Group (layout frames skipped) that holds a
 * shown prefix, or the control Group of a field S2 always boxes (`CATALOG_BOXED_FIELDS`). Undefined
 * for any other Group. `buttoned`: a shown Button (a NumberField stepper, a ComboBox · DatePicker
 * field button) follows the input — S2 puts it inside the box, so the box's end padding and the
 * input's end padding are S2's (`catalogFieldBoxStyle` · `catalogFieldBoxInputEnd`).
 */
export function catalogFieldBox(
  group: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
):
  | {
      field: CatalogConsumerNode;
      input: CatalogConsumerNode | undefined;
      prefix: CatalogConsumerNode | undefined;
      buttoned: boolean;
    }
  | undefined {
  if (typeOf(group) !== "Group") return undefined;
  const field = partParent(group, get, typeOf);
  const fieldType = field ? typeOf(field) : "";
  const boxed = CATALOG_BOXED_FIELDS.has(fieldType);
  if (!field || (!boxed && !CATALOG_PREFIX_FIELDS.has(fieldType)))
    return undefined;
  const children = group.children.flatMap((id) => {
    const child = get(id);
    return child ? [child] : [];
  });
  const prefix = children.find(
    (child) => !child.hidden && catalogIsFieldPrefix(child, typeOf),
  );
  if (!prefix && !boxed) return undefined;
  const input = children.find((child) => BOX_INPUT_TYPES.has(typeOf(child)));
  const buttoned = children.some(
    (child) => !child.hidden && typeOf(child) === "Button",
  );
  return { field, input, prefix, buttoned };
}

/** The box Group an Input · DateInput sits in; undefined when its Group is not a field box. */
export function catalogFieldBoxOfInput(
  input: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode | undefined {
  if (!BOX_INPUT_TYPES.has(typeOf(input))) return undefined;
  const group = get(input.parentId);
  return group && catalogFieldBox(group, get, typeOf) ? group : undefined;
}

/** Whether a field's width is its content's: no stated length, no fill. */
export function catalogTextEntryHugs(field: CatalogConsumerNode): boolean {
  const width = field.sizing.width ?? field.visual.width;
  return (
    !field.fillSizing?.width &&
    (width == null || isAutoSizeValue(String(width)))
  );
}

/** The field of typed text (`CATALOG_TEXT_ENTRY_FIELDS`) whose box an Input · TokenInput sits in. */
export function catalogTextEntryFieldOf(
  input: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode | undefined {
  const group = catalogFieldBoxOfInput(input, get, typeOf);
  const field = group && partParent(group, get, typeOf);
  return field && CATALOG_TEXT_ENTRY_FIELDS.has(typeOf(field))
    ? field
    : undefined;
}

/** The fields whose text wraps over lines (a `<textarea>` · a TokenField's TokenInput): no fixed height. */
export const CATALOG_MULTILINE_FIELDS: ReadonlySet<string> = new Set([
  "TextArea",
  "TokenField",
]);

const px = (value: unknown, theme: "light" | "dark" = "light"): number => {
  const resolved =
    typeof value === "string" && value.startsWith("{")
      ? resolveToken(value as TokenRef, theme)
      : value;
  return catalogLengthPx(resolved);
};

/** The Input rule's box values at a size (its sheet's `.react-aria-FieldBox[data-size]` too). */
function inputBox(size: unknown) {
  const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)
    .Input;
  const sizes = rule.sizes as Record<string, Record<string, unknown>>;
  const spec = sizes[String(size)] ?? sizes[rule.defaultSize ?? "M"] ?? {};
  const fontSize = px(spec.fontSize);
  const line = px(spec.lineHeight);
  const lineHeight = line > 4 ? line : Math.round(fontSize * line);
  const paddingX = px(spec.paddingX);
  // (ADR-295 Phase 3: the S2 centring padding in the installed control height.)
  const paddingY = s2ControlPaddingY(spec) ?? px(spec.paddingY);
  const borderWidth = px(spec.borderWidth);
  return {
    fontSize,
    lineHeight,
    paddingX,
    paddingY,
    borderWidth,
    /** The one-line box's height: line + padding + border (md 18 + 12 + 2 = 32 — S2 control height). */
    height: lineHeight + 2 * paddingY + 2 * borderWidth,
  };
}

/**
 * A field box's minimum height at a size: the Input rule's (the sheet's `min-height` on the FieldBox —
 * the DOM takes it there, with its touch step; the Canvas from here).
 */
export function catalogFieldBoxMinHeight(size: unknown): number | undefined {
  const minHeight = ruleSizeBlock("Input", size)?.minHeight;
  return minHeight === undefined ? undefined : px(minHeight);
}

/** The fields S2 boxes around one input — no button in the box. */
const PLAIN_BOXED_FIELDS: ReadonlySet<string> = new Set([
  "TextField",
  "TextArea",
  "TokenField",
  "ColorField",
  "DateField",
  "TimeField",
]);
/** The field sizes a box has values for (a size outside them takes the field's default). */
const SIZE_KEYS: ReadonlySet<string> = new Set(["XS", "S", "M", "L", "XL"]);
const sizeKey = (size: unknown) =>
  typeof size === "string" && SIZE_KEYS.has(size) ? size : "M";

/** A type's rule block at a field size, else at its default size. */
function ruleSizeBlock(
  type: string,
  size: unknown,
): Record<string, unknown> | undefined {
  const rule = (
    activeComponentRulesTable() as Record<string, ComponentRule | undefined>
  )[type];
  const sizes = rule?.sizes as
    Record<string, Record<string, unknown>> | undefined;
  return sizes?.[sizeKey(size)] ?? sizes?.[rule?.defaultSize ?? "M"];
}

/**
 * A field type's own box lengths at a size — its rule's `boxEnd` (the Group's end padding) and `boxGap` (the room
 * between its Input and the control after it). The values are the rule's, so a design system set that replaces
 * the field's rule moves both consumers.
 */
function ruleBox(
  fieldType: string,
  size: unknown,
): { end: number; gap: number } | undefined {
  const spec = ruleSizeBlock(fieldType, size);
  if (!spec || spec.boxEnd === undefined || spec.boxGap === undefined)
    return undefined;
  return { end: px(spec.boxEnd), gap: px(spec.boxGap) };
}

/** The fields whose box has an end control (a stepper · button · clear button) — their rule holds the lengths. */
const BOX_END_FIELDS: ReadonlySet<string> = new Set([
  "NumberField",
  "ComboBox",
  "DatePicker",
  "DateRangePicker",
  "TextField",
  "SearchField",
]);
/**
 * The box Group's end padding and gap per field (`buttoned`: a shown Button is in the box) — each field type's
 * rule (`sizes[size].boxEnd` · `boxGap`; the default set's are S2's: NumberField's stepper container, ComboBox's
 * `FieldGroup` `paddingEnd`, the date pickers', SearchField's clear button). A prefix box of any other field
 * has none: its Input keeps its own end padding.
 */
function boxEnd(
  fieldType: string | undefined,
  size: unknown,
  buttoned: boolean,
): { end: number; gap?: number; start?: number } {
  // NumberField · TextField box nothing at their end without a button (the Input keeps its own end padding) — a
  // TextField with its password button shown, and the date pickers, are the DatePicker's box.
  if (fieldType === "NumberField" && !buttoned) return { end: 0 };
  const own =
    fieldType !== undefined &&
    (fieldType !== "TextField" || buttoned) &&
    BOX_END_FIELDS.has(fieldType)
      ? ruleBox(fieldType, size)
      : undefined;
  if (own) return own;
  // A plain text · date field: S2 `FieldGroup` `control()` — `edge-to-text` both sides, the input in it
  //   none (2026-11-14 사용자 「TextField · TextArea · ColorField · DateField · TimeField 도 S2 구조」).
  if (PLAIN_BOXED_FIELDS.has(fieldType ?? ""))
    return { end: inputBox(size).paddingX };
  return { end: 0 };
}

/**
 * The DOM's copy of `catalogFieldBoxStyle`'s sides · gap where a rule states them as lengths (the Input rule's
 * `paddingX`, the field rule's `boxEnd` · `boxGap`): their device formulas, so a touch device grows them as the
 * box's height grows. A number stays the number (not in the result). A multi-line box whose Input centres its
 * line (or whose field rule states `boxPaddingY: "center"`) takes the one-line Input's centring formula as its
 * top · bottom.
 */
export function catalogFieldBoxDeviceLengths(
  size: unknown,
  fieldType: string,
  style: ReturnType<typeof catalogFieldBoxStyle>,
): Partial<
  Record<
    "paddingTop" | "paddingBottom" | "paddingLeft" | "paddingRight" | "gap",
    string
  >
> {
  const input = ruleSizeBlock("Input", size);
  const field = ruleSizeBlock(fieldType, size);
  const out: ReturnType<typeof catalogFieldBoxDeviceLengths> = {};
  const put = (
    key: "paddingLeft" | "paddingRight" | "gap",
    from: object | undefined,
    name: string,
  ) => {
    const value = style[key];
    if (!from || value === undefined) return;
    const written = catalogRuleLengthCss(from, name, value);
    // (a length of another number — an end the box takes from elsewhere — is not this side's)
    if (
      typeof written === "string" &&
      (from as Record<string, unknown>)[name] === value
    )
      out[key] = written;
  };
  put("paddingLeft", input, "paddingX");
  put("paddingRight", field, "boxEnd");
  if (!out.paddingRight) put("paddingRight", input, "paddingX");
  put("gap", field, "boxGap");
  // (`input` — the default — is the Input rule's own number, which is its centring formula's desktop value
  //  wherever the Input centres its line (`isCenteredControlSize` — the structure, no token read): the DOM writes the formula so a touch device
  //  grows it as the Canvas does. `center` states it for a set whose Input number is not that.)
  if (
    input &&
    style.paddingTop > 0 &&
    ((field as { boxPaddingY?: unknown } | undefined)?.boxPaddingY ===
      "center" ||
      isCenteredControlSize(input))
  ) {
    const y = controlPaddingCss(
      input,
      borderWidthToCSS(
        (input as { borderWidth?: Parameters<typeof borderWidthToCSS>[0] })
          .borderWidth,
      ),
    );
    out.paddingTop = y;
    out.paddingBottom = y;
  }
  return out;
}

/**
 * A field box Group's box at the field's size (S2 `FieldGroup`, `centerBaseline` — items centred):
 * the Input rule's start padding and border, S2's end padding and gap (`boxEnd`), and — one-line
 * fields — the Input box's height with the row centred in it. A TextArea keeps the vertical padding
 * (its `<textarea>` is the rows box less it), with the prefix at the first line.
 */
export function catalogFieldBoxStyle(
  size: unknown,
  fieldType?: string,
  /** A shown Button is in the box (`catalogFieldBox(...).buttoned`). */
  buttoned = false,
): {
  display: "flex";
  flexDirection: "row";
  alignItems: "center" | "flex-start";
  width: "100%";
  height?: number;
  minWidth?: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  borderWidth: number;
  gap?: number;
} {
  const box = inputBox(size);
  const multiline = CATALOG_MULTILINE_FIELDS.has(fieldType ?? "");
  const { end, gap, start } = boxEnd(fieldType, size, buttoned);
  return {
    display: "flex",
    flexDirection: "row",
    alignItems: multiline ? "flex-start" : "center",
    width: "100%",
    ...(multiline ? {} : { height: box.height }),
    // (S2 `fieldInput()` `minWidth: controlSize()` — what an empty Fit content field keeps.)
    ...(CATALOG_TEXT_ENTRY_FIELDS.has(fieldType ?? "")
      ? { minWidth: box.height }
      : {}),
    paddingTop: multiline ? box.paddingY : 0,
    paddingRight: end,
    paddingBottom: multiline ? box.paddingY : 0,
    paddingLeft: start ?? box.paddingX,
    borderWidth: box.borderWidth,
    ...(gap !== undefined ? { gap } : {}),
  };
}

/**
 * The Input in a prefix box: its box laid down (the Group draws it) — no start or vertical
 * padding, border, fill, corner or focus outline — filling the row after the prefix (S2's input in
 * `FieldGroup`). Its end padding stays its own.
 */
export const CATALOG_FIELD_BOX_INPUT_STYLE = {
  paddingTop: 0,
  paddingBottom: 0,
  paddingLeft: 0,
  borderWidth: 0,
  // (The box holds the control height — S2 `FieldGroup`; the Input in it keeps no minimum of its own,
  //  사용자 2026-11-13 「group 로 다 옮겨지지 않았다」 — it was 32 in the 28 inner box.)
  minHeight: 0,
  width: "auto",
  flexGrow: 1,
  flexShrink: 1,
  flexBasis: 0,
  minWidth: 0,
  // (An Input in a prefix box keeps no maximum — the Group is the box. A ColorField's own
  // per-size maximum is gone too, user 2026-10-25.)
  maxWidth: "none",
} as const;

/**
 * The laid-down defaults of an Input (DateInput) in its box (`CATALOG_FIELD_BOX_INPUT_STYLE`): it fills
 * the row — except a DateRangePicker's start DateInput, which keeps its content width so the dash and the
 * end DateInput follow it (S2 `DateInputContainer` — the end one takes the rest, the button at the end).
 */
export function catalogFieldBoxInputStyle(
  input: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): typeof CATALOG_FIELD_BOX_INPUT_STYLE | CatalogFieldBoxInputContentStyle {
  const group = get(input.parentId);
  const box = group && catalogFieldBox(group, get, typeOf);
  return box &&
    typeOf(box.field) === "DateRangePicker" &&
    input.props.slot === "start"
    ? { ...CATALOG_FIELD_BOX_INPUT_STYLE, flexGrow: 0, flexBasis: "auto" }
    : CATALOG_FIELD_BOX_INPUT_STYLE;
}
/**
 * ADR-259 Phase 2 — an Input (DateInput · TokenInput) in a field box (S2 `FieldGroup`), as DOM style: the
 * Group draws the box, the input lays its own down (`CATALOG_FIELD_BOX_INPUT_STYLE` — the Canvas layout ·
 * paint read the same). These are its defaults there: what the author wrote on it comes after and wins.
 * Empty elsewhere.
 */
export function catalogFieldBoxInputDomStyle(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): Record<string, string | number> {
  if (!catalogFieldBoxOfInput(node, get, typeOf)) return {};
  const end = catalogFieldBoxInputEndCss(node, get, typeOf);
  const start = catalogFieldBoxInputStart(node, get, typeOf);
  return {
    ...catalogFieldBoxInputStyle(node, get, typeOf),
    // (before a NumberField's steppers: `text-to-control` less the box's gap — S2; an error icon's room)
    ...(end !== undefined ? { paddingRight: end } : {}),
    // (after a SearchField's glyph: S2 `text-to-visual`)
    ...(start !== undefined ? { paddingLeft: start } : {}),
    // (Its text is its width — `compositionRoot.ts` `fieldTextWidth` on the Canvas — not the browser's `size=20`.)
    ...(typeOf(node) === "Input" && catalogTextEntryFieldOf(node, get, typeOf)
      ? { fieldSizing: "content" }
      : {}),
    background: "transparent",
    borderRadius: 0,
    boxShadow: "none",
    outline: "none",
  };
}
type CatalogFieldBoxInputContentStyle = Omit<
  typeof CATALOG_FIELD_BOX_INPUT_STYLE,
  "flexGrow" | "flexBasis"
> & { flexGrow: 0; flexBasis: "auto" };

/**
 * The Input's end padding in its box: none (0) before a button — the box's gap is the room between
 * them (사용자 2026-11-13 「numberfield · combobox-group-input 의 padding-right 제거」) — and none in a
 * SearchField whose clear button ends the box. Undefined: its own rule's end padding (no button shown
 * in a NumberField · ComboBox, a prefix box of another field, or a DatePicker's DateInput — its
 * template lays its padding down).
 */
export function catalogFieldBoxInputEnd(
  input: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): number | undefined {
  const own = boxInputEnd(input, get, typeOf);
  const icon = catalogFieldErrorIcon(input, get, typeOf);
  return icon ? icon.inputEnd : own;
}

/**
 * `catalogFieldBoxInputEnd` as the DOM writes it. A Fit content SearchField's clear button comes and goes with what is typed
 * (RAC's `data-empty` · `data-readonly`), so its end padding follows the sheet's `--sf-no-clear`, not the record.
 */
function catalogFieldBoxInputEndCss(
  input: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): number | string | undefined {
  const end = catalogFieldBoxInputEnd(input, get, typeOf);
  const group = get(input.parentId);
  const box = group && catalogFieldBox(group, get, typeOf);
  if (
    !box ||
    typeOf(box.field) !== "SearchField" ||
    !catalogTextEntryHugs(box.field)
  )
    return end;
  const { size } = box.field.props;
  const padding = catalogRuleLengthCss(
    ruleSizeBlock("Input", size),
    "paddingX",
    `${inputBox(size).paddingX}px`,
  );
  return `calc(var(--sf-no-clear, 0) * ${padding})`;
}

/**
 * S2 `FieldErrorIcon` (`Field.tsx`) — the alert glyph an invalid field draws in its box after the input
 * (TextField · TextArea · NumberField · ComboBox · ColorField; the date fields' `InvalidIndicator`; not
 * while disabled). Its box: `1lh` square, start margin `text-to-visual` (`fontRelative(6)`), end margin
 * `fontRelative(-2)`. It is not a node — the field draws it as Select draws its own (`pickerTrigger.ts`):
 * the input (the last one — a DateRangePicker's end DateInput) keeps the glyph's room at its end
 * (`reserve` — its end padding, `catalogFieldBoxInputEnd`) and the glyph stands in that room,
 * `offsetEnd` before the input's end edge. The Canvas draws it on the input (`ruleShapes`), the DOM
 * puts a glyph element after the input in the box (`domBinding`).
 */
export const CATALOG_FIELD_ERROR_ICON_FIELDS: ReadonlySet<string> = new Set([
  "TextField",
  "TextArea",
  "NumberField",
  "ComboBox",
  "ColorField",
  "DateField",
  "TimeField",
  "DatePicker",
  "DateRangePicker",
  // (S2 체크리스트 §4.1 TokenField Phase 4 — S2 TextArea's, at the first line)
  "TokenField",
]);
/** The glyph Select already draws for its invalid state (`pickerTrigger.ts`) — the icon set stays ours. */
export const CATALOG_FIELD_ERROR_ICON = PICKER_INVALID_ICON;
export function catalogFieldErrorIcon(
  input: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
):
  | {
      size: number;
      start: number;
      end: number;
      reserve: number;
      offsetEnd: number;
      /** The input's end padding: its own and the glyph's room. */
      inputEnd: number;
      /** At the first line (a TextArea's box aligns its items to the start), not centred. */
      top: boolean;
    }
  | undefined {
  if (!BOX_INPUT_TYPES.has(typeOf(input))) return undefined;
  const group = get(input.parentId);
  const box = group && catalogFieldBox(group, get, typeOf);
  if (
    !box ||
    !CATALOG_FIELD_ERROR_ICON_FIELDS.has(typeOf(box.field)) ||
    box.field.props.isInvalid !== true ||
    box.field.props.isDisabled === true
  )
    return undefined;
  const last = group.children
    .map((id) => get(id))
    .filter(
      (child): child is CatalogConsumerNode =>
        !!child && !child.hidden && BOX_INPUT_TYPES.has(typeOf(child)),
    )
    .at(-1);
  if (last?.id !== input.id) return undefined;
  const { fontSize, lineHeight, paddingX } = inputBox(box.field.props.size);
  const round = (value: number) => Math.round(value * 100) / 100;
  const start = round((fontSize * 6) / 14);
  const end = round((fontSize * -2) / 14);
  const own = boxInputEnd(input, get, typeOf) ?? paddingX;
  return {
    size: lineHeight,
    start,
    end,
    reserve: round(start + lineHeight + end),
    offsetEnd: round(own + end),
    inputEnd: round(own + start + lineHeight + end),
    top: CATALOG_MULTILINE_FIELDS.has(typeOf(box.field)),
  };
}

function boxInputEnd(
  input: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): number | undefined {
  if (!BOX_INPUT_TYPES.has(typeOf(input))) return undefined;
  const group = get(input.parentId);
  const box = group && catalogFieldBox(group, get, typeOf);
  if (!box) return undefined;
  const fieldType = typeOf(box.field);
  // (A DatePicker's DateInput: no end padding — the box's gap is the room before its button,
  //  사용자 2026-11-13 「DatePicker 입력의 오른쪽 padding 도 0」. A DateRangePicker's two the same —
  //  the gap is the room around the dash and before the button, 2026-11-14.)
  // (S2: 0 too without the clear button — empty · read-only. A Fit content one's text stood on the border then:
  //  it ends as every field's, 2026-12-22.)
  if (fieldType === "SearchField")
    return box.buttoned || !catalogTextEntryHugs(box.field)
      ? 0
      : inputBox(box.field.props.size).paddingX;
  if (
    fieldType === "DatePicker" ||
    fieldType === "DateRangePicker" ||
    PLAIN_BOXED_FIELDS.has(fieldType)
  )
    return 0;
  return box.buttoned &&
    (fieldType === "NumberField" || fieldType === "ComboBox")
    ? 0
    : undefined;
}

/**
 * The room after a field's prefix (S2 `FieldGroup` prefix `marginEnd: 'text-to-visual'`), per field size —
 * the Input's start padding, not the prefix's margin (2026-11-13 사용자 「prefix 의 margin-inline-end 도
 * padding · gap 으로」).
 */
const PREFIX_GAP_PX: Readonly<Record<string, number>> = {
  XS: 4,
  S: 5,
  M: 6,
  L: 7,
  XL: 8,
};

/**
 * The Input's start padding after what precedes it in its box — the Input's own (its Layout tab edits
 * it), not a margin of the part before it:
 * a shown prefix — the prefix room above, less the box's gap. Undefined: the laid-down 0.
 */
export function catalogFieldBoxInputStart(
  input: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): number | undefined {
  if (typeOf(input) !== "Input") return undefined;
  const group = get(input.parentId);
  const box = group && catalogFieldBox(group, get, typeOf);
  if (!box) return undefined;
  const at = group.children.indexOf(input.id);
  const before = group.children.slice(0, at).flatMap((id) => {
    const child = get(id);
    return child && !child.hidden ? [child] : [];
  });
  const size = box.field.props.size;
  // (The box's own gap — a NumberField's stepper gap — lies between them too: the padding is the rest.)
  if (before.some((child) => catalogIsFieldPrefix(child, typeOf)))
    return Math.max(
      0,
      PREFIX_GAP_PX[sizeKey(size)]! -
        (boxEnd(typeOf(box.field), size, box.buttoned).gap ?? 0),
    );
  // (A SearchField's glyph → text room is the box's gap — 사용자 2026-11-13 「searchfield-group-input 의
  //  padding-left 제거」.)
  return undefined;
}
