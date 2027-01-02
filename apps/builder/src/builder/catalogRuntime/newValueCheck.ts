import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands";
import { instanceContract } from "../../../../../packages/shared/src/catalog/document/library";
import type {
  CatalogReader,
  DefinitionId,
  EditTarget,
  InstanceAddress,
} from "../../../../../packages/shared/src/catalog/document/types";
import { componentPropertiesOf } from "../../../../../packages/shared/src/catalog/document/componentProperties";
import { CatalogValidationError } from "../../../../../packages/shared/src/catalog/document/validation";
import type { CatalogOperation } from "../../../../../packages/shared/src/catalog/transactions/transaction";
import { resolveComponentRule } from "../../../../../packages/shared/src/catalog/resolvers/resolveComponentRule";
import { deriveOptions } from "../../../../../packages/shared/src/catalog/outputs/editFields";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import {
  catalogSemanticContracts,
  catalogTargetDefinitionId,
  withRuleDefaults,
} from "./editContract";

/**
 * ADR-359 §3.6 — a new write of a closed list takes a listed value. Reading is not this: a stored
 * document keeps what it holds (the graph's own validation), and so do undo, redo, the Preview
 * replica and an edit of another field. What a command writes anew — from the panel, the AI, the Code
 * view, an outside clipboard — must be on the list the panel offers, unless the property is open
 * (`allowsOtherValues`).
 *
 * A value is not new where it was (the same place), nor in the library's own definitions and
 * templates (an origin that stores an unlisted size). A command that only moves the document's
 * values — duplicate, detach, push, a paste of the project's own copy — says so (`movesValues`).
 */

type Values = Readonly<
  Record<string, { kind: string; value?: unknown } | undefined>
>;

/** Kinds whose options only suggest: an avatar's size is any number or length (and the old names). */
const SUGGESTED: ReadonlySet<string> = new Set([
  "binding",
  "avatar-size",
  "avatar-group-size",
]);

/** The values a definition's property may be given, or `undefined` where any value may. */
export function catalogClosedChoices(
  reader: CatalogReader,
  definitionId: DefinitionId,
  key: string,
): ReadonlySet<string> | undefined {
  // (A component's own property — even one keyed `size` — takes its own values, not its root's list.)
  const own = definitionId.startsWith("project:")
    ? componentPropertiesOf(reader.getEntry(definitionId))
    : undefined;
  if (own?.some((property) => property.key === key)) return undefined;
  const type = definitionTypeName(reader, definitionId);
  const authored = catalogSemanticContracts(definitionId, type)[key];
  if (!authored || authored.allowsOtherValues || SUGGESTED.has(authored.kind))
    return undefined;
  const rule = resolveComponentRule(type);
  const definition = definitionId.startsWith("lib:")
    ? reader.library.definitions.get(definitionId as never)
    : undefined;
  const declared = definition
    ? instanceContract(
        definition,
        (id) => reader.library.definitions.get(id as never),
        (id) => reader.library.templates.get(id as never),
      ).propChoices?.[key]
    : undefined;
  if (declared) return new Set(declared.map(String));
  const options = deriveOptions(
    withRuleDefaults(authored, rule),
    rule,
    { type },
    key,
  );
  if (!options?.length) return undefined;
  return new Set(
    options.flatMap((option) => [option.value, ...(option.aliases ?? [])]),
  );
}

const literalOf = (
  write: { kind: string; value?: unknown } | undefined,
): string | undefined => {
  if (write?.kind !== "set") return undefined;
  const value = write.value;
  if (typeof value === "number") return String(value);
  // (A template or a variable reference is judged when it resolves, not here.)
  return typeof value === "string" && value !== "" && !value.includes("{")
    ? value
    : undefined;
};

const sameAddress = (a: InstanceAddress, b: InstanceAddress) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Do the library's own definitions or templates hold this value of the key? */
function held(
  reader: CatalogReader,
  definitionId: DefinitionId,
  key: string,
  value: string,
): boolean {
  for (const template of reader.library.templates.values()) {
    const own = template as unknown as {
      definitionId?: string;
      props?: Readonly<Record<string, unknown>>;
    };
    if (own.definitionId === definitionId && String(own.props?.[key]) === value)
      return true;
  }
  const definition = reader.library.definitions.get(definitionId as never) as
    { defaults?: Readonly<Record<string, unknown>> } | undefined;
  return String(definition?.defaults?.[key]) === value;
}

