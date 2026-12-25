/**
 * ADR-335 breakdown §7 — the RAC anatomy of the components added because RAC has none (본문
 * Decision 1 · 7). A family listed in `REMAINING` is not moved yet and is skipped; the list only
 * shrinks (adding to it fails). Checks per moved family:
 *  1. `components/<file>.tsx` exports each type's component and its `Props` type;
 *  2. it imports nothing from `catalog/` but the allowed pure-model files (§3.1);
 *  3. it exports `<Name>Context` and calls `useContextProps`;
 *  4. it calls `useRenderProps` with each type's default class (`react-aria-<Name>` unless listed);
 *  5. role · `aria-*` only inside a `use<Name>` hook (decorative `aria-hidden="true"` anywhere);
 *  6. its state hook imports its pure model (families with a model);
 *  7. the `DELEGATED` entries of its types create no host element by tag name;
 *  9. the Code view: the file exports every name `codeViewFileExports` gives it — read from the
 *     default Library's origins (a), and each type's own module file exports the type (b).
 * Check 8 — the new-component rule: every type with no S2 · RAC counterpart (`CATALOG_D2_COMPOSITION_TYPES`
 * and the design-data types of `CATALOG_D2_PROVENANCE`) is a target or excluded, and an `internal`
 * renderer outside the baseline below is a target type's or fails.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  CATALOG_D2_COMPOSITION_TYPES,
  CATALOG_D2_PROVENANCE,
} from "../../document/d2Provenance";
import {
  codeViewComponentFile,
  codeViewFileExports,
} from "../../../codeView/files/componentExports";
import { buildCodeCatalogLibrary } from "../../document/codeCatalogLibrary";

const SRC = resolve(__dirname, "../../..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const code = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

type Family = {
  /** `components/<file>.tsx`. */
  file: string;
  types: readonly string[];
  /** A type whose current DOM class is not `react-aria-<Type>` (§3.6 — HC1). */
  classes?: Readonly<Record<string, string>>;
  /** The pure-model file its state hook imports (§3.3), when it has state. */
  model?: string;
  /**
   * A data item its parent draws — no element of its own, so no class or render props (its
   * `DELEGATED` entry was a Fragment before the move too). Count fixed: EventCalendarEvent.
   */
  elementless?: readonly string[];
};

const FAMILIES: Readonly<Record<string, Family>> = {
  Timeline: {
    file: "Timeline",
    types: ["Timeline", "TimelineItem"],
  },
  Pagination: { file: "Pagination", types: ["Pagination"] },
  Rating: { file: "Rating", types: ["Rating"], model: "rating" },
  StepList: {
    file: "StepList",
    types: ["Stepper", "StepList", "Step", "StepPanel"],
    model: "stepListState",
  },
  Nav: { file: "Nav", types: ["Nav"] },
  Resizable: {
    file: "Resizable",
    types: ["ResizablePanelGroup", "ResizablePanel", "ResizableHandle"],
    model: "resizablePanels",
  },
  Icon: { file: "Icon", types: ["Icon"] },
  Illustration: { file: "Illustration", types: ["Illustration"] },
  MeterValue: {
    file: "MeterValue",
    types: ["MeterValue"],
    classes: { MeterValue: "value" },
  },
  ProgressBarValue: {
    file: "ProgressBarValue",
    types: ["ProgressBarValue"],
    classes: { ProgressBarValue: "value" },
  },
  Cascader: {
    file: "Cascader",
    types: ["Cascader", "CascaderList", "CascaderItem"],
    model: "cascaderLevels",
  },
  FilterBar: { file: "FilterBar", types: ["FilterBar", "FilterChip"] },
  EventCalendar: {
    file: "EventCalendar",
    types: ["EventCalendar", "EventCalendarView", "EventCalendarEvent"],
    model: "eventCalendarScene",
    elementless: ["EventCalendarEvent"],
  },
  FileUpload: { file: "FileUpload", types: ["FileUpload"] },
  Toast: { file: "Toast", types: ["Toast"] },
  // (Phase 3 — the Gantt root's state is its view: the period model `tableTimelineDates` the Table's
  //  scene reads too, not the scene itself — the tasks are its Table's.)
  Gantt: { file: "Gantt", types: ["Gantt"], model: "tableTimelineDates" },
  Chart: { file: "Chart", types: ["Chart"] },
};

/** Not moved yet (본문 R6 — shrinks only; Phase 1 ~ 3 take them off). */
const REMAINING: readonly string[] = [];
/** The size `REMAINING` had at its last commit (it may only go down). */
const REMAINING_CEILING = 0;

