import "fake-indexeddb/auto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveToken } from "@composition/rendering";
import { describe, expect, it } from "vitest";
import { renderCatalogDom } from "../domBinding";
import { cssVarColor } from "../../../../../../packages/shared/src/catalog/runtime/rulePaint";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  LibraryDefinitionId,
  NodeId,
  StateName,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setFields,
  setLibraryDefault,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogResolvedTokenRef } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { catalogSubpartOwnerType } from "../subpart";
import { catalogRuleShapes } from "../ruleShapes";
import { catalogAuthoredVisual } from "../../../../../../packages/shared/src/catalog/runtime/libraryVisual";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { inlineFontPx } from "./support/inlineFontPx";

/**
 * ADR-253 Phase 3 (G3 — DOM 구조 대조): a field's parts are drawn from its part nodes (instances
 * of the part origins), and the document the Preview renders is the one the field composed from
 * its own props before.
 *
 * Oracle: `fixtures/adr253-field-dom.json` — the same catalog documents rendered by the build
 * before Phase 3 (main `1d66260dd`; written there with `ADR253_WRITE_DOM=1`). Structure =
 * elements, their attributes and text, in order; generated ids, the catalog markers and inline
 * style are not structure (what the parts draw is judged by the Canvas ↔ DOM comparison). Nor is
 * the `data-size` of a field's control: the Input node's element carries the field's size for the
 * Input rule's own sheet (before, the field's sheet sized it through variables).
 */
const FIXTURE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "fixtures/adr253-field-dom.json",
);
const TYPES = [
  "textfield",
  "textarea",
  "numberfield",
  "searchfield",
  "colorfield",
  "select",
  "combobox",
  "datefield",
  "timefield",
  "datepicker",
  "daterangepicker",
  "checkboxgroup",
  "radiogroup",
  "meter",
  "progressbar",
  "slider",
  "taggroup",
] as const;
const CASES: Record<string, Record<string, string | boolean>> = {
  default: {},
  required: { isRequired: true },
  "required, label indicator": {
    isRequired: true,
    necessityIndicator: "label",
  },
  "optional, label indicator": { necessityIndicator: "label" },
  "no label": { label: "" },
  description: { description: "Help text" },
  invalid: { isInvalid: true, errorMessage: "Not valid" },
  "side label": { labelPosition: "side" },
  "size sm": { size: "S" },
  "size xl": { size: "XL" },
  disabled: { isDisabled: true },
  "read only": { isReadOnly: true },
  quiet: { isQuiet: true },
};
/**
 * Cases whose document differs from the fixture on purpose (Phase 3 — FieldError · Description):
 * the Preview did not render these fields' `description` · `errorMessage` at all (the Select ·
 * ComboBox binding and the groups' never passed them). They are part nodes now, drawn like every
 * other field's.
 */
const SHOWN_SINCE: Record<
  string,
  { selector: string; text: string; node: RegExp }
> = {
  "select/description": {
    selector: '[slot="description"]',
    text: "Help text",
    node: /component-select__description$/,
  },
  "select/invalid": {
    selector: ".react-aria-FieldError",
    text: "Not valid",
    node: /component-select__error$/,
  },
  "combobox/description": {
    selector: '[slot="description"]',
    text: "Help text",
    node: /component-combobox__description$/,
  },
  "combobox/invalid": {
    selector: ".react-aria-FieldError",
    text: "Not valid",
    node: /component-combobox__error$/,
  },
  "checkboxgroup/description": {
    selector: '[slot="description"]',
    text: "Help text",
    node: /component-checkboxgroup__description$/,
  },
  "radiogroup/description": {
    selector: '[slot="description"]',
    text: "Help text",
    node: /component-radiogroup__description$/,
  },
  // (A TagGroup takes S2 `isInvalid` since 2026-10-09 — no such document before.)
  "taggroup/invalid": {
    selector: '[slot="errorMessage"]',
    text: "Not valid",
    node: /component-taggroup__error$/,
  },
};
/** Fields with `isQuiet`, and whether their box is a part instance (a range picker's is its Group). */
const QUIET_BOX_PARTS: Record<string, boolean> = {
  textfield: true,
  textarea: true,
  numberfield: true,
  searchfield: true,
  colorfield: true,
  combobox: true,
  datefield: true,
  timefield: true,
  datepicker: true,
};
const BODY = "project:node:home-body" as NodeId;
const FIELD = "project:node:field" as NodeId;
const LABEL_ORIGIN =
  "lib:definition:origin-component-label" as LibraryDefinitionId;
const DESCRIPTION_ORIGIN =
  "lib:definition:origin-component-description" as LibraryDefinitionId;
const FIELD_ERROR_ORIGIN =
  "lib:definition:origin-component-fielderror" as LibraryDefinitionId;
const INPUT_ORIGIN =
  "lib:definition:origin-component-input" as LibraryDefinitionId;
/** Fields whose control is their Input node (an instance of the Input origin). */
const INPUT_TYPES = ["textfield", "textarea", "colorfield"] as const;
/**
 * S2 NumberField (2026-10-10): without a value the input is empty, not 0 (RAC `NaN`) — and RAC's
 * decrement no longer stops at the minimum 0 (from empty both steppers move: `canDecrement`). A
 * disabled or read-only field's steppers stay disabled.
 */
const numberFieldEmptyMarkup = (markup: string) => {
  const withoutZero = markup.replace(" value=0>", " value=>");
  const stepped = /data-disabled=true[^>]*slot=increment/.test(withoutZero)
    ? withoutZero
    : withoutZero.replace(
        "class=react-aria-Button data-disabled=true data-rac= data-react-aria-pressable=true disabled= id slot=decrement",
        "class=react-aria-Button data-rac= data-react-aria-pressable=true id slot=decrement",
      );
  return fieldBoxGroupMarkup(stepped, "NumberField");
};
/**
 * S2 NumberField · ComboBox · DatePicker · DateRangePicker: the control Group is the field's box (S2
 * `FieldGroup`) — the Input rule's sheet draws it (`FieldBox`) at the field's size and quiet state
 * (`CATALOG_BOXED_FIELDS`, 2026-11-13 · DateRangePicker 2026-11-14).
 */
const fieldBoxGroupMarkup = (markup: string, field: string) => {
  const size = new RegExp(
    `class=react-aria-${field}[^>]*? data-size=(\\w+)`,
  ).exec(markup)?.[1];
  const quiet = new RegExp(
    `class=react-aria-${field}[^>]*? data-quiet=true`,
  ).test(markup);
  // (The class value is its space-separated tokens — the attributes after it carry `=`.)
  return markup
    .replace(
      /(<div [^>]*?class=react-aria-Group(?: [^\s=>]+(?=[\s>]))*)/,
      "$1 react-aria-FieldBox",
    )
    .replace(
      /(<div [^>]*?class=react-aria-Group[^>]*? data-rac=)( data-react-aria-pressable=true)?/,
      `$1$2 data-size=${size ?? "M"} data-variant=default`,
    )
    .replace(
      /(<div [^>]*?class=react-aria-Group[^>]*?)( data-rac=)/,
      quiet ? "$1 data-quiet=true$2" : "$1$2",
    );
};
/**
 * ADR-256 Phase 3 — a Checkbox · Radio is RAC `CheckboxField` · `RadioField` around a
 * `CheckboxButton` · `RadioButton` (the reference), applied to the fixture: the item's
 * `label.react-aria-<Type>` becomes a `div.react-aria-<Type>` (RAC's field state) holding a
 * `label.react-aria-<Type>Button` (the pressable — RAC puts the same state on it); no
 * `slot="selection"` (none outside a collection). A Radio's ring is the reference's `div.indicator`
 * element (was the label's `::before`). The item's text is its own element — before, RAC's `Label`
 * took the group's label context (its id).
 */
/** The checkbox indicator's check glyph (lucide `Check` — `CheckboxIndicatorBox`), normalized. */
const CHECK_GLYPH =
  "<svg aria-hidden=true class=lucide lucide-check fill=none height=16 stroke-linecap=round stroke-linejoin=round stroke-width=4 stroke=currentColor viewBox=0 0 24 24 width=16 xmlns=http://www.w3.org/2000/svg><path d=M20 6 9 17l-5-5></></>";
const TOGGLE_FIELD_STATE =
  /^data-(disabled|indeterminate|invalid|readonly|required|selected)=/;
function toggleFieldMarkup(text: string, type: "Checkbox" | "Radio"): string {
  return text
    .replace(
      new RegExp(`<label class=react-aria-${type} ([^>]*)>`, "g"),
      (_tag, list: string) => {
        const attributes = list.split(" ");
        const field = attributes.filter(
          (attribute) =>
            !attribute.startsWith("data-react-aria-pressable=") &&
            !attribute.startsWith("slot="),
        );
        const button = attributes
          .filter(
            (attribute) =>
              TOGGLE_FIELD_STATE.test(attribute) ||
              attribute === "data-rac=" ||
              attribute.startsWith("data-react-aria-pressable="),
          )
          .sort();
        return `<div class=react-aria-${type} ${field.join(" ")}><label class=react-aria-${type}Button ${button.join(" ")}>`;
      },
    )
    .replace(
      /<span class=react-aria-Label id>(Option \d)<\/><\/>/g,
      `${type === "Radio" ? "<div class=indicator></>" : ""}<span class=react-aria-Label>$1</></></>`,
    );
}
/**
 * ADR-256 Phase 5d: a Tag's label is a plain Text (no `slot="label"` — the reference's children),
 * and the Tag is named by it (`textValue` → RAC's `aria-label` · `aria-labelledby`).
 */
function tagGroupMarkup(text: string): string {
  // Codex Round 20 H1: no styled outer div — the RAC TagGroup is the node's box — and the maxRows
  // measuring mirror sits in the TagList node's chip box.
  const outer = text.match(
    /^<div >(<div aria-hidden=true class=react-aria-TagList [^>]*>(?:<span class=react-aria-Tag>[^<]*<\/>)*<\/>)?<template ><\/>([\s\S]*)<\/>$/,
  );
  if (outer)
    text = `<template ></>\n${outer[2]!.replace(
      "<div class=tag-list-wrapper>",
      `<div class=tag-list-wrapper>${outer[1] ?? ""}`,
    )}`;
  // (Without a visible label the group is named — RAC needs a name, as the other fields.)
  if (!text.includes("class=react-aria-Label"))
    text = text.replace(
      "aria-describedby aria-labelledby aria-live=off",
      "aria-describedby aria-label=Tag group aria-live=off",
    );
  return text
    .replace(
      /<div aria-selected=(\w+) class=react-aria-Tag ([^>]*)><div aria-colindex=1 role=gridcell><span class=react-aria-Text data-size=(\w+) slot=label>([^<]*)</g,
      (_match, selected, rest, _size, label) =>
        // (A Tag has no `variant` — RAC · S2 Tag has none; its selection is the group's, 2026-10-09.)
        // (Its text in the Tag's content `div` — S2 `TagWrapper`, 2026-11-18; no size of its own —
        //  S2 `Text`, the Tag's font, 2026-11-24.)
        `<div aria-label=${label} aria-labelledby aria-selected=${selected} class=react-aria-Tag ${rest.replace(" data-variant=default", "")}><div aria-colindex=1 role=gridcell><div ><span class=react-aria-Text>${label}</></><`,
    )
    .replace(/(<div ><span class=react-aria-Text>[^<]*<\/><\/>)<\/>/g, "$1");
}
/** Side label hint indent at md: the label column (11rem = 176) + the field's own md gap. */
/** Side label fields (their hints sit in the control's column — S2 `field()` grid, 2026-10-10). */
const SIDE_FIELDS = [
  "textfield",
  "textarea",
  "numberfield",
  "searchfield",
  "select",
  "combobox",
  "datefield",
  "timefield",
  "datepicker",
  "daterangepicker",
] as const;
/** Fields whose Description · FieldError are part nodes. */
const HINT_TYPES = [
  "textfield",
  "textarea",
  "numberfield",
  "searchfield",
  "colorfield",
  "select",
  "combobox",
  "datefield",
  "timefield",
  "datepicker",
  "daterangepicker",
  "checkboxgroup",
  "radiogroup",
] as const;
const set = <T>(value: T) => ({ kind: "set" as const, value });
const BUTTON_NODE_MARKS = [
  "data-variant",
  "data-fill-style",
  "data-size",
  "data-static-color",
];
/**
 * Fields whose control is a wrapper around part nodes (the Group of a NumberField): an Input
 * instance and Button instances. A Button's glyph is its Icon node — the Canvas glyph — where the
 * shared component drew its own svg, so the glyph markup is left out of the structure on both
 * sides and asserted on its own.
 */
const WRAPPED_TYPES = [
  "numberfield",
  "combobox",
  "searchfield",
  "select",
  "datepicker",
  "daterangepicker",
];
/**
 * (2026-11-18, 사용자 §7-5 「전부 S2 로」) Meter · ProgressBar 의 기본 `value` = S2 의 0 — the
 * fixture's placed bars (75 · 50) applied.
 */
const S2_DEFAULT_VALUE_MARKUP: Record<
  string,
  readonly (readonly [string, string])[]
> = {
  meter: [
    [
      "aria-valuenow=75 aria-valuetext=75%",
      "aria-valuenow=0 aria-valuetext=0%",
    ],
    ["<span class=value>75%</>", "<span class=value>0%</>"],
  ],
  progressbar: [
    [
      "aria-valuenow=50 aria-valuetext=50%",
      "aria-valuenow=0 aria-valuetext=0%",
    ],
    ["<span class=value>50%</>", "<span class=value>0%</>"],
  ],
};
/**
 * What a date field's part nodes write differently from the component's own composition
 * (ADR-253), applied to the fixture: the DateInput's box is the DateInput rule's sheet (no
 * `inset` utility class); a range picker's separator is a Text node.
 */
const DATE_PART_MARKUP: Record<string, readonly (readonly [string, string])[]> =
  {
    datefield: [
      ["class=react-aria-DateInput inset", "class=react-aria-DateInput"],
    ],
    timefield: [
      ["class=react-aria-DateInput inset", "class=react-aria-DateInput"],
    ],
    daterangepicker: [
      [
        "<span aria-hidden=true>\u2013</>",
        "<span aria-hidden=true class=react-aria-Text>\u2013</>",
      ],
    ],
  };