function assertListed(
  reader: CatalogReader,
  definitionId: DefinitionId,
  key: string,
  value: string,
): void {
  const choices = catalogClosedChoices(reader, definitionId, key);
  if (!choices || choices.has(value)) return;
  if (held(reader, definitionId, key, value)) return;
  throw new CatalogValidationError(
    "VALUE_NOT_LISTED",
    `VALUE_NOT_LISTED: ${definitionId}.${key}=${value}`,
    { field: key, value },
  );
}

/** Every literal prop value a step writes that its place did not hold. */
export function assertCatalogNewValues(
  reader: CatalogReader,
  ops: readonly CatalogOperation[],
): void {
  const check = (
    target: EditTarget,
    key: string,
    write: { kind: string; value?: unknown } | undefined,
    before: { kind: string; value?: unknown } | undefined,
  ) => {
    const value = literalOf(write);
    if (value === undefined || literalOf(before) === value) return;
    let definitionId: DefinitionId;
    try {
      definitionId = catalogTargetDefinitionId(reader, target);
    } catch {
      return; // A place this very step creates: its node's put is judged.
    }
    assertListed(reader, definitionId, key, value);
  };
  for (const op of ops) {
    if (op.kind === "patchNodeProp") {
      const node = reader.getEntry(op.id) as { props?: Values } | undefined;
      if (node)
        check(
          { kind: "node", id: op.id },
          op.key,
          op.write,
          node.props?.[op.key],
        );
    } else if (op.kind === "upsertDescendant") {
      const owner = reader.getEntry(op.id);
      const own =
        owner?.kind === "node"
          ? owner.descendantOverrides.find((item) =>
              sameAddress(item.address, op.override.address),
            )
          : undefined;
      const props = (op.override as { props?: Values }).props ?? {};
      for (const [key, write] of Object.entries(props))
        check(
          { kind: "descendant", ownerId: op.id, address: op.override.address },
          key,
          write,
          (own as { props?: Values } | undefined)?.props?.[key],
        );
    } else if (op.kind === "patchDefinitionOverride") {
      if (op.scope !== "defaults") continue;
      const override = reader.getEntry(op.id) as
        { targetId: DefinitionId; defaults?: Values } | undefined;
      const value = literalOf(op.write);
      if (
        override &&
        value !== undefined &&
        literalOf(override.defaults?.[op.key]) !== value
      )
        assertListed(reader, override.targetId, op.key, value);
    } else if (op.kind === "put") {
      const entry = op.entry as unknown as {
        kind: string;
        id: string;
        definitionId?: DefinitionId;
        targetId?: DefinitionId;
        props?: Values;
        defaults?: Values;
      };
      const node = entry.kind === "node";
      if (!node && entry.kind !== "definitionOverride") continue;
      const values = node ? entry.props : entry.defaults;
      const definitionId = node ? entry.definitionId : entry.targetId;
      if (!values || !definitionId) continue;
      const before = reader.getEntry(entry.id as never) as
        { props?: Values; defaults?: Values } | undefined;
      const old = node ? before?.props : before?.defaults;
      for (const [key, write] of Object.entries(values)) {
        const value = literalOf(write);
        if (value === undefined || literalOf(old?.[key]) === value) continue;
        assertListed(reader, definitionId, key, value);
      }
    }
  }
}

/**
 * The command with its new values judged before it is committed. `command` is the edit as it was
 * asked for (it says whether it only moves the document's values); `wrapped` is what will run.
 */
export function catalogCheckedValues(
  command: CatalogCommand,
  wrapped: (asked: CatalogCommand) => CatalogCommand,
): CatalogCommand {
  let moves = false;
  const run = wrapped((reader) => {
    const plan = command(reader);
    moves = !!plan.movesValues;
    return plan;
  });
  return (reader) => {
    const plan = run(reader);
    if (!moves) assertCatalogNewValues(reader, plan.ops);
    return plan;
  };
}