/** Not a target: the builder's layout box (ADR-130 — no binding, no component) and Field (below). */
const EXCLUDED = new Set([
  "frame",
  // (사용자 답 2026-12-07 Phase 2: Field takes no value — its binding accepts `key` · `label` ·
  //  `type` and nothing writes the `value` its DOM reads; no palette entry, no origin uses it. Not
  //  moved; whether the type stays is separate work — breakdown §기록 Phase 2.)
  "Field",
  // (ADR-349 — 페이지 컴포넌트로 새로 등록한 독립 타입 넷. RAC 부품 (Button · Slider · TextField ·
  //  FileTrigger) 위에 조립하고 각자 `components/` 이관 대상이 아니다 — ADR-335 의 15 가족 목록 밖의 신규 타입이며,
  //  이관 대상으로 넣을지는 별도 결정이다.)
  "Carousel",
  "CarouselSlide",
  "ImageCropper",
  "OtpInput",
]);

/**
 * `components/` files a moved component may import from `catalog/` (§3.1 — pure model functions
 * that read no record · graph, the localized-strings hook, and lazy chunks the move kept as they
 * were — ADR HC4).
 */
const ALLOWED_CATALOG_IMPORTS = new Set([
  "../catalog/runtime/timeline.components",
  // (A Timeline date's `dateTime` and its words — the leaf the resolver's derived values read too.)
  "../catalog/runtime/timelineDate",
  // (Rating's running RAC Slider · Meter — the lazy chunk it was.)
  "../catalog/runtime/rating.components",
  "../catalog/runtime/localizedStrings",
  // (Pagination's page window — the pure function the catalog's number rows read too.)
  "../catalog/document/pageWindow",
  // (A step's place · paint — the pure model the Canvas's shapes read too.)
  "../catalog/runtime/stepList",
  // (Resizable 「Remember sizes」 — the read · write of the kept sizes the Publish session uses too.)
  "../catalog/runtime/resizableStorage",
  // (A placed Toast's variant icon · close glyph · close name — the model the Canvas's glyphs read
  //  too; the glyph helper; the region's shape context its close button reads.)
  "../catalog/document/toastChrome",
  "../catalog/runtime/lucideGlyph",
  "../catalog/runtime/toastShapeContext",
  // (The bar's name 「Filters」 in the site's language — the words table its chips · the Column
  //  filter dialog read too; no React, no record.)
  "../catalog/runtime/filterWording",
  // (A Cascader's hierarchy: its value text · a refused value · the trail — the pure functions the
  //  Canvas's derived texts read too; its open content, the lazy chunk it was — ADR-326 HC4.)
  "../catalog/runtime/cascader",
  "../catalog/runtime/cascaderMenu.components",
  // (An EventCalendar's view = its header's period · display · 「Resources」 together — the pure
  //  compose · split the catalog's view reading uses too, 2026-12-08; no record, no graph.)
  "../catalog/runtime/eventCalendar",
  // (ADR-336 — the schedule header's words (today · previous · next period · unit names) both roots
  //  read, the Gantt's origin too; a words table and the header's template builder, no React, no
  //  record.)
  "../catalog/document/scheduleNav",
  // (ADR-336 Phase 3 — the schedule header's command shape and RAC slot tables both roots give their
  //  header parts; pure, no React, no record.)
  "../catalog/runtime/scheduleHeaderCommand",
  // (Phase 3 — a Chart's plot metrics: its rule's `chart` block, read by type — the Canvas's chart
  //  scene reads the same; no record, no graph.)
  "../catalog/resolvers/resolveComponentRule",
]);
/**
 * Code view names a moved file cannot export: S2 components the shared `components/` has no module
 * for (the catalog draws them from its runtime). Per file, count fixed (2026-12-07 — Pagination's
 * 「Rows per page」 Select origin places its ListBox's empty state; Timeline's origin its own, user
 * decision 2026-12-07 — the public Timeline takes it as `renderEmptyState`; FileUpload's DropZone
 * origin places an IllustratedMessage and its sample ProgressBar rows their track · fill parts,
 * Phase 2; the toast region's RAC · S2 names map to the Toast file, but the Code view's toast file
 * imports them from `react-aria-components` — `codeView/files/toast.ts`).
 */
const CODE_VIEW_NAMES_WITHOUT_COMPONENT: Readonly<
  Record<string, readonly string[]>
