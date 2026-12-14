import { setDesignSystemBundleCss } from "../../../../../packages/shared/src/catalog/designSystem/bundleCss";
import type { DesignSystemRejection } from "../../../../../packages/shared/src/catalog/designSystem/validate";
import { prepareDesignSystemLibrary } from "../../../../../packages/shared/src/catalog/designSystem/library";
import { registerDesignSystem } from "../../../../../packages/shared/src/catalog/designSystem/register";
import {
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
  ) {
    super(
      `[designSystem] ${designSystem} refused — ${rejections
        .slice(0, 3)
        .map((r) => `${r.check} ${r.path}: ${r.message}`)
        .join(
          "; ",
        )}${rejections.length > 3 ? ` (+${rejections.length - 3})` : ""}`,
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
}

const preparing = new Map<ActiveDesignSystem, Promise<PreparedDesignSystem>>();
const ready: PreparedDesignSystem[] = [];
const listeners = new Set<(prepared: PreparedDesignSystem) => void>();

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
  if (running) return running;
  running = (async () => {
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
    const css = await designSystemBundleFor(set);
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
    const prepared: PreparedDesignSystem = { set, definition, css };
    ready.push(prepared);
    for (const listener of [...listeners]) listener(prepared);
    return prepared;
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
): Promise<ActiveDesignSystem> {
  const registered = registerDesignSystem(definition);
  if (!registered.ok)
    throw new DesignSystemRefusedError(
      String(definition.id ?? "?"),
      registered.rejections,
    );
  return (await prepareBuilderDesignSystem(registered.set, definition)).set;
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
};

/** The picker's list: id · name of the default set and of every built-in set (no definition is loaded). */
export const BUILT_IN_DESIGN_SYSTEMS: readonly {
  readonly id: string;
  readonly name: string;
}[] = [
  { id: "spectrum2", name: "Spectrum 2" },
  { id: "shadcn", name: "shadcn/ui" },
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

/** The sets prepared so far (the Preview channel sends them before a snapshot). */
export function preparedBuilderDesignSystems(): readonly PreparedDesignSystem[] {
  return ready;
}

/** Calls `listener` for each set prepared from now on. */
export function onBuilderDesignSystemPrepared(
  listener: (prepared: PreparedDesignSystem) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