/**
 * ADR-256 후속 7: a group's items show the group's value — none by default (before, each item's
 * template showed the palette Checkbox's / Radio's `selected` display state, every box checked
 * and the first Radio picked). Applied to the fixture: the selection marks go, and with no Radio
 * chosen every Radio is in the Tab order (RAC `useRadio`).
 */
const groupItemsUnselected = (type: string, text: string) =>
  type === "checkboxgroup" || type === "radiogroup"
    ? (type === "radiogroup"
        ? text.replace(/tabindex=-1/g, "tabindex=0")
        : text
      )
        .replace(/ data-selected=true/g, "")
        .replace(/data-selected=true /g, "")
        .replace(/ checked=/g, "")
        .replace(
          /<svg aria-hidden=true class=lucide lucide-check [^>]*><path [^>]*><\/><\/>/g,
          "",
        )
    : text;
/**
 * A field's control Group that only places its parts (ADR-256 Phase 6b — a RAC Group carries no
 * fill, border or padding of its own; before, a `plain` SelectTrigger zeroed them).
 */
const expectPaintsNothing = (visual: Readonly<Record<string, unknown>>) => {
  expect([undefined, "transparent"]).toContain(visual.fill);
  for (const key of ["borderWidth", "paddingX", "paddingY"] as const)
    expect([undefined, 0]).toContain(visual[key]);
};
/**
 * ADR-256 Phase 6b: a SearchField's control box is a RAC Group node (its container class kept for
 * the SearchField rule's selector) — RAC's SearchField gives it the field's disabled · invalid.
 */
const fieldGroupMarkup = (markup: string, container: string) => {
  // (The field's root — after a RAC collection's hidden `<template>` line, if any.)
  const root = /^<div [^>]*>/m.exec(markup)?.[0] ?? "";
  const state = ["data-disabled=true", "data-invalid=true"]
    .filter((attribute) => root.includes(` ${attribute}`))
    .map((attribute) => ` ${attribute}`)
    .join("");
  return markup.replace(
    `<div class=${container}>`,
    `<div class=react-aria-Group ${container}${state} data-rac= role=group>`,
  );
};
/**
 * ADR-256 G5 (example 5): the reference's SearchField has no control box — the glyph, the Input and
 * the clear button are the field's own children (its grid places them). Applied to the fixture:
 * the `searchfield-container` element goes, its children stay.
 */
function searchFieldGroupMarkup(markup: string): string {
  // S2 기본 paint를 선택하는 catalog 상태 표식. glyph 내용은 S2 실물 브라우저 검사에서 대조한다.
  markup = markup.replace(
    /(<button [^>]*data-react-aria-pressable=true)/,
    "$1 data-search-field-part=true",
  );
  // (2026-11-13) S2 SearchField: the glyph · Input · clear button sit in its `FieldGroup` — the
  // control Group node, the Input rule's box (`FieldBox`) at the field's size, taking the field's
  // disabled · invalid · read-only and quiet itself (RAC's SearchField gives no `GroupContext`).
  const root =
    /<div class=react-aria-SearchField([^>]*)>/.exec(markup)?.[1] ?? "";
  const flag = (name: string) =>
    new RegExp(` data-${name}=true`).test(root) ? ` data-${name}=true` : "";
  const size = / data-size=(\w+)/.exec(root)?.[1] ?? "M";
  const group = `<div class=react-aria-Group react-aria-FieldBox${flag("disabled")}${flag("invalid")}${flag("quiet")} data-rac=${flag("readonly")} data-size=${size} data-variant=default role=presentation>`;
  return markup.replace("<div class=searchfield-container>", group);
}
/**
 * S2 TextField · TextArea · ColorField · DateField · TimeField (2026-11-14): the Input · DateInput sits in
 * the field's `FieldGroup` — the control Group node, the Input rule's box (`FieldBox`) at the field's
 * size, taking the field's disabled · invalid · read-only and quiet itself. (A date field's RAC
 * `GroupContext` stays its DateInput's — the box takes none of its props.) The box wraps the control
 * element — and a DateInput's hidden form input after it (RAC's DateInput renders both).
 */
function plainFieldBoxMarkup(markup: string, field: string): string {
  const root =
    new RegExp(`<div class=react-aria-${field}([^>]*)>`).exec(markup)?.[1] ??
    "";
  const flag = (name: string) =>
    new RegExp(` data-${name}=true`).test(root) ? ` data-${name}=true` : "";
  const size = / data-size=(\w+)/.exec(root)?.[1] ?? "M";
  const group = `<div class=react-aria-Group react-aria-FieldBox${flag("disabled")}${flag("invalid")}${flag("quiet")} data-rac=${flag("readonly")} data-size=${size} data-variant=default role=presentation>`;
  const start =
    /<(input|textarea)[^>]*class=react-aria-(Input|TextArea)[\s>]|<div[^>]*class=react-aria-DateInput[\s>]/.exec(
      markup,
    )?.index;
  if (start === undefined) return markup;
  // The element's end: its tags balanced (`<x …>` opens, `</>` closes).
  const close = (from: number) => {
    let depth = 0;
    const tag = /<\/>|<[a-z][^>]*>/g;
    tag.lastIndex = from;
    for (let m = tag.exec(markup); m; m = tag.exec(markup)) {
      depth += m[0] === "</>" ? -1 : 1;
      if (depth === 0) return m.index + m[0].length;
    }
    return markup.length;
  };
  let end = close(start);
  const hidden = /^<input class=[^>]* hidden=[^>]*><\/>/.exec(
    markup.slice(end),
  );
  if (hidden) end += hidden[0].length;
  return `${markup.slice(0, start)}${group}${markup.slice(start, end)}</>${markup.slice(end)}`;
}
/**
 * ADR-256 Phase 6d: a ComboBox draws its node tree in RAC's ComboBox — its control box is its RAC
 * Group node (the ComboBox rule's container class kept), RAC's ComboBox gives it the field's
 * disabled · invalid; a quiet ComboBox's root carries `data-quiet` as every node-tree field's does
 * (the shared component's binding dropped `isQuiet`). The closed Popover draws nothing.
 */
const comboBoxGroupMarkup = (markup: string, quiet: boolean) => {
  const grouped = fieldGroupMarkup(markup, "combobox-container");
  return quiet
    ? grouped.replace(
        /(<div class=react-aria-ComboBox[^>]*data-label-position=\w+)/,
        "$1 data-quiet=true",
      )
    : grouped;
};
/**
 * ADR-256 Phase 6c: a Select draws its node tree in RAC's Select — the shared component's own
 * root mark `data-selection-mode` (no sheet reads it; RAC's Select has none) is gone.
 */
const selectNodeTreeMarkup = (markup: string) =>
  markup
    .replace(
      /(<div class=react-aria-Select[^>]*) data-selection-mode=single/,
      "$1",
    )
    // (3ca03f661: the trigger Button marks itself a picker's — `data-picker`, the Button rule's
    //  `isPicker` paint branch; attributes stay sorted.)
    .replace(
      /(<button [^>]*aria-haspopup=listbox[^>]*?)( data-(?:pressed|quiet|rac)=)/,
      "$1 data-picker=true$2",
    );
/**
 * ADR-256 Phase 6e: a DatePicker · DateRangePicker draws its node tree in RAC's picker — the shared
 * component's root mark `data-necessity-indicator` (the Form's mark — no field sheet reads it; no
 * node-tree field carries it) is gone, a quiet picker's root carries `data-quiet` as every node-tree
 * field's does, and a picker without a visible label is named (RAC needs a label or an
 * `aria-label` — before, it had no name). The closed Popover draws nothing.
 */
const datePickerNodeTreeMarkup = (
  markup: string,
  type: string,
  name: string,
) => {
  const root = new RegExp(
    `(<div class=react-aria-${type}[^>]*?) data-necessity-indicator=\\w+`,
  );
  const tree = markup.replace(root, "$1");
  if (name === "quiet")
    return tree.replace(
      new RegExp(
        `(<div class=react-aria-${type}[^>]*data-label-position=\\w+)`,
      ),
      "$1 data-quiet=true",
    );
  if (name !== "no label") return tree;
  // (RAC names the picker's Group by its `aria-label`; a DatePicker's segments name themselves by
  // it too, a range's keep their link to the Group.)
  if (type === "DateRangePicker")
    return tree.replace(
      "aria-describedby aria-labelledby class=react-aria-Group",
      "aria-describedby aria-label=Date Range class=react-aria-Group",
    );
  return tree
    .replace(
      "aria-describedby aria-labelledby class=react-aria-Group",
      "aria-describedby aria-label=Date Picker aria-labelledby class=react-aria-Group",
    )
    .replace(
      /aria-label=((?:month|day|year), ) aria-labelledby/g,
      "aria-label=$1Date Picker",
    );
};
/**
 * ADR-256 Phase 7a · 7b: a ProgressBar · Meter draws its node tree in RAC's component — the same
 * parts, and one without a visible label is named (RAC needs a label or an `aria-label` — before,
 * it had none).
 */
const progressNodeTreeMarkup = (
  markup: string,
  name: string,
  label: string,
) => {
  // RAC 1.22 stopped forwarding Meter's obsolete boolean `progressbar` DOM attribute.
  const current =
    label === "Meter" ? markup.replace(" progressbar>", ">") : markup;
  // (S2 `label &&`: no value text without a label — 2026-11-18.)
  return name === "no label"
    ? current
        .replace(
          /^<div aria-labelledby (aria-valuemax)/,
          `<div aria-label=${label} $1`,
        )
        .replace(/<span class=value>[^<]*<\/>/, "")
    : current;
};
/**
 * ADR-256 Phase 7c: a Slider draws its node tree in RAC's Slider — the track is its own bar (no
 * `.slider-track-bg` element), the fill is RAC's `SliderFill` (was the shared component's
 * `.slider-fill` div), and a Slider without a visible label is named (`aria-label`).
 */
const sliderNodeTreeMarkup = (markup: string, name: string) => {
  const disabled = /class=react-aria-Slider [^>]*data-disabled=true/.test(
    markup,
  );
  // (S2 1.8.2 `Slider.tsx`, 2026-11-18: the fill stands in the bar — `upperTrack`, the
  //  SliderTrackBar node — and the output · fill name their variant for the sheets' disabled color.)
  const tree = markup
    .replace(/<div class=slider-track-bg[^>]*><\/>/, "")
    .replace(
      /<div class=slider-fill[^>]*><\/>/,
      `<div class=react-aria-SliderTrackBar ${disabled ? "data-disabled=true " : ""}data-variant=default><div class=react-aria-SliderFill ${disabled ? "data-disabled=true " : ""}data-orientation=horizontal data-rac= data-variant=default></></>`,
    )
    .replace(
      /(<output aria-live=off class=react-aria-SliderOutput [^>]*?data-rac= )/,
      "$1data-variant=default ",
    )
    // (The value text takes the Slider's size — its own sheet's box and line, 2026-12-30.)
    .replace(
      /(<output [^>]*?data-rac= )/,
      `$1data-size=${/^<div [^>]*data-size=(\w+)/.exec(markup)?.[1] ?? "M"} `,
    );
  // (S2 1.8.2 `Slider.tsx`, 2026-11-18: the label container `div` holds the label row and the top value
  //  text, the field input `div` the track (and the side value text after it).)
  const head = tree.slice(0, tree.indexOf(">") + 1);
  const at = tree.indexOf("<output ");
  const output = /<output [^>]*>[^<]*<\/>/.exec(tree)![0];
  // (the label row — S2 `FieldLabel` — inside the container)
  const labelPart = tree.slice(head.length, at)
    ? `<div class=react-aria-FieldLabel>${tree.slice(head.length, at)}</>`
    : "";
  const track = tree.slice(at + output.length).replace(/<\/>$/, "");
  const side = /data-label-position=side/.test(head);
  const size = /data-size=(\w+)/.exec(head)?.[1] ?? "M";
  const restructured = `${head}<div class=react-aria-SliderLabelContainer>${labelPart}${side ? "" : output}</><div class=react-aria-SliderFieldInput data-size=${size}>${track}${side ? output : ""}</></>`;
  return name === "no label"
    ? restructured.replace(
        /^<div aria-labelledby (class=react-aria-Slider)/,
        "<div aria-label=Slider $1",
      )
    : restructured;
};
/**
 * db5351e4c (2026-11-07, S2 Label inline layout — S2 `FieldLabel`): a field's Label holds its
 * words and necessity mark as inline part nodes — `Text[slot=label-content]`, then (when shown)
 * `Text[slot=necessity-space]` (the NBSP) and `Icon[slot=necessity-icon]` (S2 asterisk) or
 * `Text[slot=necessity-label]` — where the shared Label wrote its text and a
 * `span.necessity-indicator`. Applied to the fixture. The Text parts keep the template's own size
 * mark (`M`); their font is the Label's (inline, from the field's size). A field that names its
 * mark (S2 `includeNecessityIndicatorInAccessibilityName` — CheckboxGroup · Picker) gives the
 * asterisk an `img` role labelled 「(required)」 and does not hide the label words. A Meter ·
 * ProgressBar · TagGroup Label (no necessity) keeps its plain text.
 */
const NECESSITY_NAMED_TYPES = ["checkboxgroup", "select"];
const PLAIN_LABEL_TYPES = ["meter", "progressbar", "taggroup"];
/**
 * S2 `FieldLabel` (2026-11-18 — every labelled origin holds the label row node): the root's own
 * Label sits in `div.react-aria-FieldLabel`. Wraps the first Label child of the outermost element
 * (`<tag …>` opens, `</>` closes); item labels deeper down stay as they are.
 */
/** A field's Label node — in its S2 `FieldLabel` row (2026-11-18), or a direct child. */
function fieldLabelNode<
  T extends { bindingId?: string; children: readonly string[] },
>(records: ReadonlyMap<string, T>, field: { children: readonly string[] }): T {
  for (const id of field.children) {
    const child = records.get(id)!;
    if (child.bindingId === "label") return child;
    if (
      child.bindingId === "fieldlabel" ||
      // (a Slider's label container — S2 `labelContainer`, 2026-11-18)
      child.bindingId === "sliderlabelcontainer"
    )
      return fieldLabelNode(records, child);
  }
  throw new Error("no Label");
}