> = {
  Pagination: ["Content", "IllustratedMessage"],
  Timeline: ["Content", "IllustratedMessage"],
  FileUpload: [
    "Content",
    "IllustratedMessage",
    "ProgressBarTrack",
    "ProgressBarFill",
  ],
  // (Phase 3 — S2 · composition parts the Gantt's origins place that `components/` has no module for:
  //  the add-task · editor dialogs' ButtonGroup · Content · IllustratedMessage, the calendar
  //  header's frame parts, a checkbox's indicator node.)
  Gantt: [
    "ButtonGroup",
    "CalendarHeader",
    "CalendarMonth",
    "CheckboxIndicator",
    "Content",
    "IllustratedMessage",
  ],
  // (2026-12-08 — the EventCalendar header's period is the Gantt's calendar header: its frame parts.)
  EventCalendar: ["CalendarHeader", "CalendarMonth"],
  Toast: [
    "SpectrumToast",
    "ToastContainer",
    "ToastQueue",
    "UNSTABLE_Toast",
    "UNSTABLE_ToastContent",
    "UNSTABLE_ToastList",
    "UNSTABLE_ToastRegion",
  ],
};
/** A family's pure model file (§3.1 — the state hook reads it, check 6) is allowed too. */
const allowedImport = (spec: string, family: Family) =>
  ALLOWED_CATALOG_IMPORTS.has(spec) ||
  (family.model !== undefined && spec === `../catalog/runtime/${family.model}`);

/**
 * The `internal` binding renderers at Phase 0 (2026-12-06, 160 — mostly RAC · S2 part wrappers,
 * breakdown §7 check 8). A new one is a target type's (check 8 (a)) or is added here as a RAC · S2
 * part wrapper with its reason (b).
 */
const INTERNAL_BASELINE = new Set([
  "accordion",
  "actionbar",
  "actionbutton",
  "actionbuttongroup",
  "autocomplete",
  "avatar",
  "avatargroup",
  "badge",
  "body",
  "breadcrumb",
  "breadcrumbs",
  "buttongroup",
  "calendar",
  "calendarcell",
  "calendargrid",
  "calendarheader",
  "calendarheadercell",
  "calendarheading",
  "calendarmonth",
  "calendarmonthpicker",
  "calendaryearpicker",
  // (ADR-349 — 위 EXCLUDED 의 신규 타입 넷과 Carousel 의 Track.)
  "carousel",
  "carouseltrack",
  "carouselslide",
  "imagecropper",
  "otpinput",
  "card",
  "cardpreview",
  "cardview",
  "cascader",
  "cascaderitem",
  "cascaderlist",
  "cell",
  "chart",
  "checkboxbutton",
  "checkboxindicator",
  "checkboxitems",
  "code",
  "colorpicker",
  "colorswatchpicker",
  "colorswatchpickeritem",
  "colorthumb",
  "colorwheeltrack",
  "column",
  "combobox",
  "contextualhelp",
  "dateinput",
  "datepicker",
  "daterangepicker",
  "datesegment",
  "description",
  "dialog",
  "dialogtrigger",
  "disclosure",
  "disclosureheader",
  "disclosurepanel",
  "dropzone",
  "eventcalendar",
  "eventcalendarevent",
  "eventcalendarview",
  "field",
  "fielderror",
  "fieldlabel",
  "fileupload",
  "filterbar",
  "filterchip",
  "gantt",
  "gridlist",
  "gridlistitem",
  "group",
  "heading",
  "icon",
  "illustratedmessage",
  "illustration",
  "imagecoordinator",
  "inlinealert",
  "kbd",
  "keyboard",
  "label",
  "labeledvalue",
  "linkbutton",
  "listbox",
  "listboxitem",
  "menu",
  "menutrigger",
  "meter",
  "meterfill",
  "metertrack",
  "metervalue",
  "modal",
  "nav",
  "overlayarrow",
  "pagination",
  "paragraph",
  "popover",
  "progressbar",
  "progressbarfill",
  "progressbartrack",
  "progressbarvalue",
  "progresscircle",
  "radiobutton",
  "radioindicator",
  "radioitems",
  "rangecalendar",
  "rangeslider",
  "rating",
  "resizablehandle",
  "resizablepanel",
  "resizablepanelgroup",
  "row",
  "s2content",
  "s2footer",
  "segmentedcontrol",
  "segmentedcontrolitem",
  "select",
  "selectbox",
  "selectboxgroup",
  "selectionindicator",
  "selectvalue",
  "sidenav",
  "sidenavheader",
  "sidenavitem",
  "sidenavitemcontent",
  "sidenavitemlink",
  "sidenavpanel",
  "sidenavsection",
  "skeleton",
  "skeletoncollection",
  "sliderfieldinput",
  "sliderfill",
  "sliderlabelcontainer",
  "slideroutput",
  "sliderthumb",
  "slidertrack",
  "slidertrackbar",
  "statuslight",
  "step",
  "steplist",
  "stepper",
  "submenutrigger",
  "switchbutton",
  "switchindicator",
  "tab",
  "table",
  "tablebody",
  "tablefooter",
  "tableheader",
  "tablist",
  "tabs",
  "tag",
  "taggroup",
  "taglist",
  "text",
  "timeline",
  "timelineitem",
  "toast",
  "tokenfield",
  "tokeninput",
  "toolbar",
  "tooltip",
  "tooltiptrigger",
  "tree",
  "treeitem",
  "treeitemcontent",
  "unavailablemenuitemtrigger",
]);

