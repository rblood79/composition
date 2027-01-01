// @vitest-environment node
/**
 * ADR-359 Phase 0 item 9 (§8.3 · §8.5 — G8) — what the document's layer needs of the web: packages,
 * globals, and the environment it judges values with. No DOM in this process.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { promisify } from "node:util";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteDefinition";
import { joinApiAddress } from "../../../../packages/shared/src/collections/apiServerAddress";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { newCatalogEntryId } from "../../../../packages/shared/src/catalog/document/entryId";
import { catalogFrameElementType } from "../../../../packages/shared/src/catalog/document/frameElementType";
import { createCatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import type { CatalogLibrary } from "../../../../packages/shared/src/catalog/document/types";
import { validateCatalogEntry } from "../../../../packages/shared/src/catalog/document/validation";
import { resolveCatalogNode } from "../../../../packages/shared/src/catalog/resolution/resolver";
import { catalogScreenUnitsCss } from "../../../../packages/shared/src/catalog/runtime/screenUnits";
import { expectFrozen } from "./frozen";
import {
  countBy,
  creationFields,
  paletteTypes,
  same,
  sampleValue,
  set,
} from "./support";

const REPO = resolve(import.meta.dirname, "../../../..");
type Json = Record<string, unknown>;

it("FAILS NOW (Phase 5, G8) — 8 of 14 entries need React Aria, 12 need React", async () => {
  const run = async (without: "none" | "react" | "rac") => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [
        "--import",
        "tsx",
        resolve(import.meta.dirname, "loadEntries.mts"),
        without,
      ],
      // (The one package of the workspace with `tsx`.)
      { cwd: resolve(REPO, "packages/rendering"), maxBuffer: 1 << 24 },
    );
    return JSON.parse(/^RESULT (.*)$/m.exec(stdout)![1]!) as Record<
      string,
      string
    >;
  };
  const [none, react, rac] = await Promise.all([
    run("none"),
    run("react"),
    run("rac"),
  ]);
  const failing = (results: Record<string, string>) =>
    Object.values(results).filter((result) => result !== "loads").length;
  expect([failing(none), failing(rac), failing(react)]).toEqual([0, 8, 12]);
  expectFrozen("entries-without-a-package", {
    withoutReact: react,
    withoutReactAria: rac,
  });
});

/** The document's own layer (§3.1 A). */
const LAYER = [
  "document",
  "resolution",
  "commands",
  "bindings",
  "transactions",
];
const filesIn = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((item) => item.isFile() && /\.tsx?$/.test(item.name))
    .map((item) => resolve(item.parentPath, item.name))
    .filter((file) => !/__tests__|\.test\.|\.d\.ts$/.test(file))
    .sort();

it("the packages and browser globals the document's layer names", () => {
  const root = resolve(REPO, "packages/shared/src/catalog");
  const files = LAYER.flatMap((folder) => filesIn(resolve(root, folder)));
  const program = ts.createProgram(files, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    lib: ["lib.es2023.d.ts", "lib.dom.d.ts"],
    skipLibCheck: true,
    noEmit: true,
    types: [],
    resolveJsonModule: true,
  });
  const checker = program.getTypeChecker();
  const packages: string[] = [];
  const globals = new Set<string>();
  for (const file of files) {
    const source = program.getSourceFile(file)!;
    const name = relative(root, file);
    const visit = (node: ts.Node): void => {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        const to = node.moduleSpecifier.text;
        const typeOnly = ts.isImportDeclaration(node)
          ? node.importClause?.isTypeOnly
          : node.isTypeOnly;
        if (!/^[.@]\/|^\.\./.test(to) && !to.startsWith("@/"))
          packages.push(`${name} -> ${to}${typeOnly ? " (type)" : ""}`);
        return;
      }
      if (
        ts.isIdentifier(node) &&
        !(
          ts.isPropertyAccessExpression(node.parent) &&
          node.parent.name === node
        ) &&
        !(ts.isPropertyAssignment(node.parent) && node.parent.name === node) &&
        checker
          .getSymbolAtLocation(node)
          ?.declarations?.some((declaration) =>
            /lib\.dom/.test(declaration.getSourceFile().fileName),
          )
      )
        globals.add(`${name}: ${node.text}`);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  expectFrozen("layer-needs", {
    files: files.length,
    packages: packages.sort(),
    browserGlobals: [...globals].sort(),
  });
});