const fieldLabelRowMarkup = (markup: string) => {
  const tokens = markup.match(/<\/>|<[^>]*>|[^<]+/g) ?? [];
  let depth = 0;
  let start = -1;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    if (token === "</>") {
      depth--;
      if (start >= 0 && depth === 1) {
        return [
          ...tokens.slice(0, start),
          "<div class=react-aria-FieldLabel>",
          ...tokens.slice(start, index + 1),
          "</>",
          ...tokens.slice(index + 1),
        ].join("");
      }
      continue;
    }
    if (!token.startsWith("<")) continue;
    if (start < 0 && depth === 1 && /class=react-aria-Label[ >]/.test(token))
      start = index;
    depth++;
  }
  return markup;
};

const labelInlineMarkup = (markup: string, type: string) => {
  if (PLAIN_LABEL_TYPES.includes(type)) return markup;
  const named = NECESSITY_NAMED_TYPES.includes(type);
  // (2026-11-24 — S2 `Text` has no size of its own: the Label's words inherit the Label's font, no
  //  `data-size`.)
  const text = (slot: string, content: string, hidden = false) =>
    `<span ${hidden ? "aria-hidden=true " : ""}class=react-aria-Text slot=${slot}>${content}</>`;
  return markup.replace(
    /(<(?:label class=react-aria-Label for id|span class=react-aria-Label id)>)([^<]*)(?:<span ((?:aria-hidden=true )?)class=necessity-indicator (icon|label)>([^<]*)<\/>)?<\/>/g,
    (
      _match,
      open: string,
      words: string,
      hidden = "",
      kind = "",
      mark = "",
    ) => {
      const necessity = !kind
        ? ""
        : text("necessity-space", "\u00a0") +
          (kind === "icon"
            ? named
              ? "<span aria-hidden=false aria-label=(required) class=react-aria-Icon data-icon=s2-asterisk role=img slot=necessity-icon></>"
              : "<span aria-hidden=true class=react-aria-Icon data-icon=s2-asterisk slot=necessity-icon></>"
            : text("necessity-label", mark, !named && hidden !== ""));
      // (S2 `FieldLabel`: the NBSP and the mark in one `white-space: nowrap` span.)
      return `${open}${text("label-content", words)}${necessity ? `<span >${necessity}</>` : ""}</>`;
    },
  );
};
/** The S2 asterisk's svg (its glyph is the Icon's `data-icon`; its size is the Canvas ↔ DOM check's). */
const withoutNecessityGlyph = (markup: string) =>
  markup.replace(
    /(slot=necessity-icon>)<svg [^>]*>(?:<path [^>]*><\/>)*<\/>/g,
    "$1",
  );
/**
 * A Select's hidden native select lists the items of its ListBox node (ADR-253 Phase 4 — before,
 * the Preview's Select had no options at all): they are asserted on their own.
 */
const ITEM_OPTION = /<option value=[^ >]+>([^<]*)<\/>/g;
const withoutGlyphs = (structure: string) =>
  structure
    .replace(/<svg [^>]*>(?:<(?:path|circle) [^>]*><\/>)*<\/>/g, "")
    // (A field Button's Icon node carries the Button template's `slot=icon` — S2 IconContext.)
    .replace(
      /<div class=react-aria-Icon(?: data-icon=[\w-]+)?(?: slot=icon)?><\/>/g,
      "",
    )
    // (A SearchField's leading glyph: the component's own wrapper before, the Icon node now.)
    .replace(/<span aria-hidden=true class=search-icon><\/>/g, "")
    // (A Select's trigger glyph: the component's own chevron wrapper before, the Icon node now.)
    .replace(/<span aria-hidden=true class=select-chevron><\/>/g, "");

/** A document's structure: elements, their attributes (sorted) and text, in order. */
function normalize(html: string): string {
  const walk = (element: Element): string => {
    // (A DateInput node's element carries its size like an Input's; so does a range picker's
    // separator Text node.)
    const control =
      ["input", "textarea"].includes(element.tagName.toLowerCase()) ||
      element.classList.contains("react-aria-DateInput") ||
      (element.classList.contains("react-aria-Text") &&
        element.parentElement?.classList.contains("react-aria-Group") === true);
    // A Button node's element carries the Button rule's marks (`button-base` · `data-*`): what
    // its sheet reads, as an Input's `data-size`.
    const button = element.tagName.toLowerCase() === "button";
    const attributes = [...element.attributes]
      .filter(
        (attribute) =>
          attribute.name !== "data-catalog-id" &&
          attribute.name !== "style" &&
          // (… and the quiet state of a quiet field's box — the part rule's `&[data-quiet]`.)
          !(control && ["data-size", "data-quiet"].includes(attribute.name)) &&
          !(button && BUTTON_NODE_MARKS.includes(attribute.name)),
      )
      .map((attribute) =>
        [
          "id",
          "for",
          "aria-labelledby",
          "aria-describedby",
          "aria-controls",
        ].includes(attribute.name)
          ? attribute.name
          : button && attribute.name === "class"
            ? `class=${attribute.value.replace(" button-base", "")}`
            : `${attribute.name}=${attribute.value}`,
      )
      .sort();
    const content = [...element.childNodes].map((child) =>
      child.nodeType === 1 ? walk(child as Element) : child.textContent,
    );
    return `<${element.tagName.toLowerCase()} ${attributes.join(" ")}>${content.join("")}</>`;
  };
  const host = document.createElement("div");
  host.innerHTML = html;
  return [...host.children].map(walk).join("\n");
}