/** The default Library (check 9a reads the names its origins place — `codeViewFileExports`). */
let reader: Parameters<typeof codeViewFileExports>[0];
beforeAll(async () => {
  reader = {
    library: await buildCodeCatalogLibrary(),
    getEntry: () => undefined,
  };
});

const moved = Object.entries(FAMILIES).filter(
  ([name]) => !REMAINING.includes(name),
);
// (ADR-353 — the tables' entries live in the DOM family modules, `catalog/runtime/dom/`: the delegated
//  bindings in `delegated.<family>.ts`, the DOM bindings in `bindings.<family>.ts` (the ones every
//  document uses stay in `domBinding.runtime.ts`), the internal renderers in `<family>.ts`.)
const DOM_DIR = "catalog/runtime/dom";
const domFiles = (pattern: RegExp) =>
  readdirSync(resolve(SRC, DOM_DIR))
    .filter((name) => pattern.test(name))
    .sort()
    .map((name) => read(`${DOM_DIR}/${name}`))
    .join("\n");
const delegated = code(domFiles(/^delegated\.[a-z]+\.tsx?$/));
const domBinding = code(
  `${read("catalog/runtime/domBinding.runtime.ts")}\n${domFiles(/^bindings\.[a-z]+\.tsx?$/)}`,
);
const domRegistry = code(domFiles(/^[a-z]+\.ts$/));
/** A `DELEGATED` entry's body (`<key>: { … },` at the table's indent). */
function delegatedEntry(key: string): string {
  // (An entry on one line — `<key>: { render: (input) => … },`.)
  const line = new RegExp(`\\n  ${key}: \\{ [^\\n]*\\},\\n`).exec(delegated);
  if (line) return line[0];
  const start = delegated.search(new RegExp(`\\n  ${key}: \\{\\n`));
  if (start < 0) return "";
  const end = delegated.indexOf("\n  },\n", start);
  return delegated.slice(start, end);
}
/**
 * A static leaf's renderer in `domBinding.runtime.ts`'s table (breakdown §3.6 — they are not
 * `DELEGATED`): `<key>: …` up to the next entry at the table's indent.
 */
function domBindingEntry(key: string): string {
  const start = domBinding.search(new RegExp(`\\n  ${key}: [(a-z]`));
  if (start < 0) return "";
  const next = domBinding.slice(start + 1).search(/\n  [a-z]+: /);
  return domBinding.slice(start, next < 0 ? undefined : start + 1 + next);
}