/** Keys whose meaning a target without a web page has to be asked about (§8.5 — candidates, not faults). */
const WEB_GROUPS: readonly [string, string][] = [
  ["an HTML element", "elementType"],
  [
    "accessibility",
    "aria-label aria-labelledby aria-describedby aria-details aria-current role incrementAriaLabel decrementAriaLabel alt textValue",
  ],
  [
    "links and pictures",
    "href target rel hrefLang download ping referrerPolicy src crossOrigin decoding fetchPriority loading",
  ],
  [
    "form",
    "name action method encType form formValue formAction formEncType formMethod formTarget formNoValidate validationBehavior type",
  ],
  [
    "input and focus",
    "autoComplete autoCorrect inputMode enterKeyHint spellCheck pattern autoFocus autoFocusButton preventFocusOnPress excludeFromTabOrder shouldFocusWrap isWheelDisabled isKeyboardDismissDisabled keyboardActivation keyboardNavigationBehavior allowsArrowNavigation disableVirtualFocus disableAutoFocusFirst disallowTypeAhead focusMode escapeKeyBehavior openOnHover shouldSelectOnPressUp",
  ],
  [
    "files and the host",
    "acceptDirectory acceptedFileTypes allowsMultiple defaultCamera endpoint maxFileSize autoProceed chunkSize parallelUploads retryDelays dataAsset rememberFilters rememberSizes rememberState",
  ],
  [
    "locale, dates and numbers",
    "locale calendarSystem timeZone hourCycle firstDayOfWeek formatOptions visibleDuration valueLocale",
  ],
  ["slot", "slot"],
];

describe("the palette's fields without a DOM", () => {
  let library: CatalogLibrary;
  beforeAll(async () => {
    library = await buildCodeCatalogLibrary();
  });
  const roundTrip = (definitionId: string, rest: Json) => {
    const id = "project:node:trial";
    const document = newCatalogProjectDocument({
      projectId: "project:project:adr359" as never,
      name: "ADR-359",
    }) as unknown as { entries: Record<string, Json> };
    const body = document.entries["project:node:home-body"]!;
    document.entries[body.id as string] = {
      ...body,
      children: [...(body.children as string[]), id],
    };
    document.entries[id] = {
      kind: "node",
      id,
      definitionId,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...rest,
    };
    try {
      const open = (given: unknown) => {
        const graph = createCatalogGraph(given as never, library);
        return { graph, entry: graph.exportDocument().entries[id as never] };
      };
      const first = open(document);
      const again = open(
        JSON.parse(JSON.stringify(first.graph.exportDocument())),
      );
      resolveCatalogNode(again.graph, id as never);
      return again.entry as unknown as Json & { props: Json };
    } catch (error) {
      return { refused: (error as { code?: string }).code ?? String(error) };
    }
  };

  it("one value of each of 1,686 fields, written and read back", () => {
    expect(typeof globalThis.document).toBe("undefined");
    const different: Json[] = [];
    let fields = 0;
    for (const hidden of [false, true])
      for (const type of paletteTypes()) {
        const definitionId = catalogPaletteDefinitionId(library, type);
        for (const field of creationFields(type, hidden)) {
          fields += 1;
          const value = sampleValue(type, field);
          const binding = field.key === "dataBinding";
          const read = roundTrip(
            definitionId,
            binding
              ? { binding: value }
              : { props: { [field.key]: set(value) } },
          );
          const now =
            "refused" in read
              ? read
              : binding
                ? read.binding
                : (read.props as Record<string, { value?: unknown }>)[field.key]
                    ?.value;
          if (!same(now, value))
            different.push({
              field: `${type}.${field.key}`,
              hidden,
              value,
              becomes: "refused" in read ? read : read.props,
            });
        }
      }
    expect(fields).toBe(1686);
    expect(different.filter((row) => !row.hidden)).toEqual([]);
    expectFrozen("fields-read-back", { fields, different });
  });

  it("the 106 types as they are placed, and the old keys a file may hold", () => {
    const placed = paletteTypes().map((type) => {
      const read = roundTrip(catalogPaletteDefinitionId(library, type), {});
      return "refused" in read ? `${type}: ${String(read.refused)}` : "opens";
    });
    const group = catalogPaletteDefinitionId(library, "ActionButtonGroup");
    expectFrozen("types-read-back", {
      placed: countBy(placed, (result) => result),
      oldGroupKeys: [true, false].map((menubarLoop) =>
        roundTrip(group, {
          props: { catalogMenubar: set(true), menubarLoop: set(menubarLoop) },
        }),
      ),
      unlistedSize: roundTrip(catalogPaletteDefinitionId(library, "Button"), {
        props: { size: set("XXL") },
      }),
    });
  });

  it("fields a target without a page has to be asked about", () => {
    const rows = [false, true].flatMap((hidden) =>
      paletteTypes().flatMap((type) =>
        creationFields(type, hidden).flatMap((field) => {
          const group = WEB_GROUPS.find(([, keys]) =>
            keys.split(" ").includes(field.key),
          );
          return group
            ? [{ group: group[0], field: `${type}.${field.key}` }]
            : [];
        }),
      ),
    );
    expectFrozen("web-field-candidates", {
      counts: countBy(rows, (row) => row.group),
      rows,
    });
  });

  it("§8.3's samples keep what was written", () => {
    const frame = roundTrip("lib:definition:type-frame", {
      props: { elementType: set("main") },
      visual: { height: set("100vh") },
    });
    const heights = [800, 600, undefined].map((height) => {
      const style: Record<string, unknown> = { height: "100vh" };
      catalogScreenUnitsCss(
        style as never,
        (height ? { width: 1000, height } : undefined) as never,
        false,
      );
      return style.height;
    });
    expectFrozen("platform-samples", {
      frame: {
        props: (frame as Json).props,
        visual: (frame as Json).visual,
        element: catalogFrameElementType({ elementType: "main" }),
      },
      "100vh at 800, 600 and no page": heights,
      newIdWithoutABrowser: /^project:node:/.test(newCatalogEntryId("node")),
    });
  });
});

