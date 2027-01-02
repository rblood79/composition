import { setDesignSystemBundleCss } from "../../../../../packages/shared/src/catalog/designSystem/bundleCss";
import type { DesignSystemRejection } from "../../../../../packages/shared/src/catalog/designSystem/validate";
import { prepareDesignSystemLibrary } from "../../../../../packages/shared/src/catalog/designSystem/library";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import { designSystemRevision } from "../../../../../packages/shared/src/catalog/designSystem/revision";
import { catalogThemeDesignSystemId } from "./theme";
import { hydrateDesignSystem } from "../../../../../packages/shared/src/catalog/designSystem/hydrate";
import { registerDesignSystem } from "../../../../../packages/shared/src/catalog/designSystem/register";
import {
  designSystemAvailability,
  designSystemById,
  markDesignSystemRefused,
} from "../../../../../packages/shared/src/catalog/designSystem/registry";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import type { ActiveDesignSystem } from "../../../../../packages/shared/src/catalog/designSystem/types";

/**
 * ADR-345 Phase 2 (2c) — the Builder prepares a design system set before any theme may name it:
 * its generator-side checks (V12 · V9 output, V5 contrast — 2b; asynchronous, so never inside a
 * step), its components bundle CSS (the generator runs here, never in the Preview · Publish
 * bundles) and its code library. A switch reads only what was prepared — a set that failed its
 * checks never gets a library in this document, so a theme naming it is refused
 * (`catalogBuilderThemeState`).
 *
 * The default set needs none of this: its library is the session's (`loadCatalogProductLibrary`)
 * and its bundle is the page's static sheet.
 */

/** The manual sheets the bundle inlines, read raw (loaded when a set is prepared). */
const SOURCES = import.meta.glob<string>(
  "../../../../../packages/shared/src/components/**/*.css",
  { query: "?raw", import: "default" },
);
const COMPONENTS = "../../../../../packages/shared/src/components/";

/** The sheet keys the Builder can load (a test checks they cover every sheet the bundle reads). */
export function bundleSourceKeys(): readonly string[] {
  return Object.keys(SOURCES);
}