describe("ADR-335 — RAC anatomy of the added components", () => {
  it("an elementless type is only EventCalendarEvent", () => {
    expect(
      Object.values(FAMILIES).flatMap((family) => family.elementless ?? []),
    ).toEqual(["EventCalendarEvent"]);
  });

  it("남은 대상은 줄어드는 방향만", () => {
    expect(REMAINING.length).toBeLessThanOrEqual(REMAINING_CEILING);
    for (const name of REMAINING) expect(FAMILIES[name], name).toBeDefined();
  });

  for (const [name, family] of moved) {
    const path = `components/${family.file}.tsx`;
    describe(name, () => {
      const text = existsSync(resolve(SRC, path)) ? code(read(path)) : "";
      it("1 · 3 · 4 — components, Props, Context, render props", () => {
        expect(text, path).not.toBe("");
        expect(text).toMatch(/\buseContextProps\(/);
        expect(text).toMatch(/\buseRenderProps\(/);
        for (const type of family.types) {
          // (A collection is generic over its items — RAC `ListBox<T>`.)
          expect(text).toMatch(
            new RegExp(`export function ${type}(<[^>]*>)?\\(`),
          );
          expect(text).toMatch(new RegExp(`export interface ${type}Props\\b`));
          expect(text).toMatch(
            new RegExp(
              `export const ${type}Context\\s*=\\s*\\n?\\s*createContext`,
            ),
          );
          if (family.elementless?.includes(type)) continue;
          const expected = family.classes?.[type] ?? `react-aria-${type}`;
          expect(text, `${type} default class`).toContain(
            `defaultClassName: "${expected}"`,
          );
        }
      });
      it("2 — no catalog import but the allowed files", () => {
        const imports = [
          ...text.matchAll(/(?:\bfrom|\bimport\(?)\s*"([^"]+)"/g),
        ].map((match) => match[1]!);
        const catalog = imports.filter((spec) => spec.includes("catalog/"));
        expect(catalog.filter((spec) => !allowedImport(spec, family))).toEqual(
          [],
        );
      });
      it("5 — role · aria only in the behavior hook", () => {
        const outside = text.replace(
          /export function use[A-Z]\w*\([\s\S]*?\n}\n/g,
          "",
        );
        const aria = (
          outside.match(/\b(role|aria-[a-z]+)\b(?=["'\s]*[:=])/g) ?? []
        ).filter(Boolean);
        const hidden =
          outside.match(/"aria-hidden":\s*"true"|aria-hidden="true"/g) ?? [];
        expect(
          aria.length - hidden.length,
          "role · aria outside a use<Name> hook",
        ).toBe(0);
      });
      if (family.model)
        it("6 — the state hook reads the pure model", () => {
          expect(text).toContain(`catalog/runtime/${family.model}"`);
        });
      it("7 — the DELEGATED entries create no host element", () => {
        for (const type of family.types) {
          const key = type.toLowerCase();
          // (A static leaf's renderer is the `domBinding` table's — it names its component.)
          // (Or the `INTERNAL_RENDERERS` entry that names it — a component the catalog draws with its
          //  record's props, F4: Chart, Phase 3.)
          const entry =
            delegatedEntry(key) ||
            domBindingEntry(key) ||
            (new RegExp(`\\n +${key}: ${type},`).exec(domRegistry)?.[0] ?? "");
          expect(entry, `DELEGATED.${key} · domBinding.${key}`).not.toBe("");
          expect(entry).not.toMatch(/createElement\(\s*"[a-z]+"/);
          if (!delegatedEntry(key))
            expect(entry, key).toMatch(new RegExp(`\\b${type}\\b`));
        }
      });
      it("9 — the Code view's import paths resolve to this file's exports", () => {
        const without = CODE_VIEW_NAMES_WITHOUT_COMPONENT[family.file] ?? [];
        // (The file's own name is in the set whatever it is — `Resizable` names a file, no type: the
        //  Code view imports its three parts, never `Resizable`.)
        const names = [...codeViewFileExports(reader, family.file)].filter(
          (name) =>
            name !== family.file ||
            (family.types as readonly string[]).includes(name),
        );
        // (The exception holds only names the file is asked for — a stale one fails.)
        for (const name of without) expect(names, family.file).toContain(name);
        for (const exported of names.filter((name) => !without.includes(name)))
          expect(text).toMatch(
            new RegExp(
              `export (?:function |const |\\{[^}]*\\b)${exported}\\b|export \\{[^}]*\\b${exported}\\b`,
            ),
          );
        for (const type of family.types) {
          const own = `components/${codeViewComponentFile(type)}.tsx`;
          expect(existsSync(resolve(SRC, own)), own).toBe(true);
          expect(code(read(own))).toMatch(new RegExp(`\\b${type}\\b`));
        }
      });
    });
  }

  it("8 — every type with no S2 · RAC counterpart is a target", () => {
    const designData = Object.entries(CATALOG_D2_PROVENANCE)
      .filter(([, keys]) => Object.values(keys).includes("design-data"))
      .map(([type]) => type);
    const targets = new Set(
      Object.values(FAMILIES).flatMap((family) => family.types),
    );
    const missing = [...CATALOG_D2_COMPOSITION_TYPES, ...designData].filter(
      (type) => !targets.has(type) && !EXCLUDED.has(type),
    );
    expect(missing).toEqual([]);
  });

  it("8 — a new internal renderer is a target's or in the baseline", () => {
    const bindings = readdirSync(resolve(SRC, "catalog/bindings"))
      .filter((file) => file.endsWith(".ts") && !file.includes(".test."))
      .map((file) => code(read(`catalog/bindings/${file}`)))
      .join("\n");
    const renderers = new Set(
      [
        ...bindings.matchAll(/kind:\s*"internal"\s*,\s*renderer:\s*"([^"]+)"/g),
      ].map((match) => match[1]!),
    );
    const targets = new Set(
      Object.values(FAMILIES).flatMap((family) =>
        family.types.map((type) => type.toLowerCase()),
      ),
    );
    expect(
      [...renderers].filter(
        (renderer) =>
          !INTERNAL_BASELINE.has(renderer) && !targets.has(renderer),
      ),
    ).toEqual([]);
  });
});