it("FAILS NOW (Phase 5, G8) — a valid value is called wrong when the environment cannot judge it", () => {
  const judge = (entry: unknown) => {
    try {
      validateCatalogEntry(entry as never);
      return "ok";
    } catch (error) {
      return (error as { code?: string }).code;
    }
  };
  const date = {
    kind: "stateVariable",
    id: "project:stateVariable:date",
    name: "day",
    ownerId: "project:page:main",
    valueType: "date",
    defaultValue: "2026-10-29T12:00[Pacific/Chatham]",
  };
  const server = {
    kind: "apiServer",
    id: "data:apiServer:sample",
    name: "example",
    key: "example",
    baseUrl: "https://demo.example/api",
    credentials: "same-origin",
  };
  // (Without first: a zone once found is remembered.)
  const now: Json = {
    date: {},
    server: {},
    relativeAddressWithoutAPage: String(
      (joinApiAddress("/api", "/orders") as unknown as { url?: URL }).url?.href,
    ),
  };
  const format = Intl.DateTimeFormat;
  const url = Object.getOwnPropertyDescriptor(globalThis, "URL")!;
  try {
    Intl.DateTimeFormat = new Proxy(format, {
      construct(target, args: [string?, Intl.DateTimeFormatOptions?]) {
        if (args[1]?.timeZone === "Pacific/Chatham")
          throw new RangeError("no such zone here");
        return Reflect.construct(target, args) as object;
      },
    });
    (now.date as Json).withoutTheZone = judge(date);
    Object.defineProperty(globalThis, "URL", { ...url, value: undefined });
    (now.server as Json).withoutUrl = judge(server);
  } finally {
    Intl.DateTimeFormat = format;
    Object.defineProperty(globalThis, "URL", url);
  }
  (now.date as Json).here = judge(date);
  (now.server as Json).here = judge(server);
  expectFrozen("environment-judges", now);
});

it("the installed versions the baseline was taken with", () => {
  const read = (file: string) => readFileSync(resolve(REPO, file), "utf8");
  const workspace = read("pnpm-workspace.yaml");
  const installed = (name: string) =>
    (
      JSON.parse(
        readFileSync(
          resolve(REPO, "packages/shared/node_modules", name, "package.json"),
          "utf8",
        ),
      ) as { version: string }
    ).version;
  expectFrozen("installed", {
    "react-aria-components": {
      asked: /react-aria-components: (\S+)/.exec(workspace)?.[1],
      installed: installed("react-aria-components"),
    },
    react: installed("react"),
    patches: Object.fromEntries(
      [
        ...workspace.matchAll(
          /^ {2}"?(@?react-(?:aria|stately|aria-components)@[^:"]+)"?: (\S+)/gm,
        ),
      ].map(([, name, file]) => [
        name,
        createHash("sha256").update(read(file!)).digest("hex"),
      ]),
    ),
  });
});
