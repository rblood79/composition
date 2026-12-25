/**
 * ADR-353 Phase 2 — the DOM family hints: which families a project file will most likely install, read
 * from the file's text alone (no library, no parse). Publish's boot module uses it to start the family
 * requests beside the app's own chunk — the app would otherwise ask for them only after it has arrived,
 * prepared the library and validated the file, one request stage later.
 *
 * A hint is not the plan: the app still installs what the validated document needs
 * (`requiredSetOf(...).domFamilies`). A family hinted and not needed is a wasted request; one needed and
 * not hinted arrives a stage later. So the hint follows only what the text names by its id — a library
 * definition (`lib:definition:…`) and a project definition's `bindingId` — and leaves template ids out
 * (a template a document names is in the tree of a definition it also names).
 *
 * The table is generated from the library (`generated/domFamilyHints.ts`); this module is the reader and
 * imports nothing else, so the boot chunk stays small.
 */
export const DOM_HINT_DEFINITION_PREFIX = "lib:definition:";

export interface CatalogDomFamilyHints {
  /** Family names — a table value is one base-36 digit per index into this list. */
  readonly families: readonly string[];
  /** Library definition id (without its prefix) → its families. */
  readonly definitions: Readonly<Record<string, string>>;
  /** A project definition's `bindingId` → its families. */
  readonly bindings: Readonly<Record<string, string>>;
}

const DEFINITION_ID = /lib:definition:([^"\\\s]+)/g;
const BINDING_ID = /"bindingId"\s*:\s*"([^"\\]+)"/g;

/** The families the project file `text` names (sorted · unknown ids name nothing). */
export function catalogDomFamilyHintsOf(
  text: string,
  hints: CatalogDomFamilyHints,
): string[] {
  const found = new Set<number>();
  const take = (value: string | undefined) => {
    if (value) for (const digit of value) found.add(parseInt(digit, 36));
  };
  // (own keys only: `constructor` is no definition)
  for (const match of text.matchAll(DEFINITION_ID))
    if (Object.hasOwn(hints.definitions, match[1]!))
      take(hints.definitions[match[1]!]);
  for (const match of text.matchAll(BINDING_ID))
    if (Object.hasOwn(hints.bindings, match[1]!))
      take(hints.bindings[match[1]!]);
  return [...found]
    .sort((x, y) => x - y)
    .flatMap((at) => hints.families[at] ?? []);
}