/** A path the bundle names (relative to `styles/`) as a `SOURCES` key. */
export function bundleSourceKey(path: string): string {
  const parts: string[] = [];
  for (const part of `styles/${path}`.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return COMPONENTS + parts.join("/");
}

/** The manual sheets as `designSystemComponentsCss` reads them (paths relative to `styles/`). */
async function styleSourceReader(): Promise<(path: string) => string> {
  const keys = Object.keys(SOURCES);
  const texts = await Promise.all(keys.map((key) => SOURCES[key]!()));
  const files = new Map(keys.map((key, index) => [key, texts[index]!]));
  return (path) => {
    const text = files.get(bundleSourceKey(path));
    if (text === undefined)
      throw new Error(`[designSystem] bundle source missing: ${path}`);
    return text;
  };
}

/** A set whose checks refused it — the reasons (V-numbers) are the generator side's. */
export class DesignSystemRefusedError extends Error {
  constructor(
    readonly designSystem: string,
    readonly rejections: readonly DesignSystemRejection[],
    /** The stored form is sound; this build has no place for a part of it (ADR-359 §8.4). */
    readonly unconnected = false,
  ) {
    // (unconnected: the first place names the part — the rest say the same of it)
    const shown = unconnected ? 1 : 3;
    super(
      `[designSystem] ${designSystem} ${unconnected ? "has no match in this version" : "refused"} — ${rejections
        .slice(0, shown)
        .map((r) =>
          unconnected
            ? `${r.path} (${r.check})`
            : `${r.check} ${r.path}: ${r.message}`,
        )
        .join(
          "; ",
        )}${rejections.length > shown ? ` (+${rejections.length - shown})` : ""}`,
    );
    this.name = "DesignSystemRefusedError";
  }
}

/**
 * The bundle CSS of `set` as the page would load it: `styles/index.css`'s order with `set`'s
 * generated sheets (`designSystemComponentsCss`), through the same prefixer the build runs
 * (autoprefixer — the generated sheets hold `user-select` · `text-decoration` · `mask`, which
 * WebKit reads prefixed).
 */
export async function designSystemBundleFor(
  set: ActiveDesignSystem,
  read?: (path: string) => string,
): Promise<string> {
  read ??= await styleSourceReader();
  const [{ designSystemComponentsCss }, { default: postcss }, autoprefixer] =
    await Promise.all([
      import("../../../../../packages/shared/src/catalog/designSystem/css"),
      import("postcss"),
      import("autoprefixer").then((module) => module.default),
    ]);
  const css = designSystemComponentsCss(set, read);
  // (In the browser autoprefixer reads no config and no `process.env`: the options say what the build
  //  gets from their absence — browserslist `defaults`, no grid prefixes. The Node oracle runs the
  //  build's own `autoprefixer()`, so a browserslist config added later fails it.)
  const prefixer = autoprefixer({
    grid: false,
    overrideBrowserslist: ["defaults"],
  });
  return (await postcss([prefixer]).process(css, { from: undefined })).css;
}

export interface PreparedDesignSystem {
  readonly set: ActiveDesignSystem;
  /** The stored form the Preview hydrates. */
  readonly definition: Readonly<Record<string, unknown>>;
  readonly css: string;
  /** `set.revision` — the Preview registers the stored form under it. */
  readonly revision: number;
}

const preparing = new Map<ActiveDesignSystem, Promise<PreparedDesignSystem>>();
/** The prepared set each set id currently names (a stored set's newer content replaces its older). */
const ready = new Map<string, PreparedDesignSystem>();
const listeners = new Set<(prepared: PreparedDesignSystem) => void>();

/**
 * `prepared` is the current set of its id. A set prepared before (an undo brought its content back)
 * is announced again as a new object — the Preview channel sends by object, and the Preview's
 * theme reads the latest it received.
 */
function announce(prepared: PreparedDesignSystem): PreparedDesignSystem {
  const current = ready.get(prepared.set.id);
  if (current?.set === prepared.set) return current;
  const next: PreparedDesignSystem = { ...prepared };
  ready.set(prepared.set.id, next);
  for (const listener of [...listeners]) listener(next);
  return next;
}

/** Prepare `set` (once): checks, then its bundle CSS, then its library. Rejects when refused. */
export function prepareBuilderDesignSystem(
  set: ActiveDesignSystem,
  definition: Readonly<Record<string, unknown>>,
): Promise<PreparedDesignSystem> {
  if (set === SPECTRUM2_DESIGN_SYSTEM)
    return Promise.reject(
      new Error("[designSystem] the default set is the session's own"),
    );
  let running = preparing.get(set);
  if (running) return running.then(announce);
  running = (async () => {
    // (the bundle's inputs load while the checks run — a refused set only wastes the reads)
    const reading = styleSourceReader();
    reading.catch(() => undefined);
    void Promise.all([import("postcss"), import("autoprefixer")]).catch(
      () => undefined,
    );
    const [{ designSystemOutputIssues }, { designSystemContrastIssues }] =
      await Promise.all([
        import("../../../../../packages/shared/src/catalog/designSystem/outputChecks"),
        import("../../../../../packages/shared/src/catalog/designSystem/contrastChecks"),
      ]);
    const rejections = [
      ...designSystemOutputIssues(set),
      ...(await designSystemContrastIssues(set)),
    ];
    if (rejections.length)
      throw new DesignSystemRefusedError(
        `${set.id}@${set.revision}`,
        rejections,
      );
    const css = await designSystemBundleFor(set, await reading);
    // (The CSS before the library: once the library is prepared a theme may name the set.)
    setDesignSystemBundleCss(set, css);
    try {
      await prepareDesignSystemLibrary(set);
    } catch (error) {
      throw new DesignSystemRefusedError(`${set.id}@${set.revision}`, [
        {
          check: "V12",
          path: "library",
          message: `its library does not build as the default's — ${(error as Error).message}`,
        },
      ]);
    }
    return announce({ set, definition, css, revision: set.revision });
  })();
  // (A refused set may be fixed and registered again under a new revision. A refused revision is
  //  drawn with the default set where a document names it — 2d.)
  running.catch((error: unknown) => {
    preparing.delete(set);
    if (error instanceof DesignSystemRefusedError) markDesignSystemRefused(set);
  });
  preparing.set(set, running);
  return running;
}

/**
 * Register a stored set and prepare it — G2's test-only registration (Phase 2 has no second
 * built-in set) and, from Phase 3, the built-in sets.
 */
export async function registerBuilderDesignSystem(
  definition: Readonly<Record<string, unknown>>,
  options: { revision?: number } = {},
): Promise<ActiveDesignSystem> {
  const registered = registerDesignSystem(definition, options);
  if (!registered.ok) {
    ready.delete(String(definition.id));
    throw new DesignSystemRefusedError(
      String(definition.id ?? "?"),
      registered.rejections,
      registered.unconnected,
    );
  }
  return (await prepareBuilderDesignSystem(registered.set, definition)).set;
}

/**
 * ADR-345 Phase 4 — prepare a candidate stored set WITHOUT making it the set its id names: the
 * registry holds only what the document can point at, so a step that runs while the candidate is
 * still preparing reads the document's own set. The write that stores it registers it
 * (`syncStoredDesignSystems` — the hydrated object is the same, already prepared).
 */
export async function prepareCandidateDesignSystem(
  definition: Readonly<Record<string, unknown>>,
  options: { revision?: number } = {},
): Promise<ActiveDesignSystem> {
  const hydrated = hydrateDesignSystem(definition, options);
  if (!hydrated.ok)
    throw new DesignSystemRefusedError(
      String(definition.id ?? "?"),
      hydrated.rejections,
      hydrated.unconnected,
    );
  return (await prepareBuilderDesignSystem(hydrated.set, definition)).set;
}

/**
 * ADR-345 Phase 3 — the built-in sets (stored forms the repository ships). A built-in set is
 * registered and prepared on first use — a project whose theme names it, a theme step that picks it —
 * so a project on the default set pays nothing. The definitions load lazily (no first-chunk weight).
 */
const BUILT_IN: Readonly<
  Record<string, () => Promise<Readonly<Record<string, unknown>>>>
> = {
  shadcn: async () =>
    (
      await import("../../../../../packages/shared/src/catalog/designSystem/shadcn")
    ).SHADCN_DESIGN_SYSTEM as unknown as Readonly<Record<string, unknown>>,
  formula: async () =>
    (
      await import("../../../../../packages/shared/src/catalog/designSystem/formula")
    ).FORMULA_DESIGN_SYSTEM as unknown as Readonly<Record<string, unknown>>,
};

/** The picker's list: id · name of the default set and of every built-in set (no definition is loaded). */
export const BUILT_IN_DESIGN_SYSTEMS: readonly {
  readonly id: string;
  readonly name: string;
}[] = [
  { id: "spectrum2", name: "Spectrum 2" },
  { id: "shadcn", name: "shadcn/ui" },
  { id: "formula", name: "X" },
];

const builtInPreparing = new Map<string, Promise<ActiveDesignSystem>>();

/**
 * Register and prepare the built-in set `id` once; resolves to `undefined` for the default set and for an
 * id that is not built in (a project-stored set arrives through its own path). Rejects when refused.
 */
export function ensureBuiltInDesignSystem(
  id: string | undefined,
): Promise<ActiveDesignSystem | undefined> {
  const load = id === undefined ? undefined : BUILT_IN[id];
  if (!id || !load) return Promise.resolve(undefined);
  let running = builtInPreparing.get(id);
  if (!running) {
    running = load().then((definition) =>
      registerBuilderDesignSystem(definition),
    );
    running.catch(() => builtInPreparing.delete(id));
    builtInPreparing.set(id, running);
  }
  return running;
}

/** A stored set that did not become usable: refused by the validator, the checks or the library build. */
export interface StoredDesignSystemFailure {
  readonly setId: string;
  readonly reason: string;
}

/**
 * The stored form each set id was last made current from, and how that settled (entries are
 * immutable — a changed set is another object). An undo brings an older entry object back: the set
 * id's current content is then not the one this map holds, so it is made current again.
 */
const storedCurrent = new Map<
  string,
  {
    readonly definition: object;
    readonly settled: Promise<StoredDesignSystemFailure | undefined>;
  }
>();

/**
 * ADR-345 Phase 4 — register the project's stored sets and start preparing them. The registration is
 * synchronous (the theme read that follows already sees the set, drawn with the previous one while
 * its checks · bundle · library run); the returned promise resolves when every set settled — one
 * already current included — with the ones that failed. A set whose content came back (an undo) is
 * found hydrated and prepared — it is announced again as the current one. `force` makes the
 * document's content the current set again (after a candidate that was not stored).
 */
export function syncStoredDesignSystems(
  graph: CatalogGraph,
  options: { force?: boolean } = {},
): Promise<readonly StoredDesignSystemFailure[]> {
  const root = graph.getEntry(graph.projectId);
  const settled: Promise<StoredDesignSystemFailure | undefined>[] = [];
  if (root?.kind === "project")
    for (const entryId of root.designSystemIds ?? []) {
      const entry = graph.getEntry(entryId);
      if (entry?.kind !== "designSystem") continue;
      const known = storedCurrent.get(entry.definition.id);
      if (known?.definition === entry.definition && !options.force) {
        settled.push(known.settled);
        continue;
      }
      const definition = entry.definition as unknown as Readonly<
        Record<string, unknown>
      >;
      const running: Promise<StoredDesignSystemFailure | undefined> =
        registerBuilderDesignSystem(definition, {
          revision: designSystemRevision(definition),
        }).then(
          (): StoredDesignSystemFailure | undefined => undefined,
          (error: unknown): StoredDesignSystemFailure => {
            // (a chunk that did not load is no judgement: asked again next time)
            if (
              !(error instanceof DesignSystemRefusedError) &&
              storedCurrent.get(entry.definition.id)?.settled === running
            )
              storedCurrent.delete(entry.definition.id);
            return {
              setId: entry.definition.id,
              reason: String((error as Error)?.message ?? error),
            };
          },
        );
      storedCurrent.set(entry.definition.id, {
        definition: entry.definition,
        settled: running,
      });
      settled.push(running);
    }
  return Promise.all(settled).then((results) =>
    results.filter((item): item is StoredDesignSystemFailure => !!item),
  );
}

/**
 * ADR-345 (2d): wait for the set `id` names to settle (prepared · refused) when the Builder is
 * preparing it — a project opens after its theme's set is ready, so its first frame is its own set
 * (a refused or unknown id opens with the default set and a notice).
 */
export async function builderDesignSystemSettled(
  id: string | undefined,
): Promise<void> {
  const set = id === undefined ? undefined : designSystemById(id);
  const running = set && preparing.get(set);
  if (running)
    await running.then(
      () => undefined,
      () => undefined,
    );
}

/** The one set a published site draws with — what `ProjectContentV2.designSystem` carries. */
export interface PublishedDesignSystem {
  readonly definition: Readonly<Record<string, unknown>>;
  readonly revision: number;
  readonly css: string;
}

/** The theme's design system cannot be drawn here, so nothing is published (ADR-359 §8.4). */
export class DesignSystemNotPublishableError extends Error {
  constructor(
    readonly designSystem: string,
    readonly reason: string,
  ) {
    super(`[designSystem] ${designSystem} is not published — ${reason}`);
    this.name = "DesignSystemNotPublishableError";
  }
}

/**
 * ADR-345 Phase 4 — the set the active theme names, prepared, for the publish step to ship (the
 * Publish app has no generator: it receives the stored form and its generated CSS). `undefined` =
 * the default set. A set this Builder could not prepare stops the publish: a site in the default
 * set's look is not the site its author made.
 */
export async function publishedDesignSystemFor(
  graph: CatalogGraph,
): Promise<PublishedDesignSystem | undefined> {
  const id = catalogThemeDesignSystemId(graph);
  if (!id) return undefined;
  let reason = "";
  await ensureBuiltInDesignSystem(id).catch((error: unknown) => {
    reason = String((error as Error)?.message ?? error);
  });
  for (const failure of await syncStoredDesignSystems(graph))
    if (failure.setId === id) reason = failure.reason;
  await builderDesignSystemSettled(id);
  const availability = designSystemAvailability(id);
  if (availability === "default") return undefined;
  const prepared = ready.get(id);
  if (!prepared || availability !== "prepared" || reason)
    throw new DesignSystemNotPublishableError(id, reason || availability);
  return {
    definition: prepared.definition,
    revision: prepared.revision,
    css: prepared.css,
  };
}

/** The sets prepared so far (the Preview channel sends them before a snapshot). */
export function preparedBuilderDesignSystems(): readonly PreparedDesignSystem[] {
  return [...ready.values()];
}

/** Calls `listener` for each set prepared from now on. */
export function onBuilderDesignSystemPrepared(
  listener: (prepared: PreparedDesignSystem) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