/** The field with the case's props (a prop the field does not take is left out), as the DOM. */
async function render(
  type: string,
  authored: Record<string, string | boolean>,
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr253-parts" as EntryId<"project">,
        name: "ADR-253 parts",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `adr253-parts-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: FIELD,
          definitionId:
            `lib:definition:origin-component-${type}` as LibraryDefinitionId,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [FIELD],
      newId: workspace.newId,
    }),
  );
  for (const [key, value] of Object.entries(authored))
    try {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { [key]: set(value) },
        }),
      );
    } catch {
      return undefined;
    }
  const field = [...workspace.root.domInputs.values()].find(
    (record) => record.sourceId === FIELD,
  )!;
  const html = renderToStaticMarkup(
    // (A DateField · TimeField without a value shows its empty segments — RAC · RSP.)
    renderCatalogDom(workspace.root, field.id),
  );
  return { html, workspace, field };
}

/**
 * 2026-10-14: a required CheckboxGroup's checkboxes are required — RAC reads a grouped item's
 * `isRequired ?? group's` (the items passed `false` before, so the reference markup had none).
 */
const CHECKBOX_INPUT =
  "data-react-aria-pressable=true tabindex=0 type=checkbox";
const REQUIRED_CHECKBOX_INPUT =
  "data-react-aria-pressable=true required= tabindex=0 type=checkbox";

/**
 * 2026-10-14 (user 「slot 호스트 전부」): a placed CheckboxGroup · RadioGroup · TagGroup holds its
 * items as its own nodes — each item's input carries the node's HTML id, and a checkbox's value is the item's
 * record (a node, no longer the template position).
 */
const ownedGroupItems = (markup: string) =>
  markup
    .replace(/(<input [^>]*?) id( [^>]*>| ?>)/g, "$1$2")
    .replace(/value=project:node:[^ >]+/g, "value=<item>")
    // (A TagGroup's Tags too: RAC's key is the item's record.)
    .replace(/data-key=project:node:[^ >]+/g, "data-key=<item>");

/**
 * ADR-308 Phase 1: the Library origin's group items carry authored keys — a Checkbox's `value`, a
 * Tag's `id` (RAC's key) — where the fixture shows the items' records (`<item>`), in order.
 */
const ORIGIN_ITEM_KEYS: Readonly<
  Record<string, readonly [string, readonly string[]]>
> = {
  checkboxgroup: ["value", ["option1", "option2"]],
  taggroup: ["data-key", ["chocolate", "mint", "strawberry", "vanilla"]],
};
const withOriginItemKeys = (type: string, markup: string) => {
  const spec = ORIGIN_ITEM_KEYS[type];
  if (!spec) return markup;
  const [attr, keys] = spec;
  let index = 0;
  return markup.replace(new RegExp(`${attr}=<item>`, "g"), (match) =>
    index < keys.length ? `${attr}=${keys[index++]}` : match,
  );
};

describe("ADR-253 Phase 3 — a field's DOM is the document it composed from its props before", () => {
  const write = process.env.ADR253_WRITE_DOM === "1";
  const fixture: Record<string, string> =
    !write && existsSync(FIXTURE)
      ? (JSON.parse(readFileSync(FIXTURE, "utf8")) as Record<string, string>)
      : {};
  const written: Record<string, string> = {};

  for (const type of TYPES)
    for (const [name, authored] of Object.entries(CASES))
      it(`${type} — ${name}`, async () => {
        const rendered = await render(type, authored);
        // The field does not take the case's prop: no such document.
        if (!rendered) {
          if (!write) expect(fixture[`${type}/${name}`]).toBeUndefined();
          return;
        }
        // (2026-10-28: a field's own Button marks its corner — `data-field-button`, after this
        //  fixture; `s2ButtonPill.test.ts` checks it.)
        const markup = normalize(rendered.html).replace(
          / data-field-button=(?:sm-|picker-|full-)?[A-Z]+/g,
          "",
        );
        if (write) {
          written[`${type}/${name}`] = markup;
          return;
        }
        if (type === "select")
          expect(
            [...markup.matchAll(ITEM_OPTION)].map((match) => match[1]),
          ).toEqual(["Aardvark", "Cat", "Dog", "Kangaroo"]);
        const structure = markup.replace(ITEM_OPTION, "");
        const shown = SHOWN_SINCE[`${type}/${name}`];
        if (!shown) {
          const glyphless = WRAPPED_TYPES.includes(type)
            ? withoutGlyphs
            : type === "taggroup"
              ? // (React's `useId` follows the tree: without the outer div RAC's collection id moves.)
                (text: string) =>
                  text.replace(/react-aria-_R_\w+_/g, "react-aria-_R_")
              : (text: string) => text;
          const fixed = groupItemsUnselected(
            type,
            [
              ...(DATE_PART_MARKUP[type] ?? []),
              ...(S2_DEFAULT_VALUE_MARKUP[type] ?? []),
            ].reduce(
              (text, [before, after]) => text.replaceAll(before, after),
              fixture[`${type}/${name}`],
            ),
          );
          const expected =
            type === "checkboxgroup"
              ? // (The reference's indicator always holds its svg — the unselected one too, hidden
                // by the sheet: G5 examples 7 · 10 · 11.)
                toggleFieldMarkup(fixed, "Checkbox")
                  .replaceAll(
                    "<div class=checkbox></>",
                    `<div class=checkbox>${CHECK_GLYPH}</>`,
                  )
                  .replaceAll(
                    CHECKBOX_INPUT,
                    name.startsWith("required")
                      ? REQUIRED_CHECKBOX_INPUT
                      : CHECKBOX_INPUT,
                  )
              : type === "radiogroup"
                ? // (S2 강조 축 전환 2026-10-10: 그룹 variant 삭제 — `data-radio-variant` 는
                  // shared 컴포넌트 (Builder UI) 만의 attr 이 됐다.)
                  toggleFieldMarkup(fixed, "Radio").replace(
                    " data-radio-variant=default",
                    "",
                  )
                : type === "taggroup"
                  ? tagGroupMarkup(fixed)
                  : type === "searchfield"
                    ? searchFieldGroupMarkup(fixed)
                    : type === "numberfield"
                      ? numberFieldEmptyMarkup(fixed)
                      : type === "select"
                        ? selectNodeTreeMarkup(fixed)
                        : type === "slider"
                          ? sliderNodeTreeMarkup(fixed, name)
                          : type === "progressbar" || type === "meter"
                            ? progressNodeTreeMarkup(
                                fixed,
                                name,
                                type === "meter" ? "Meter" : "Progress",
                              )
                            : type === "combobox"
                              ? fieldBoxGroupMarkup(
                                  comboBoxGroupMarkup(fixed, name === "quiet"),
                                  "ComboBox",
                                )
                              : type === "datepicker"
                                ? fieldBoxGroupMarkup(
                                    datePickerNodeTreeMarkup(
                                      fixed,
                                      "DatePicker",
                                      name,
                                    ),
                                    "DatePicker",
                                  )
                                : type === "daterangepicker"
                                  ? fieldBoxGroupMarkup(
                                      datePickerNodeTreeMarkup(
                                        fixed,
                                        "DateRangePicker",
                                        name,
                                      ),
                                      "DateRangePicker",
                                    )
                                  : type === "textfield" || type === "textarea"
                                    ? plainFieldBoxMarkup(fixed, "TextField")
                                    : type === "colorfield"
                                      ? plainFieldBoxMarkup(fixed, "ColorField")
                                      : type === "datefield"
                                        ? plainFieldBoxMarkup(
                                            fixed,
                                            "DateField",
                                          )
                                        : type === "timefield"
                                          ? plainFieldBoxMarkup(
                                              fixed,
                                              "TimeField",
                                            )
                                          : fixed;
          const owned =
            type === "checkboxgroup" ||
            type === "radiogroup" ||
            type === "taggroup"
              ? ownedGroupItems
              : (text: string) => text;
          // S2 HelpText parts now carry their own generated catalog sheet/state.
          const hints = fieldLabelRowMarkup(labelInlineMarkup(expected, type))
            .replaceAll(
              "class=react-aria-Text id slot=description",
              "class=react-aria-Description data-variant=default id slot=description",
            )
            .replaceAll(
              "class=react-aria-FieldError data-rac= id slot=errorMessage",
              "class=react-aria-FieldError data-rac= data-variant=default id slot=errorMessage",
            );
          // (An invalid field's S2 `FieldErrorIcon` is drawn by the field, not a node — its own check is
          //  `s2FieldErrorIcon.test.tsx`.)
          const withoutErrorIcon = (markup: string) =>
            markup.replace(
              /<div aria-hidden=true class=react-aria-Icon data-field-error-icon=>(?:<svg [^>]*>(?:<path [^>]*><\/>)*<\/>)?<\/>/,
              "",
            );
          expect(
            withoutErrorIcon(
              owned(glyphless(withoutNecessityGlyph(structure))),
            ),
          ).toBe(withOriginItemKeys(type, owned(glyphless(hints))));
          return;
        }
        // The hint the Preview left out before: the part node's element, described to the control.
        expect(structure).not.toBe(fixture[`${type}/${name}`]);
        const host = document.createElement("div");
        host.innerHTML = rendered.html;
        const hint = host.querySelector(shown.selector)!;
        expect(hint?.textContent).toBe(shown.text);
        expect(hint.getAttribute("data-catalog-id")).toMatch(shown.node);
        const describedBy = [...host.querySelectorAll("[aria-describedby]")]
          .flatMap((element) =>
            element.getAttribute("aria-describedby")!.split(" "),
          )
          .filter(Boolean);
        expect(describedBy).toContain(hint.id);
      });

  it.runIf(write)("writes the fixture (the build before Phase 3)", () => {
    writeFileSync(FIXTURE, `${JSON.stringify(written, null, 1)}\n`);
  });

  /** The Label element is the field's Label node (an instance of the Label origin). */
  for (const type of TYPES)
    it.skipIf(write)(
      `${type} — its Label element is its Label node`,
      async () => {
        const rendered = (await render(type, {}))!;
        const { workspace, field } = rendered;
        const label = fieldLabelNode(workspace.root.domInputs, field);
        expect(label.collapsedSourceIds).toEqual([
          "lib:template:component-label",
        ]);
        // Its resolved font is the element's inline style (the Canvas reads the same record).
        const tag = new RegExp(
          `<(?:label|span)[^>]*data-catalog-id="${label.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`,
        ).exec(rendered.html)?.[0];
        expect(tag).toBeDefined();
        expect(tag).toMatch(/font-weight:\s*400/);
        expect(inlineFontPx(tag!)).toBe(Number(label.visual.fontSize));
      },
    );

  /** The Label rule sizes the Label at its field's size (no field rule declares a Label font). */
  for (const type of TYPES)
    it.skipIf(write)(`${type} — its size sizes its Label`, async () => {
      const large = await render(type, { size: "L" });
      const label = fieldLabelNode(
        large!.workspace.root.canvasInputs,
        large!.field,
      );
      expect(label.props.size).toBe("L");
      expect(label.visual.fontSize).toBe(16);
      expect(
        Number(label.visual.lineHeight) * Number(label.visual.fontSize),
      ).toBeCloseTo(20, 5);
      expect(label.visual.fontWeight).toBe(400);
    });

  /**
   * The Label origin is the one place every field's Label takes its style from: an edit there
   * reaches each field's Label on the Canvas and in the DOM, a second edit as well (a value-only
   * step), and a style written on one field's Label stays that Label's.
   */
  for (const type of TYPES)
    it.skipIf(write)(
      `${type} — its Label follows the Label origin, its own style on top`,
      async () => {
        const { workspace, field } = (await render(type, {}))!;
        const label = () => {
          const record = fieldLabelNode(
            workspace.root.domInputs,
            workspace.root.domInputs.get(field.id)!,
          );
          return {
            dom: record,
            canvas: workspace.root.canvasInputs.get(record.id)!,
          };
        };
        const originColor = (value: string) =>
          workspace.execute(
            setLibraryDefault({
              definitionId: LABEL_ORIGIN,
              scope: "visual",
              key: "color",
              write: set(value),
              newId: workspace.newId,
            }),
          );
        for (const color of ["#ff0000", "#0000ff"]) {
          originColor(color);
          expect(label().canvas.visual.color).toBe(color);
          expect(label().dom.visual.color).toBe(color);
        }
        const html = () =>
          renderToStaticMarkup(renderCatalogDom(workspace.root, field.id));
        expect(html()).toMatch(
          /<(label|span)[^>]*style="[^"]*color:\s*#0000ff/,
        );
        // The Label's style is its own to edit (the Styles panel's target), its text the field's.
        const graph = workspace.runtime.graph;
        const records = workspace.root.domInputs;
        expect(
          catalogSubpartOwnerType(graph, records, label().dom.id, "style"),
        ).toBeNull();
        expect(
          catalogSubpartOwnerType(graph, records, label().dom.id, "all"),
        ).not.toBeNull();
        workspace.execute(
          setFields({
            targets: [workspace.itemOfRecord(label().dom.id)!.target],
            visual: { color: set("#00aa00") },
          }),
        );
        expect(label().canvas.visual.color).toBe("#00aa00");
        expect(html()).toMatch(
          /<(label|span)[^>]*style="[^"]*color:\s*#00aa00/,
        );
        // The origin edited again: the Label that wrote its own color keeps it.
        originColor("#123456");
        expect(label().canvas.visual.color).toBe("#00aa00");
      },
    );

  /**
   * The hint parts (FieldError · Description): instances of their origins. The Canvas shows the
   * Description while the field has one and the FieldError while the field is invalid with a
   * message — the DOM leaves both to RAC inside the field's context.
   */
  for (const type of HINT_TYPES)
    it.skipIf(write)(
      `${type} — its Description · FieldError are part nodes`,
      async () => {
        const { workspace, field } = (await render(type, {}))!;
        const part = (binding: string) => {
          const record = workspace.root.canvasInputs
            .get(field.id)!
            .children.map((id) => workspace.root.canvasInputs.get(id)!)
            .find((child) => child.bindingId === binding)!;
          return record;
        };
        const write = (props: Record<string, string | boolean>) =>
          workspace.execute(
            setFields({
              targets: [{ kind: "node", id: FIELD }],
              props: Object.fromEntries(
                Object.entries(props).map(([key, value]) => [key, set(value)]),
              ),
            }),
          );
        expect(part("description").collapsedSourceIds).toEqual([
          "lib:template:component-description",
        ]);
        expect(part("fielderror").collapsedSourceIds).toEqual([
          "lib:template:component-fielderror",
        ]);
        // At rest: neither shows.
        expect(part("description").hidden).toBe(true);
        expect(part("fielderror").hidden).toBe(true);
        write({ description: "Help text" });
        expect(part("description").hidden).toBeUndefined();
        expect(part("description").props.children).toBe("Help text");
        // Invalid without a message: nothing to show (RAC renders its own errors at run time).
        write({ isInvalid: true });
        expect(part("fielderror").hidden).toBe(true);
        write({ errorMessage: "Not valid" });
        expect(part("fielderror").hidden).toBeUndefined();
        expect(part("fielderror").props.children).toBe("Not valid");
        // S2 HelpText uses the same controlFont as the field (M = 14, L = 16).
        for (const binding of ["description", "fielderror"]) {
          expect(part(binding).props.size).toBe("M");
          expect(part(binding).visual.fontSize).toBe(14);
        }
        write({ size: "L" });
        for (const binding of ["description", "fielderror"])
          expect(part(binding).visual.fontSize).toBe(16);
        // The origins are the one place their style comes from; the part's own style stays on top.
        for (const [origin, binding] of [
          [DESCRIPTION_ORIGIN, "description"],
          [FIELD_ERROR_ORIGIN, "fielderror"],
        ] as const) {
          for (const color of ["#ff0000", "#0000ff"]) {
            workspace.execute(
              setLibraryDefault({
                definitionId: origin,
                scope: "visual",
                key: "color",
                write: set(color),
                newId: workspace.newId,
              }),
            );
            expect(part(binding).visual.color).toBe(color);
            expect(
              workspace.root.domInputs.get(part(binding).id)!.visual.color,
            ).toBe(color);
          }
          expect(
            catalogSubpartOwnerType(
              workspace.runtime.graph,
              workspace.root.domInputs,
              part(binding).id,
              "style",
            ),
          ).toBeNull();
          expect(
            catalogSubpartOwnerType(
              workspace.runtime.graph,
              workspace.root.domInputs,
              part(binding).id,
              "all",
            ),
          ).not.toBeNull();
        }
        write({ description: "", isInvalid: false });
        expect(part("description").hidden).toBe(true);
        expect(part("fielderror").hidden).toBe(true);
        // The DOM: the same nodes' elements, with the origin's color.
        write({ description: "Help text", isInvalid: true });
        for (const binding of ["description", "fielderror"]) {
          workspace.execute(
            setFields({
              targets: [workspace.positionOfRecord(field.id)!.target],
              props: { isInvalid: set(binding === "fielderror") },
            }),
          );
          const html = renderToStaticMarkup(
            renderCatalogDom(workspace.root, field.id),
          );
          const id = part(binding).id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          expect(html).toMatch(
            new RegExp(
              `<span[^>]*data-catalog-id="${id}"[^>]*style="[^"]*color:\\s*#0000ff`,
            ),
          );
        }
      },
    );

  /**
   * The control (Input): an instance of the Input origin, drawn in the DOM by its own node — a RAC
   * Input inside the field's context. Its box is the Input rule's sheet at the field's size
   * (`data-size`); the element's inline style carries only what the document wrote.
   */
  for (const type of INPUT_TYPES)
    it.skipIf(write)(`${type} — its control is its Input node`, async () => {
      const rendered = (await render(type, {}))!;
      const { workspace, field } = rendered;
      // (S2 `FieldGroup`, 2026-11-14: the Input sits in the field's box Group.)
      const group = () =>
        workspace.root.canvasInputs
          .get(field.id)!
          .children.map((id) => workspace.root.canvasInputs.get(id)!)
          .find((child) => workspace.root.typeOf(child) === "Group")!;
      const input = () =>
        group()
          .children.map((id) => workspace.root.canvasInputs.get(id)!)
          .find((child) => child.ruleId === "Input")!;
      const element = (html: string) => {
        const host = document.createElement("div");
        host.innerHTML = html;
        return host.querySelector<HTMLElement>(
          `[data-catalog-id="${input().id}"]`,
        )!;
      };
      const html = () =>
        renderToStaticMarkup(renderCatalogDom(workspace.root, field.id));
      expect(input().collapsedSourceIds).toEqual([
        "lib:template:component-input",
      ]);
      // The element: the control RAC wires to the field (id ← the Label's `for`), sized by the
      // rule's sheet — in the box it lays its own down inline (transparent, no border · padding),
      // no resolved font inline.
      const control = element(html());
      expect(control.tagName).toBe(type === "textarea" ? "TEXTAREA" : "INPUT");
      expect(control.getAttribute("data-size")).toBe("M");
      expect(control.getAttribute("style") ?? "").not.toMatch(/font-size/);
      expect(control.getAttribute("style") ?? "").toMatch(
        /background:\s*transparent/,
      );
      expect(control.parentElement!.className).toContain("react-aria-FieldBox");
      // The Input rule sizes it at the field's size (no field rule declares an Input shape).
      expect(input().props.size).toBe("M");
      expect(input().visual).toMatchObject({
        paddingY: 5,
        paddingX: 12,
        fontSize: 14,
        radius: 8,
        borderWidth: 2,
      });
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { size: set("L") },
        }),
      );
      expect(input().props.size).toBe("L");
      expect(input().visual).toMatchObject({
        paddingY: 8,
        // (ADR-295 Phase 3c-3: S2 `edge-to-text` — the field height 40 × 3/8)
        paddingX: 15,
        fontSize: 16,
        radius: 9,
      });
      expect(
        Number(input().visual.lineHeight) * Number(input().visual.fontSize),
      ).toBeCloseTo(20, 5);
      expect(element(html()).getAttribute("data-size")).toBe("L");
      // The Input origin is the one place its style comes from — a second edit as well — and it
      // reaches the element as inline style over the sheet.
      for (const color of ["#ff0000", "#0000ff"]) {
        workspace.execute(
          setLibraryDefault({
            definitionId: INPUT_ORIGIN,
            scope: "visual",
            key: "borderColor",
            write: set(color),
            newId: workspace.newId,
          }),
        );
        expect(input().visual.borderColor).toBe(color);
        expect(
          workspace.root.domInputs.get(input().id)!.visual.borderColor,
        ).toBe(color);
      }
      expect(element(html()).getAttribute("style")).toMatch(
        /border-color:\s*#0000ff/,
      );
      // Its style is its own to edit; its text (placeholder · type) is the field's.
      const graph = workspace.runtime.graph;
      const records = workspace.root.domInputs;
      expect(
        catalogSubpartOwnerType(graph, records, input().id, "style"),
      ).toBeNull();
      expect(
        catalogSubpartOwnerType(graph, records, input().id, "all"),
      ).not.toBeNull();
      workspace.execute(
        setFields({
          targets: [workspace.itemOfRecord(input().id)!.target],
          visual: { borderColor: set("#00aa00") },
        }),
      );
      expect(input().visual.borderColor).toBe("#00aa00");
      expect(element(html()).getAttribute("style")).toMatch(
        /border-color:\s*#00aa00/,
      );
      workspace.execute(
        setLibraryDefault({
          definitionId: INPUT_ORIGIN,
          scope: "visual",
          key: "borderColor",
          write: set("#123456"),
          newId: workspace.newId,
        }),
      );
      expect(input().visual.borderColor).toBe("#00aa00");
    });

  /**
   * A NumberField's control: the Group (the wrapper node — placement only) holds an instance of the
   * Input origin and two instances of the Button origin, each drawn in the DOM by its own node
   * inside the field's RAC context. The steppers keep what that context gives them (their slot's
   * press handlers, disabled at the value's limit or with the field).
   */
  it.skipIf(write)(
    "numberfield — its Group holds an Input instance and two Button instances",
    async () => {
      const { workspace, field } = (await render("numberfield", {}))!;
      const records = workspace.root.canvasInputs;
      const typeOf = (id: string) =>
        workspace.runtime.graph.getDefinition(
          records.get(id)!.definitionId as LibraryDefinitionId,
        )!.name;
      const wrapper = () =>
        records
          .get(field.id)!
          .children.map((id) => records.get(id)!)
          .find((child) => typeOf(child.id) === "Group")!;
      const parts = () => wrapper().children.map((id) => records.get(id)!);
      const html = () =>
        renderToStaticMarkup(renderCatalogDom(workspace.root, field.id));
      const host = () => {
        const element = document.createElement("div");
        element.innerHTML = html();
        return element;
      };
      const rect = (id: string) =>
        workspace.root.getGeometry([id]).get(id) as {
          x: number;
          y: number;
          width: number;
          height: number;
        };
      // The wrapper paints nothing; its parts are the origins' instances.
      expectPaintsNothing(wrapper().visual);
      expect(parts().map((part) => typeOf(part.id))).toEqual([
        "Input",
        "Button",
        "Button",
      ]);
      expect(parts().map((part) => part.collapsedSourceIds)).toEqual([
        ["lib:template:component-input"],
        ["lib:template:component-button"],
        ["lib:template:component-button"],
      ]);
      const [input, decrement, increment] = parts();
      // Canvas (S2 NumberField): the Group is the box (32, border 2), the Input fills its row; a
      // stepper is the S2 field-button square (md 20) centred in the row; its glyph (an Icon node)
      // is centered in it.
      const group = rect(wrapper().id);
      expect(group.height).toBe(32);
      for (const stepper of [decrement, increment]) {
        // (centred in the 28px row inside the 2px border: 2 + (28 − 20) / 2)
        expect(rect(stepper.id)).toMatchObject({ width: 20, height: 20, y: 6 });
        expect(stepper.props).toMatchObject({
          variant: "secondary",
          size: "M",
        });
        // (ADR-276: the glyph is the Button origin's own `{icon}` position, filled by the stepper's
        //  `icon` prop — one Icon, not a second Icon child added beside the unfilled one.)
        const icons = stepper.children
          .map((id) => records.get(id)!)
          .filter((child) => typeOf(child.id) === "Icon");
        expect(icons).toHaveLength(1);
        expect(icons[0]!.props.iconName).toBe(
          stepper === decrement ? "minus" : "plus",
        );
        const glyph = icons[0]!;
        expect(glyph.hidden).toBeFalsy();
        // (The field buttons' glyph size — md 16, 사용자 2026-11-13.)
        expect(glyph.visual.iconSize).toBe(16);
        // (A record's box is from its parent's — centred in the 20 square.)
        const icon = rect(glyph.id);
        expect(icon).toMatchObject({ x: 2, width: 16 });
        expect(icon.y * 2 + icon.height).toBe(20);
      }
      // S2: `text-to-control` (md 10) after the value — the Input's end padding 6 + the Group's gap 4
      // — the stepper gap (md 4), the end padding (md 4) inside the box's 2px border.
      expect(rect(decrement.id).x).toBe(
        rect(input.id).x + rect(input.id).width + 4,
      );
      expect(rect(increment.id).x).toBe(
        rect(decrement.id).x + rect(decrement.id).width + 4,
      );
      expect(rect(increment.id).x + 20).toBe(group.width - 2 - 4);
      // The steppers' S2 `controlBorderRadius('sm')` corner is the Button rule's `sm-<size>` block (the
      // derived `fieldButton`), not a template value (2026-12-05 — it follows the field's size).
      expect(decrement.derivedProps?.fieldButton).toBe("sm-M");
      expect(increment.derivedProps?.fieldButton).toBe("sm-M");
      // DOM: the Group's children are those nodes' elements, in order.
      const groupElement = host().querySelector(".react-aria-Group")!;
      expect(
        [...groupElement.children].map((child) =>
          child.getAttribute("data-catalog-id"),
        ),
      ).toEqual(parts().map((part) => part.id));
      const stepperElements = () => [
        ...host().querySelectorAll<HTMLElement>(".react-aria-Group > button"),
      ];
      expect(stepperElements().map((button) => button.slot)).toEqual([
        "decrement",
        "increment",
      ]);
      for (const button of stepperElements()) {
        expect(button.getAttribute("data-variant")).toBe("secondary");
        expect(button.getAttribute("data-size")).toBe("M");
        expect(button.querySelector(".react-aria-Icon svg")).not.toBeNull();
      }
      // Their paint is the Button rule's sheet (hover · pressed · disabled change it): no rest
      // color inline.
      for (const button of stepperElements())
        expect(button.getAttribute("style") ?? "").not.toMatch(
          /background-color|border-color|(^|;)color:/,
        );
      // RAC's context reaches them (nothing the document did not write is passed): without a value
      // both move (S2 — an empty input); the value 0 is the minimum — decrease is disabled,
      // increase is not; a disabled field disables both.
      expect(
        stepperElements().map((button) => button.hasAttribute("disabled")),
      ).toEqual([false, false]);
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { value: set("0") as never },
        }),
      );
      expect(
        stepperElements().map((button) => button.hasAttribute("disabled")),
      ).toEqual([true, false]);
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { minValue: set(-5) as never, isDisabled: set(false) },
        }),
      );
      expect(
        stepperElements().map((button) => button.hasAttribute("disabled")),
      ).toEqual([false, false]);
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { isDisabled: set(true) },
        }),
      );
      expect(
        stepperElements().map((button) => button.hasAttribute("disabled")),
      ).toEqual([true, true]);
      // (2026-11-09) A disabled field's steppers are disabled buttons: S2 NumberField paints them
      // with the disabled color. The DOM leaves the paint to the sheet's `[data-disabled]` block
      // (no rest paint inline — RAC's context props are not authored); the Canvas reads the same
      // state (`isDisabled` derived from the field) and the glyph takes its button's color.
      for (const button of stepperElements()) {
        expect(button.getAttribute("data-disabled")).toBe("true");
        expect(button.getAttribute("style") ?? "").not.toMatch(
          /background-color|(^|;)color:|opacity/,
        );
        expect(
          button.querySelector(".react-aria-Icon")!.getAttribute("style"),
        ).toMatch(/(^|;)color:\s*inherit/);
      }
      for (const stepper of parts().slice(1)) {
        expect(stepper.derivedProps).toMatchObject({ isDisabled: true });
        const glyph = stepper.children
          .map((id) => records.get(id)!)
          .find((child) => !child.hidden)!;
        expect(glyph.derivedProps?.color).toBe(
          resolveToken("{color.disabled-content}", "light"),
        );
      }
      expect(parts().map((part) => part.visual.opacity)).toEqual([
        undefined,
        undefined,
        undefined,
      ]);
      // The field's size reaches the parts through the wrapper.
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { size: set("XL"), isDisabled: set(false) },
        }),
      );
      expect(parts().map((part) => part.props.size)).toEqual([
        "XL",
        "XL",
        "XL",
      ]);
      // (S2 NumberField XL: the field-button square 32 in the 48 box; the stepper glyph 20 — 사용자 2026-11-13.)
      expect(rect(parts()[1]!.id)).toMatchObject({ width: 32, height: 32 });
      expect(
        parts()[1]!
          .children.map((id) => records.get(id)!)
          .find((child) => typeOf(child.id) === "Icon" && !child.hidden)!.visual
          .iconSize,
      ).toBe(20);
      expect(rect(wrapper().id).height).toBe(48);
      // The origins are where their style comes from: the Button origin's reaches the steppers,
      // the Input origin's the value — on the Canvas and in the DOM.
      workspace.execute(
        setLibraryDefault({
          definitionId:
            "lib:definition:origin-component-button" as LibraryDefinitionId,
          scope: "visual",
          key: "fill",
          write: set("#ff0000"),
          newId: workspace.newId,
        }),
      );
      workspace.execute(
        setLibraryDefault({
          definitionId: INPUT_ORIGIN,
          scope: "visual",
          key: "borderColor",
          write: set("#0000ff"),
          newId: workspace.newId,
        }),
      );
      expect(
        parts().map((part) => part.visual.fill ?? part.visual.borderColor),
      ).toEqual(["#0000ff", "#ff0000", "#ff0000"]);
      for (const button of stepperElements())
        expect(button.getAttribute("style")).toMatch(
          /background-color:\s*#ff0000/,
        );
      expect(
        host()
          .querySelector(".react-aria-Group > input")!
          .getAttribute("style"),
      ).toMatch(/border-color:\s*#0000ff/);
      // The Input's text (placeholder · type) is the field's; its style and a stepper's are their
      // own; the wrapper stays the field's.
      const graph = workspace.runtime.graph;
      const dom = workspace.root.domInputs;
      expect(
        catalogSubpartOwnerType(graph, dom, parts()[0]!.id, "style"),
      ).toBeNull();
      expect(catalogSubpartOwnerType(graph, dom, parts()[0]!.id, "all")).toBe(
        "NumberField",
      );
      expect(
        catalogSubpartOwnerType(graph, dom, parts()[1]!.id, "style"),
      ).toBeNull();
      // (S2 NumberField: the Group is the field's box — `CATALOG_BOXED_FIELDS` — its own style is
      //  edited directly, not from the field.)
      expect(
        catalogSubpartOwnerType(graph, dom, wrapper().id, "style"),
      ).toBeNull();
      expect(
        catalogSubpartOwnerType(graph, dom, wrapper().id, "all"),
      ).toBeNull();
    },
  );

  /**
   * A ComboBox's control: the container (the wrapper node — placement only) holds an instance of
   * the Input origin, which draws the box with room for the button at its end, and an instance of
   * the FieldButton origin (an instance of the Button origin with the field button's shape) laid
   * over that room. Both are drawn in the DOM by their own nodes inside the ComboBox's context.
   */
  it.skipIf(write)(
    "combobox — its container holds an Input instance and a FieldButton instance",
    async () => {
      const { workspace, field } = (await render("combobox", {}))!;
      const records = workspace.root.canvasInputs;
      const typeOf = (id: string) =>
        workspace.runtime.graph.getDefinition(
          records.get(id)!.definitionId as LibraryDefinitionId,
        )!.name;
      const wrapper = () =>
        records
          .get(field.id)!
          .children.map((id) => records.get(id)!)
          .find((child) => typeOf(child.id) === "Group")!;
      const parts = () => wrapper().children.map((id) => records.get(id)!);
      const host = () => {
        const element = document.createElement("div");
        element.innerHTML = renderToStaticMarkup(
          renderCatalogDom(workspace.root, field.id),
        );
        return element;
      };
      const rect = (id: string) =>
        workspace.root.getGeometry([id]).get(id) as {
          x: number;
          y: number;
          width: number;
          height: number;
        };
      expectPaintsNothing(wrapper().visual);
      expect(parts().map((part) => typeOf(part.id))).toEqual([
        "Input",
        "Button",
      ]);
      expect(parts().map((part) => part.collapsedSourceIds)).toEqual([
        ["lib:template:component-input"],
        ["lib:template:component-fieldbutton", "lib:template:component-button"],
      ]);
      const [input, button] = parts();
      // Canvas (S2 ComboBox, 2026-11-13 — no margins): the Group is the box (32, border 2,
      //   `edge-to-text` 12, end padding height × 3/16 − border = 4, gap 4 — 사용자); the Input fills the
      //   row with its box laid down and no end padding (사용자); the button is the S2 field button
      //   square (md 20) after the gap, centred in the row.
      const group = rect(wrapper().id);
      expect(group.height).toBe(32);
      expect(rect(input.id)).toMatchObject({ x: 14, width: group.width - 44 });
      expect(workspace.root.getLayoutInput(input.id)).toMatchObject({
        paddingLeft: "0px",
        paddingRight: "0px",
      });
      expect(rect(button.id)).toMatchObject({
        x: rect(input.id).x + rect(input.id).width + 4,
        y: 6,
        width: 20,
        height: 20,
      });
      // (the end padding 4 inside the 2px border)
      expect(group.width - (rect(button.id).x + 20)).toBe(6);
      expect(button.visual).toMatchObject({
        fill: "var(--accent-subtle)",
        borderWidth: 0,
      });
      // (its corner: the Button rule's `sm-<size>` block — S2 `controlBorderRadius('sm')`)
      expect(button.derivedProps?.fieldButton).toBe("sm-M");
      const glyph = records.get(button.children[0]!)!;
      expect(glyph.props.iconName).toBe("chevron-down");
      // (M 16, centred in the 20 square — 사용자 2026-11-13.)
      expect(rect(glyph.id)).toMatchObject({ x: 2, y: 2, width: 16 });
      // The field's `placeholder` and `iconName` reach the parts (template bindings).
      expect(input.props.placeholder).toBe("Type or select...");
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { placeholder: set("Pick one"), iconName: set("search") },
        }),
      );
      expect(parts()[0]!.props.placeholder).toBe("Pick one");
      expect(records.get(parts()[1]!.children[0]!)!.props.iconName).toBe(
        "search",
      );
      // DOM: the container's children are those nodes' elements; the Input is the combobox RAC
      // wires, the button its trigger. The button's authored fill goes inline over every state, as
      // the Canvas paints it (ADR-297 — the `.button-base` variables skip catalog nodes).
      const container = host().querySelector(
        ".combobox-container:not(template *)",
      )!;
      expect(
        [...container.children].map((child) =>
          child.getAttribute("data-catalog-id"),
        ),
      ).toEqual(parts().map((part) => part.id));
      const inputElement = container.querySelector("input")!;
      expect(inputElement.getAttribute("role")).toBe("combobox");
      expect(inputElement.getAttribute("placeholder")).toBe("Pick one");
      expect(inputElement.getAttribute("data-size")).toBe("M");
      const buttonElement = container.querySelector("button")!;
      expect(buttonElement.getAttribute("aria-haspopup")).toBe("listbox");
      const style = buttonElement.getAttribute("style")!;
      expect(style).toMatch(/background-color:\s*var\(--accent-subtle\)/);
      expect(style).not.toMatch(/--button-color|border-color/);
      // (20388ea2e, 2026-11-02: the Button sheet's rest border is S2's — 0 for a fill Button, 2 only
      //  for `outline` — so the FieldButton has no border to remove: nothing is written out.)
      expect(style).not.toMatch(/border-width/);
      // (S2 ComboBox, 2026-11-13: no margin — the button follows the Input in the box; its
      //  `text-to-control` room is the Input's end padding.)
      expect(style).not.toMatch(/margin-(left|inline-start):\s*(?!0)/);
      expect(
        inputElement.closest("[data-catalog-id]")!.getAttribute("style") ?? "",
      ).toMatch(/padding-right:\s*0(px)?(;|$)/);
      // The field's size reaches the parts.
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { size: set("XL") },
        }),
      );
      expect(parts().map((part) => part.props.size)).toEqual(["XL", "XL"]);
      // (ADR-295: the box is the S2 control height 48, the button S2's field button XL 32 — Phase 3c-2.)
      expect(rect(parts()[1]!.id)).toMatchObject({
        width: 32,
        height: 32,
        y: 8,
      });
      // (S2: the box's end padding 48 × 3/16 − 2 = 7 after the square; the Input's end padding
      //  `text-to-control` 18 × 10/14 before it.)
      const xlGroup = rect(wrapper().id);
      expect(xlGroup.width - (rect(parts()[1]!.id).x + 32)).toBe(2 + 7);
      expect(
        Number.parseFloat(
          String(workspace.root.getLayoutInput(parts()[0]!.id)?.paddingRight),
        ),
      ).toBe(0);
      // The FieldButton origin is where the button's shape comes from; it is itself an instance
      // of the Button origin, whose style reaches it under the FieldButton's own.
      workspace.execute(
        setLibraryDefault({
          definitionId:
            "lib:definition:origin-component-fieldbutton" as LibraryDefinitionId,
          scope: "visual",
          key: "fill",
          write: set("#ff0000"),
          newId: workspace.newId,
        }),
      );
      workspace.execute(
        setLibraryDefault({
          definitionId:
            "lib:definition:origin-component-button" as LibraryDefinitionId,
          scope: "visual",
          key: "color",
          write: set("#00aa00"),
          newId: workspace.newId,
        }),
      );
      workspace.execute(
        setLibraryDefault({
          definitionId:
            "lib:definition:origin-component-button" as LibraryDefinitionId,
          scope: "visual",
          key: "fill",
          write: set("#0000ff"),
          newId: workspace.newId,
        }),
      );
      expect(parts()[1]!.visual).toMatchObject({
        fill: "#ff0000",
        color: "#00aa00",
      });
      const edited = host()
        .querySelector(".combobox-container:not(template *) button")!
        .getAttribute("style")!;
      expect(edited).toMatch(/background-color:\s*#ff0000/);
      expect(edited).toMatch(/(^|;)color:\s*#00aa00/);
      // Edit axes: the Input's text is the field's, its style and the button's are their own.
      const graph = workspace.runtime.graph;
      const dom = workspace.root.domInputs;
      expect(
        catalogSubpartOwnerType(graph, dom, parts()[0]!.id, "style"),
      ).toBeNull();
      expect(catalogSubpartOwnerType(graph, dom, parts()[0]!.id, "all")).toBe(
        "ComboBox",
      );
      expect(
        catalogSubpartOwnerType(graph, dom, parts()[1]!.id, "style"),
      ).toBeNull();
    },
  );

  /**
   * A Select's control: RAC's trigger is the Button itself, so the trigger node is an instance of
   * the Button origin (secondary) — its paint and states are the Button rule's — holding the value
   * (RAC `SelectValue`, the field's own sub-part) and the glyph (an Icon node). The field places
   * it: full width, a smaller end padding beside the glyph, the value ↔ glyph gap.
   */
  it.skipIf(write)(
    "select — its trigger is a Button instance holding the value and the glyph",
    async () => {
      const { workspace, field } = (await render("select", {}))!;
      const records = workspace.root.canvasInputs;
      const typeOf = (id: string) =>
        workspace.runtime.graph.getDefinition(
          records.get(id)!.definitionId as LibraryDefinitionId,
        )!.name;
      const trigger = () =>
        records
          .get(field.id)!
          .children.map((id) => records.get(id)!)
          .find((child) => typeOf(child.id) === "Button")!;
      const parts = () => trigger().children.map((id) => records.get(id)!);
      const host = () => {
        const element = document.createElement("div");
        element.innerHTML = renderToStaticMarkup(
          renderCatalogDom(workspace.root, field.id),
        );
        return element;
      };
      const rect = (id: string) =>
        workspace.root.getGeometry([id]).get(id) as {
          x: number;
          y: number;
          width: number;
          height: number;
        };
      expect(trigger().collapsedSourceIds).toEqual([
        "lib:template:component-button",
      ]);
      expect(trigger().props).toMatchObject({ variant: "secondary" });
      // (ADR-276: the Button origin's own Icon{icon} · Text{label} positions come first — both
      // hidden here: the trigger passes no `icon` and an empty `label`.)
      expect(
        parts()
          .filter((part) => !part.hidden)
          .map((part) => typeOf(part.id)),
      ).toEqual(["SelectValue", "Icon"]);
      // Canvas: the trigger fills the field; the value fills the trigger up to the glyph, 4px
      // before it; the glyph sits 8px inside the end (사용자 2026-10-13 「M 8 → 4」 · 2026-11-13 「→ 7」 · 「→ 8」). The start is S2
      // Picker's `edge-to-text` (32 × 3/8 = 12 — ADR-295 Phase 3c-3), not the Button's `pill` (16).
      const width = rect(field.id).width;
      expect(rect(trigger().id)).toMatchObject({ x: 0, width });
      expect(trigger().visual).toMatchObject({
        width: "100%",
        minWidth: 0,
        paddingX: 16,
        paddingLeft: 12,
        paddingRight: 8,
        gap: 4,
        // (20388ea2e, 2026-11-02: S2 field buttons have no border — S2 Picker `borderStyle: none`;
        //  the Button rule's `fieldButton` branch is 0, so the edges below are the padding only.)
        borderWidth: 0,
      });
      // (3c-3b: the start keeps its length ref — the DOM writes the height × 3/8 over the device variables.)
      expect(catalogResolvedTokenRef(trigger().visual, "paddingLeft")).toBe(
        "{length.size.height.M*3/8}",
      );
      const shownParts = () => parts().filter((part) => !part.hidden);
      const [value, glyph] = shownParts();
      // (M 16 — 사용자 2026-11-13.)
      expect(rect(glyph.id)).toMatchObject({
        x: width - 8 - 16,
        width: 16,
        height: 16,
      });
      expect(rect(value.id)).toMatchObject({
        x: 12,
        width: width - 12 - 8 - 16 - 4,
      });
      expect(value.visual.fontSize).toBe(14);
      // (The value keeps its own weight: it does not take the trigger Button's 500.)
      expect(value.visual.fontWeight).toBe(400);
      // The field's `placeholder` and `iconName` reach the parts (template bindings — the value's
      // text; its own `placeholder` prop went 2026-10-09: RAC reads the Select's).
      expect(value.props).toMatchObject({
        children: "Choose an option...",
      });
      expect(glyph.props.iconName).toBe("chevron-down");
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { placeholder: set("Pick one"), iconName: set("search") },
        }),
      );
      expect(shownParts()[0]!.props).toMatchObject({
        children: "Pick one",
      });
      expect(shownParts()[1]!.props.iconName).toBe("search");
      // DOM: the trigger element is the Button node's (RAC wires it as the Select's trigger); its
      // children are the value (RAC `SelectValue` — RAC writes the placeholder) and the glyph.
      const button = () => host().querySelector(".react-aria-Select > button")!;
      expect(button().getAttribute("data-catalog-id")).toBe(trigger().id);
      expect(button().getAttribute("aria-haspopup")).toBe("listbox");
      // (71922bd0f, 2026-11-05: a picker's trigger is marked `data-picker` — the Button rule's
      //  `isPicker` paint — and leaves the filled `.button-base` paint off, as a quiet one does.)
      expect(button().className).not.toContain("button-base");
      expect(button().getAttribute("data-picker")).toBe("true");
      expect(button().getAttribute("data-variant")).toBe("secondary");
      expect(
        [...button().children].map((child) =>
          child.getAttribute("data-catalog-id"),
        ),
      ).toEqual(shownParts().map((part) => part.id));
      const valueElement = button().querySelector(".react-aria-SelectValue")!;
      expect(valueElement.textContent).toBe("Pick one");
      expect(valueElement.hasAttribute("data-placeholder")).toBe(true);
      // (Its color is the trigger's, the placeholder paint the field sheet's: no resting color is
      //  pinned inline — 71922bd0f writes `color: inherit` so it follows the trigger's state paint.)
      expect(valueElement.getAttribute("style")).not.toMatch(
        /(^|;)\s*color:\s*(?!inherit(;|$))/,
      );
      expect(valueElement.getAttribute("style")).toMatch(/font-weight:\s*400/);
      const style = button().getAttribute("style")!;
      expect(style).toMatch(/(^|;)width:\s*100%/);
      expect(style).toMatch(/padding-right:\s*8px/);
      expect(style).toMatch(/column-gap:\s*4px/);
      // (A Button's rest paint is its sheet's: hover, pressed and focus are the Button rule's.)
      expect(style).not.toMatch(/background-color|border-color|opacity/);
      // A disabled field: RAC disables the trigger, and its paint is the sheet's
      // `[data-picker][data-disabled]` (S2 Picker's disabled color) — no rest color inline over it
      // (2026-11-09: RAC's context `isDisabled` read as an authored #292929, the Canvas gray).
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { isDisabled: set(true) },
        }),
      );
      expect(button().hasAttribute("disabled")).toBe(true);
      expect(button().getAttribute("style")).not.toMatch(
        /background-color|(^|;)color:|opacity/,
      );
      const disabledContent = resolveToken("{color.disabled-content}", "light");
      for (const part of shownParts())
        expect(part.derivedProps?.color).toBe(disabledContent);
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { isDisabled: set(false) },
        }),
      );
      // The value's style is the node's own (the DOM draws that node): a style written on it
      // reaches the Canvas record and the DOM element. Only its text is the Select's.
      const valueId = shownParts()[0]!.id;
      expect(
        catalogSubpartOwnerType(
          workspace.runtime.graph,
          workspace.root.domInputs,
          valueId,
          "style",
        ),
      ).toBeNull();
      expect(
        catalogSubpartOwnerType(
          workspace.runtime.graph,
          workspace.root.domInputs,
          valueId,
          "all",
        ),
      ).toBe("Select");
      const writeValueSize = (fontSize: number | undefined) =>
        workspace.execute(
          setFields({
            targets: [workspace.itemOfRecord(valueId)!.target],
            visual: {
              fontSize:
                fontSize === undefined
                  ? { kind: "remove" as const }
                  : set(fontSize),
            },
          }),
        );
      writeValueSize(20);
      expect(shownParts()[0]!.visual.fontSize).toBe(20);
      expect(
        button()
          .querySelector(".react-aria-SelectValue")!
          .getAttribute("style"),
      ).toMatch(/font-size:\s*20px/);
      writeValueSize(undefined);
      expect(shownParts()[0]!.visual.fontSize).toBe(14);
      // The field's size reaches the trigger, and through it the glyph; the value follows the
      // field's size.
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { size: set("XL") },
        }),
      );
      expect(trigger().props.size).toBe("XL");
      expect(trigger().visual).toMatchObject({
        paddingX: 24,
        paddingRight: 16,
      });
      expect(shownParts()[0]!.visual.fontSize).toBe(18);
      // (XL 20 — 사용자 2026-11-13.)
      expect(shownParts()[1]!.visual.iconSize).toBe(20);
      // The Button origin is where the trigger's shape comes from.
      workspace.execute(
        setLibraryDefault({
          definitionId:
            "lib:definition:origin-component-button" as LibraryDefinitionId,
          scope: "visual",
          key: "fill",
          write: set("#0000ff"),
          newId: workspace.newId,
        }),
      );
      expect(trigger().visual.fill).toBe("#0000ff");
      expect(button().getAttribute("style")).toMatch(
        /background-color:\s*#0000ff/,
      );
      // Edit axes: the trigger is its own (an instance); so is the value's style (above).
      const graph = workspace.runtime.graph;
      const dom = workspace.root.domInputs;
      expect(
        catalogSubpartOwnerType(graph, dom, trigger().id, "style"),
      ).toBeNull();
      expect(
        catalogSubpartOwnerType(graph, dom, trigger().id, "all"),
      ).toBeNull();
      expect(
        catalogSubpartOwnerType(graph, dom, shownParts()[0]!.id, "style"),
      ).toBeNull();
    },
  );

  /**
   * The date fields' control (ADR-253): the box is an instance of the DateInput origin — its
   * shape, size steps, states and RAC segments are the DateInput rule's. A DateField · TimeField
   * holds it directly; a DatePicker's Group (placement only) holds it with a FieldButton instance
   * laid over its end; a DateRangePicker's Group is the box, holding RAC's start/end pair (two
   * instances whose template positions carry no box) around a separator and a FieldButton.
   */
  it.skipIf(write)(
    "date fields — the box is a DateInput instance; a picker's button a FieldButton instance",
    async () => {
      const open = async (type: string) => {
        const { workspace, field } = (await render(type, {}))!;
        const records = workspace.root.canvasInputs;
        const typeOf = (id: string) =>
          workspace.runtime.graph.getDefinition(
            records.get(id)!.definitionId as LibraryDefinitionId,
          )!.name;
        const children = (id: string) =>
          records.get(id)!.children.map((child) => records.get(child)!);
        const wrapper = () =>
          children(field.id).find((child) => typeOf(child.id) === "Group")!;
        const host = () => {
          const element = document.createElement("div");
          element.innerHTML = renderToStaticMarkup(
            renderCatalogDom(workspace.root, field.id),
          );
          return element;
        };
        const rect = (id: string) =>
          workspace.root.getGeometry([id]).get(id) as {
            x: number;
            y: number;
            width: number;
            height: number;
          };
        const hidden = (id: string) =>
          (workspace.root.layoutInputs.get(id) as { hidden?: boolean })
            .hidden === true;
        return {
          workspace,
          field,
          records,
          typeOf,
          children,
          wrapper,
          host,
          rect,
          hidden,
        };
      };
      const setField = (
        workspace: CatalogWorkspace,
        props: Record<string, string | boolean>,
      ) =>
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: FIELD }],
            props: Object.fromEntries(
              Object.entries(props).map(([key, value]) => [key, set(value)]),
            ),
          }),
        );

      // DateField · TimeField: the DateInput node is the control.
      for (const type of ["datefield", "timefield"]) {
        const scene = await open(type);
        // (S2 `FieldGroup`, 2026-11-14: the DateInput sits in the field's box Group.)
        const box = () => scene.wrapper();
        const input = () =>
          scene
            .children(box().id)
            .find((child) => scene.typeOf(child.id) === "DateInput")!;
        expect(input().collapsedSourceIds).toEqual([
          "lib:template:component-dateinput",
        ]);
        expect(scene.rect(box().id)).toMatchObject({
          x: 0,
          width: scene.rect(scene.field.id).width,
        });
        // The box fills the field (its per-size minimum — the field's placement); the DateInput fills
        // the box inside its `edge-to-text` 12 and 2px border.
        expect(box().visual).toMatchObject({ minWidth: 150 });
        expect(scene.rect(input().id)).toMatchObject({
          x: 2 + 12,
          width: scene.rect(box().id).width - 2 * (2 + 12),
        });
        // DOM: the RAC DateInput is the node's element, sized by its `data-size`; in the box it lays
        // its own down inline (transparent, no border · padding), no `inset` utility class.
        const element = scene
          .host()
          .querySelector(".react-aria-DateInput:not(template *)")!;
        expect(element.getAttribute("data-catalog-id")).toBe(input().id);
        expect(element.getAttribute("data-size")).toBe("M");
        expect(element.getAttribute("role")).toBe("group");
        expect(element.className).toBe("react-aria-DateInput");
        expect(element.getAttribute("style")).toMatch(
          /background:\s*transparent/,
        );
        expect(element.parentElement!.className).toContain(
          "react-aria-FieldBox",
        );
        expect(
          element.querySelectorAll(".react-aria-DateSegment").length,
        ).toBeGreaterThan(2);
        // The field's size reaches it.
        setField(scene.workspace, { size: "XL" });
        expect(input().props.size).toBe("XL");
        // (ADR-295 Phase 3c-3: S2 `edge-to-text` — the XL field height 48 × 3/8 — now the box's start.)
        expect(box().visual).toMatchObject({ minWidth: 220 });
        expect(
          (
            scene.workspace.root.getLayoutInput(box().id) as Record<
              string,
              unknown
            >
          ).paddingLeft,
        ).toBe("18px");
        // The DateInput origin is where its shape comes from.
        scene.workspace.execute(
          setLibraryDefault({
            definitionId:
              "lib:definition:origin-component-dateinput" as LibraryDefinitionId,
            scope: "visual",
            key: "borderColor",
            write: set("#0000ff"),
            newId: scene.workspace.newId,
          }),
        );
        expect(input().visual.borderColor).toBe("#0000ff");
        expect(
          scene
            .host()
            .querySelector(".react-aria-DateInput:not(template *)")!
            .getAttribute("style"),
        ).toMatch(/border-color:\s*#0000ff/);
        // Edit axes: the box is its own (an instance).
        expect(
          catalogSubpartOwnerType(
            scene.workspace.runtime.graph,
            scene.workspace.root.domInputs,
            input().id,
            "style",
          ),
        ).toBeNull();
      }

      // DatePicker (S2, 2026-11-13 — the range picker's box with one DateInput): the Group is the
      // box; the DateInput instance lays its box down and fills the row; the FieldButton instance is
      // a square after the box's gap (md 4), the box's end padding (md 4) inside its 2px border.
      const picker = await open("datepicker");
      const pickerParts = () => picker.children(picker.wrapper().id);
      expect(pickerParts().map((part) => picker.typeOf(part.id))).toEqual([
        "DateInput",
        "Button",
      ]);
      expect(pickerParts().map((part) => part.collapsedSourceIds)).toEqual([
        ["lib:template:component-dateinput"],
        ["lib:template:component-fieldbutton", "lib:template:component-button"],
      ]);
      const group = picker.rect(picker.wrapper().id);
      expect(group.height).toBe(32);
      const dateInput = picker.rect(pickerParts()[0]!.id);
      expect(dateInput).toMatchObject({ x: 14 });
      // (No end padding — the box's gap 4 is the room before the button, 사용자 2026-11-13. The DateInput
      //  lays its box down as an Input does — the layout, not values its template wrote.)
      expect(
        picker.workspace.root.getLayoutInput(pickerParts()[0]!.id),
      ).toMatchObject({
        paddingLeft: "0px",
        paddingRight: "0px",
        borderLeft: "0px",
        borderRight: "0px",
      });
      expect(pickerParts()[0]!.visual).not.toHaveProperty("fill");
      expect(picker.rect(pickerParts()[1]!.id)).toMatchObject({
        x: dateInput.x + dateInput.width + 4,
        width: 20,
        height: 20,
      });
      expect(group.width - (picker.rect(pickerParts()[1]!.id).x + 20)).toBe(6);
      const pickerGlyph = () =>
        picker.records.get(pickerParts()[1]!.children[0]!)!;
      expect(pickerGlyph().props.iconName).toBe("calendar");
      setField(picker.workspace, { iconName: "clock" });
      expect(pickerGlyph().props.iconName).toBe("clock");
      const pickerGroup = () =>
        picker.host().querySelector(".react-aria-Group:not(template *)")!;
      expect(
        [...pickerGroup().children]
          .map((child) => child.getAttribute("data-catalog-id"))
          .filter(Boolean),
      ).toEqual(pickerParts().map((part) => part.id));
      expect(
        pickerGroup().querySelector("button")!.getAttribute("aria-haspopup"),
      ).toBe("dialog");
      // (No `showCalendarIcon` — 2026-10-09: the calendar button is the Button node itself.)
      expect(picker.hidden(pickerParts()[1]!.id)).toBe(false);

      // DateRangePicker: the Group is the box; the pair carries none.
      const range = await open("daterangepicker");
      const rangeInput = (id: string) =>
        range.workspace.root.getLayoutInput(id) as Record<string, unknown>;
      // (2026-11-14: the Group is the field box — S2 `FieldGroup`, `catalogFieldBoxStyle`: border 2,
      //  `edge-to-text` 32 × 3/8 · S2 DateRangePicker end 4, the date gap 4.)
      expect(rangeInput(range.wrapper().id)).toMatchObject({
        borderTop: "2px",
        paddingLeft: "12px",
        paddingRight: "4px",
        columnGap: "4px",
      });
      const rangeParts = () => range.children(range.wrapper().id);
      expect(rangeParts().map((part) => range.typeOf(part.id))).toEqual([
        "DateInput",
        "Text",
        "DateInput",
        "Button",
      ]);
      const [start, separator, end, button] = rangeParts();
      expect([start.props.slot, end.props.slot]).toEqual(["start", "end"]);
      // The pair lays its box down (`CATALOG_FIELD_BOX_INPUT_STYLE`) — no template copy of it.
      for (const part of [start, end]) {
        expect(part.visual.fill).toBeUndefined();
        expect(rangeInput(part.id)).toMatchObject({
          paddingLeft: "0px",
          paddingRight: "0px",
          borderLeft: "0px",
          width: "auto",
        });
      }
      expect(separator.props.children).toBe("–");
      expect(separator.visual).toMatchObject({
        color: "var(--fg-muted)",
        // S2 `DateRangePicker.tsx` dash `paddingX: 2`.
        paddingX: 2,
        fontSize: 14,
      });
      // The end input takes the free space up to the button, 4px inside the Group's end (S2 `paddingEnd: 4`);
      // the start one keeps its content width.
      expect(rangeInput(end.id)).toMatchObject({ flexGrow: 1 });
      expect(rangeInput(start.id)).toMatchObject({ flexGrow: 0 });
      const rangeBox = range.rect(range.wrapper().id);
      expect(rangeBox.height).toBe(32);
      expect(range.rect(button.id)).toMatchObject({
        x: rangeBox.width - 2 - 4 - 20, // (border 2 — S2 `FieldGroup`, 2026-11-09)
        y: 6,
        width: 20,
        height: 20,
      });
      const rangeGroup = range
        .host()
        .querySelector(".react-aria-Group:not(template *)")!;
      expect(
        [...rangeGroup.children]
          .map((child) => child.getAttribute("data-catalog-id"))
          .filter(Boolean),
      ).toEqual(rangeParts().map((part) => part.id));
      expect(
        [...rangeGroup.querySelectorAll(".react-aria-DateInput")].map(
          (element) => element.getAttribute("slot"),
        ),
      ).toEqual(["start", "end"]);
      expect(rangeGroup.querySelector(".react-aria-Text")!.textContent).toBe(
        "–",
      );
      // The field's size reaches the Group and through it the parts.
      setField(range.workspace, { size: "XL" });
      expect(rangeParts().map((part) => part.props.size)).toEqual([
        "XL",
        "XL",
        "XL",
        "XL",
      ]);
      expect(range.rect(rangeParts()[3]!.id)).toMatchObject({
        width: 32,
        height: 32,
      });
    },
  );

  /**
   * A SearchField's control: the container (the wrapper node — placement only) holds the search
   * glyph (an Icon node laid over the Input's start), an instance of the Input origin (the box —
   * rounded here) and the clear button, an instance of the Button origin laid over the Input's
   * end. The clear button shows while the field has a value (RAC's `data-empty`).
   */
  it.skipIf(write)(
    "searchfield — its control Group (S2 `FieldGroup`) holds the glyph, an Input instance and a Button instance",
    async () => {
      const { workspace, field } = (await render("searchfield", {}))!;
      const records = workspace.root.canvasInputs;
      const typeOf = (id: string) =>
        workspace.runtime.graph.getDefinition(
          records.get(id)!.definitionId as LibraryDefinitionId,
        )!.name;
      const groupOf = () =>
        records
          .get(field.id)!
          .children.map((id) => records.get(id)!)
          .find((child) => typeOf(child.id) === "Group")!;
      const parts = () => groupOf().children.map((id) => records.get(id)!);
      const host = () => {
        const element = document.createElement("div");
        element.innerHTML = renderToStaticMarkup(
          renderCatalogDom(workspace.root, field.id),
        );
        return element;
      };
      const rect = (id: string) =>
        workspace.root.getGeometry([id]).get(id) as {
          x: number;
          y: number;
          width: number;
          height: number;
        };
      const layoutRecord = (id: string) =>
        workspace.root.layoutInputs.get(id) as { hidden?: boolean };
      const layoutInput = (id: string) =>
        workspace.root.getLayoutInput(id) as Record<string, unknown>;
      expect(parts().map((part) => typeOf(part.id))).toEqual([
        "Icon",
        "Input",
        "Button",
      ]);
      expect(parts().map((part) => part.collapsedSourceIds)).toEqual([
        undefined,
        ["lib:template:component-input"],
        ["lib:template:component-button"],
      ]);
      const [glyph, input, clear] = parts();
      // Canvas (S2, 2026-11-13 — no margins): the Group is the pill box (32 high, border 2, start
      // and end padding the fields' `edge-to-text` 12 — 사용자, gap 8 — 사용자); the glyph
      // (`1lh` 18), the Input (no padding of its own), the clear button.
      const group = rect(groupOf().id);
      expect(group).toMatchObject({ x: 0, height: 32 });
      expect(groupOf().visual).toMatchObject({ radius: 9999 });
      expect(layoutInput(groupOf().id)).toMatchObject({
        paddingLeft: "12px",
        paddingRight: "0px", // (S2 `paddingEnd: 0` — 사용자 2026-11-14 「padding-right:0」)
      });
      expect(rect(glyph.id)).toMatchObject({
        x: 14,
        y: 7,
        width: 18,
        height: 18,
      });
      expect(glyph.visual).toMatchObject({ iconSize: 18 });
      expect(rect(input.id).x).toBe(14 + 18 + 8);
      expect(layoutInput(input.id)).toMatchObject({
        paddingLeft: "0px",
        paddingRight: "0px",
      });
      // An empty field shows no clear button (RAC `data-empty`).
      expect(layoutRecord(clear.id).hidden).toBe(true);
      expect(input.derivedProps).toMatchObject({ _inputHasValue: false });
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { value: set("abc"), placeholder: set("Find") },
        }),
      );
      // The Canvas draws the value in the Input's text; emptied, the placeholder is back.
      expect(parts()[1]!.derivedProps).toMatchObject({
        placeholder: "abc",
        _inputHasValue: true,
      });
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { value: set("") },
        }),
      );
      expect(parts()[1]!.derivedProps).toMatchObject({ _inputHasValue: false });
      // (HTML strips an `<input>`'s newlines — not a space in their place.)
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { value: set("a\nb"), placeholder: set("Fi\r\nnd") },
        }),
      );
      expect(parts()[1]!.derivedProps).toMatchObject({
        placeholder: "ab",
        _inputHasValue: true,
      });
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { value: set("") },
        }),
      );
      expect(parts()[1]!.derivedProps).toMatchObject({
        placeholder: "Find",
        _inputHasValue: false,
      });
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { value: set("abc"), placeholder: set("Find") },
        }),
      );
      const shown = parts()[2]!;
      expect(layoutRecord(shown.id).hidden).not.toBe(true);
      // (S2 `ClearButton`: the control height wide, the box's inner height tall, ending the box — no
      //  end padding, S2 `paddingEnd: 0` (사용자 2026-11-14 「searchfield-group 에 padding-right:0」).)
      expect(rect(shown.id)).toMatchObject({
        x: group.width - 34,
        y: 2,
        width: 32,
        height: 28,
      });
      expect(shown.visual).toMatchObject({
        radius: 9999,
        borderWidth: 0,
      });
      // (the cross: S2 `ClearButton` glyph — the Button rule's `full-<size>` block, read through the derived `fieldButton`)
      expect(
        shown.children
          .map((id) => records.get(id)!)
          .find((child) => !child.hidden)!.visual.fontSize,
      ).toBe(8);
      expect(parts()[1]!.props.placeholder).toBe("Find");
      // DOM: the field's Group after its Label holds those nodes' elements; the Input is the
      // searchbox RAC wires (its `type` is RAC's), the Button the clear button RAC labels.
      const container = host().querySelector(".react-aria-SearchField")!;
      const groupElement = container.querySelector(".react-aria-Group")!;
      expect(groupElement.className).toContain("react-aria-FieldBox");
      expect(groupElement.getAttribute("style")).toMatch(
        /border-radius:\s*9999px/,
      );
      expect(
        [...groupElement.children].map((child) =>
          child.getAttribute("data-catalog-id"),
        ),
      ).toEqual(parts().map((part) => part.id));
      const inputElement = container.querySelector("input")!;
      expect(inputElement.getAttribute("type")).toBe("search");
      expect(inputElement.getAttribute("placeholder")).toBe("Find");
      expect(inputElement.getAttribute("value")).toBe("abc");
      expect(inputElement.style.paddingLeft).toBe("0px");
      const clearElement = container.querySelector("button")!;
      expect(clearElement.getAttribute("aria-label")).toBeTruthy();
      expect(clearElement.getAttribute("style")).not.toMatch(
        /background-color:/,
      );
      // The field's sheet hides the clear button while the input is empty (`[data-empty]`, RAC's
      // run state): an inline display would keep it shown.
      expect(clearElement.getAttribute("style")).not.toMatch(
        /(^|;)\s*display:/,
      );
      // The Canvas reads the same color: `--fg-muted` is the `neutral-subdued` token's variable.
      expect(cssVarColor("var(--fg-muted)", "light")).toMatch(
        /^#[0-9a-f]{6}$/i,
      );
      expect(cssVarColor("var(--fg-muted)", "dark")).toMatch(/^#[0-9a-f]{6}$/i);
      // (The glyph's square is S2 `1lh` over the device variables; no margin holds its place.)
      const glyphStyle = container
        .querySelector(".react-aria-Icon")!
        .getAttribute("style")!;
      expect(glyphStyle).toContain(
        "width:calc(var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height))",
      );
      expect(glyphStyle).not.toMatch(/margin-(left|inline)[^;]*:\s*[^0]/);
      // The field's size reaches the parts.
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { size: set("XL") },
        }),
      );
      expect(parts()[1]!.props.size).toBe("XL");
      // (XL: the box's start padding the Input rule's XL `edge-to-text`; the glyph 22; the Input's start
      //  padding 0; the clear button 48 × 44.)
      expect(rect(parts()[0]!.id).x).toBeCloseTo(
        2 + Number.parseFloat(String(layoutInput(groupOf().id).paddingLeft)),
        1,
      );
      expect(rect(parts()[0]!.id).width).toBe(22);
      expect(
        Number.parseFloat(String(layoutInput(parts()[1]!.id).paddingLeft)),
      ).toBe(0);
      expect(rect(parts()[2]!.id)).toMatchObject({ width: 48, height: 44 });
      // The Input origin and the Button origin reach them (the Button's own shape stays).
      workspace.execute(
        setLibraryDefault({
          definitionId: INPUT_ORIGIN,
          scope: "visual",
          key: "borderColor",
          write: set("#0000ff"),
          newId: workspace.newId,
        }),
      );
      workspace.execute(
        setLibraryDefault({
          definitionId:
            "lib:definition:origin-component-button" as LibraryDefinitionId,
          scope: "visual",
          key: "color",
          write: set("#00aa00"),
          newId: workspace.newId,
        }),
      );
      expect(parts()[1]!.visual.borderColor).toBe("#0000ff");
      expect(parts()[2]!.visual).toMatchObject({
        color: "#00aa00",
      });
      const graph = workspace.runtime.graph;
      const dom = workspace.root.domInputs;
      expect(catalogSubpartOwnerType(graph, dom, parts()[1]!.id, "all")).toBe(
        "SearchField",
      );
      expect(
        catalogSubpartOwnerType(graph, dom, parts()[1]!.id, "style"),
      ).toBeNull();
    },
  );

  /**
   * A Button's paint is its rule's sheet, which changes it by state: the rest colors go inline
   * only when the document wrote them, or while the document disables the Button (its S2 disabled
   * colors — ADR-297 3h #7).
   */
  it.skipIf(write)(
    "button — its rest paint is the sheet's, inline only when authored or disabled",
    async () => {
      const style = async (authored: Record<string, string | boolean>) => {
        const { html } = (await render("button", authored))!;
        const host = document.createElement("div");
        host.innerHTML = html;
        return host.querySelector("button")!.getAttribute("style") ?? "";
      };
      const paint = /background-color|border-color|(^|;)color:/;
      expect(await style({})).not.toMatch(paint);
      expect(await style({ variant: "secondary" })).not.toMatch(paint);
      expect(await style({ fillStyle: "outline" })).not.toMatch(paint);
      // (ADR-297 3h #7: the disabled paint is S2's disabled color — `{color.disabled}`; 3ca03f661
      //  set it to S2 `disabled-background-color` light #e9e9e9 · `disabled-content-color` #c6c6c6.)
      const disabledStyle = await style({ isDisabled: true });
      expect(disabledStyle).toMatch(/background-color:\s*#e9e9e9/);
      expect(disabledStyle).toMatch(/(^|;)color:\s*#c6c6c6/);
      // An origin override is the document's: inline over the sheet.
      const { workspace, field } = (await render("button", {}))!;
      workspace.execute(
        setLibraryDefault({
          definitionId:
            "lib:definition:origin-component-button" as LibraryDefinitionId,
          scope: "visual",
          key: "fill",
          write: set("#ff0000"),
          newId: workspace.newId,
        }),
      );
      const host = document.createElement("div");
      host.innerHTML = renderToStaticMarkup(
        renderCatalogDom(workspace.root, field.id),
      );
      const overridden = host.querySelector("button")!.getAttribute("style")!;
      // (Inline over every state, as the Canvas paints it — not the `.button-base` variable.)
      expect(overridden).toMatch(/background-color:\s*#ff0000/);
      expect(overridden).not.toMatch(/--button-color|border-color/);
    },
  );

  /**
   * An Input's height is its content: one line box + padding + border — with or without text
   * (the DOM `<input>` keeps its line box when it has no value and no placeholder).
   */
  it.skipIf(write)(
    "textfield — its Input keeps its line box without a placeholder",
    async () => {
      const { workspace, field } = (await render("textfield", {}))!;
      // (S2 `FieldGroup`, 2026-11-14: the box Group is 32 high — the Input's line box inside it.)
      const height = () => {
        const group = workspace.root.canvasInputs
          .get(field.id)!
          .children.map((id) => workspace.root.canvasInputs.get(id)!)
          .find((child) => workspace.root.typeOf(child) === "Group")!;
        return workspace.root.getGeometry([group.id]).get(group.id)!.height;
      };
      expect(height()).toBe(32);
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIELD }],
          props: { placeholder: set("") },
        }),
      );
      expect(height()).toBe(32);
    },
  );

  /** A TextArea's Input node is its `<textarea rows>`: the field's `rows`, on both sides. */
  it.skipIf(write)("textarea — its rows size its Input node", async () => {
    const { workspace, field } = (await render("textarea", {}))!;
    // (S2 `FieldGroup`, 2026-11-14: the Input sits in the field's box Group.)
    const group = () =>
      workspace.root.canvasInputs
        .get(field.id)!
        .children.map((id) => workspace.root.canvasInputs.get(id)!)
        .find((child) => workspace.root.typeOf(child) === "Group")!;
    const input = () =>
      group()
        .children.map((id) => workspace.root.canvasInputs.get(id)!)
        .find((child) => child.ruleId === "Input")!;
    const rect = (id: string) => workspace.root.getGeometry([id]).get(id)!;
    const rows = () =>
      /<textarea[^>]*rows="(\d+)"/.exec(
        renderToStaticMarkup(renderCatalogDom(workspace.root, field.id)),
      )?.[1];
    // The textarea is the rows box (3 rows × 18 — ADR-295 Phase 3, S2 line 18); the box Group holds
    // the centring padding and border around it (S2 `FieldGroup`, 2026-11-14).
    expect(input().visual.height).toBe(54);
    // (The box is the field's former Input height — 68.)
    expect([rect(group().id).height, rect(input().id).height]).toEqual([
      68, 54,
    ]);
    expect(rows()).toBe("3");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: FIELD }],
        props: { rows: set(5) },
      }),
    );
    expect(input().visual.height).toBe(90);
    expect([rect(group().id).height, rect(input().id).height]).toEqual([
      104, 90,
    ]);
    expect(rows()).toBe("5");
  });

  /**
   * A side label field places its hints under the control: the field is a grid (S2 `field()` —
   * `auto 1fr`, 2026-10-10) and its hints are in the control's column (`grid-column: 2`), as the
   * field's rule declares. The Canvas lays the part out with it and the DOM element carries it.
   * (Before: `margin-inline-start: calc(176px label column + gap)`.)
   */
  for (const type of SIDE_FIELDS)
    it.skipIf(write)(
      `${type} — side label: its hints are in the control's column`,
      async () => {
        const { workspace, field } = (await render(type, {
          labelPosition: "side",
          description: "Help text",
          isInvalid: true,
          errorMessage: "Not valid",
        }))!;
        for (const binding of ["description", "fielderror"]) {
          workspace.execute(
            setFields({
              targets: [workspace.positionOfRecord(field.id)!.target],
              props: { isInvalid: set(binding === "fielderror") },
            }),
          );
          const html = renderToStaticMarkup(
            renderCatalogDom(workspace.root, field.id),
          );
          const part = workspace.root.canvasInputs
            .get(field.id)!
            .children.map((id) => workspace.root.canvasInputs.get(id)!)
            .find((child) => child.bindingId === binding)!;
          expect(part.layout.gridColumnStart).toBe("2");
          expect(part.layout.marginLeft).toBeUndefined();
          const id = part.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const tag =
            new RegExp(`<span[^>]*data-catalog-id="${id}"[^>]*>`).exec(
              html,
            )?.[0] ?? "";
          expect(tag).not.toBe("");
          // (no indent; the sheet's `grid-column: 2` is not reset inline)
          expect(tag).not.toMatch(/margin-left:[1-9]|grid-column/);
        }
      },
    );

  /**
   * A quiet field (RSP `isQuiet`): the part that draws its box — its Input / DateInput instance —
   * carries the quiet state (`data-quiet`, the part rule's `&[data-quiet]`), and follows the
   * field's prop. (A DateRangePicker takes no `isQuiet` — S2 has none.)
   */
  for (const [type, quiet] of Object.entries(QUIET_BOX_PARTS))
    it.skipIf(write)(
      `${type} — quiet: its box part ${quiet ? "carries" : "does not carry"} the quiet state`,
      async () => {
        const { workspace, field } = (await render(type, {}))!;
        const boxes = () => {
          const host = document.createElement("div");
          host.innerHTML = renderToStaticMarkup(
            renderCatalogDom(workspace.root, field.id),
          );
          // (S2 NumberField: the box is its control Group — `.react-aria-FieldBox` — and the Input in
          //  it lays its box down.)
          return [
            ...host.querySelectorAll(
              ":is(input, textarea, .react-aria-DateInput)[data-catalog-id]:not(.react-aria-FieldBox *), .react-aria-FieldBox[data-catalog-id]",
            ),
          ];
        };
        const setQuiet = (value: boolean) =>
          workspace.execute(
            setFields({
              targets: [{ kind: "node", id: FIELD }],
              props: { isQuiet: set(value) },
            }),
          );
        expect(boxes().length).toBeGreaterThan(0);
        expect(boxes().filter((box) => box.hasAttribute("data-quiet"))).toEqual(
          [],
        );
        // The part's DOM record follows the field's prop (its element is re-rendered).
        let notified = 0;
        const stop = boxes().map((box) =>
          workspace.root.subscribeDom(
            box.getAttribute("data-catalog-id")!,
            () => notified++,
          ),
        );
        const shapes = (state?: StateName) =>
          boxes().map((box) => {
            const part = workspace.root.canvasInputs.get(
              box.getAttribute("data-catalog-id")!,
            )!;
            // (A field box Group draws the Input rule — `fieldBoxShapeInput`.)
            const ruleType = box.classList.contains("react-aria-FieldBox")
              ? "Input"
              : part.ruleId!;
            return catalogRuleShapes({
              node: {
                ...part,
                props: {
                  ...part.props,
                  ...part.derivedProps,
                  ...(ruleType === "Input" && part.ruleId !== "Input"
                    ? { size: "M", variant: "default" }
                    : {}),
                },
              },
              rect: { width: 200, height: 32 },
              rule: workspace.runtime.graph.library.rules.get(
                ruleType as never,
              )!,
              type: ruleType,
              authoredVisual: catalogAuthoredVisual(workspace.root, part),
              state,
            });
          });
        const plainShapes = shapes();
        setQuiet(true);
        if (quiet)
          for (const drawn of shapes()) {
            expect(drawn.filter((s) => s.type === "border")).toEqual([]);
            expect(
              drawn.filter(
                (s) => s.type === "roundRect" && s.fill !== "transparent",
              ),
            ).toEqual([]);
            expect(
              drawn.some(
                (s) =>
                  s.type === "line" &&
                  s.y1 === 31.5 &&
                  s.y2 === 31.5 &&
                  s.strokeWidth === 1,
              ),
            ).toBe(true);
          }
        else expect(shapes()).toEqual(plainShapes);
        expect(boxes().map((box) => box.getAttribute("data-quiet"))).toEqual(
          boxes().map(() => (quiet ? "true" : null)),
        );
        expect(notified > 0).toBe(quiet);
        // The quiet state draws the corners (square): a rest radius the document wrote on the
        // part — a SearchField's pill — is not inline while it is quiet.
        if (type === "searchfield")
          expect(boxes()[0]!.getAttribute("style") ?? "").not.toMatch(
            /border-radius/,
          );
        if (quiet) {
          const colors = (state?: StateName) =>
            shapes(state).map(
              (items) => items.find((s) => s.type === "line")?.stroke,
            );
          expect(colors("hover")).not.toEqual(colors());
          expect(colors("focusVisible")).not.toEqual(colors());
          workspace.execute(
            setFields({
              targets: [{ kind: "node", id: FIELD }],
              props: { isInvalid: set(true) },
            }),
          );
          // (2026-11-09: the date fields' DateInput takes the Input's S2 `FieldGroup` tree too.)
          const inputBox = [
            "textfield",
            "textarea",
            "searchfield",
            "numberfield",
            "colorfield",
            "combobox",
            "datefield",
            "timefield",
            "datepicker",
          ].includes(type);
          expect(colors()).toEqual(
            boxes().map(() =>
              inputBox
                ? "{color.selection-negative}"
                : cssVarColor("var(--negative)", "light"),
            ),
          );
          expect(colors("hover")).toEqual(
            inputBox
              ? boxes().map(() => "{color.selection-negative-hover}")
              : colors(),
          );
          workspace.execute(
            setFields({
              targets: [{ kind: "node", id: FIELD }],
              props: { isInvalid: set(false), isDisabled: set(true) },
            }),
          );
          expect(colors("hover")).toEqual(colors());
          workspace.execute(
            setFields({
              targets: [{ kind: "node", id: FIELD }],
              props: { isDisabled: set(false) },
            }),
          );
        }
        setQuiet(false);
        expect(shapes()).toEqual(plainShapes);
        if (type === "searchfield")
          expect(boxes()[0]!.getAttribute("style")).toMatch(
            /border-radius:\s*9999px/,
          );
        expect(boxes().filter((box) => box.hasAttribute("data-quiet"))).toEqual(
          [],
        );
        for (const off of stop) off();
      },
    );
});
