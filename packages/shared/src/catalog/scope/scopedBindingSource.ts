/**
 * ADR-353 Phase 4 — the binding table in a Publish build: `bindings/primitiveBindingSource.ts`'s
 * other body (`apps/builder/vite.publishDefinitions.ts` `publishDefinitionSeams`). The table starts
 * empty and is filled by installing the bindings a document needs, or the whole table.
 *
 * A type the build knows but nobody installed throws when read (`CatalogBindingNotInstalledError`)
 * — never a silent `undefined` that draws a component without its binding.
 */
import type { PrimitiveBinding } from "../types";

export const PRIMITIVE_BINDINGS = {} as Readonly<
  Record<string, PrimitiveBinding>
>;

const table = PRIMITIVE_BINDINGS as Record<string, PrimitiveBinding>;
const installed = new Set<string>();
let declared: readonly string[] = [];

export class CatalogBindingNotInstalledError extends Error {
  readonly code = "CATALOG_BINDING_NOT_INSTALLED";
  constructor(readonly type: string) {
    super(`[catalog] the binding of ${type} is not installed`);
    this.name = "CatalogBindingNotInstalledError";
  }
}

let onMiss: ((type: string) => void) | undefined;

/** Told about every read of a binding that is not installed, before it throws. */
export function setBindingMissHandler(
  handler: ((type: string) => void) | undefined,
): void {
  onMiss = handler;
}

export function primitiveBindingTypes(): readonly string[] {
  return declared;
}

/** Every type of the build-time table: the ones not installed throw when read. */
export function declareBindingTypes(names: readonly string[]): void {
  declared = names;
  for (const name of names) {
    if (installed.has(name)) continue;
    Object.defineProperty(table, name, {
      enumerable: false,
      configurable: true,
      get() {
        onMiss?.(name);
        throw new CatalogBindingNotInstalledError(name);
      },
    });
  }
}

/** Install bindings — one already installed is kept (the object a memo may hold). */
export function installBindings(
  bindings: Readonly<Record<string, unknown>>,
): void {
  for (const [name, binding] of Object.entries(bindings)) {
    if (installed.has(name)) continue;
    Object.defineProperty(table, name, {
      enumerable: true,
      configurable: true,
      value: binding,
    });
    installed.add(name);
  }
}

/** Install the whole build-time table. */
export function installWholeBindingTable(
  whole: Readonly<Record<string, PrimitiveBinding>>,
): void {
  declared = Object.keys(whole);
  installBindings(whole);
}

/** Empty again — a test installs one scope after another in one module graph. */
export function resetScopedBindingsForTest(): void {
  for (const name of Reflect.ownKeys(table)) delete table[name as string];
  installed.clear();
  declared = [];
}
