import { chartColumnsOfRows } from "@composition/rendering";
import { peekChartFile } from "../../../../../packages/shared/src/components/chart/source/fileStore";
import { chartDataFileCommand } from "./chartDataFile";
import { REUSABLE_ORIGIN_DEFINITIONS } from "../../../../../packages/shared/src/catalog/document/generated/reusableOriginLibrary";
import { catalogHasSlotContract } from "../../../../../packages/shared/src/catalog/document/slotTypes";
import { RAC_SLOT_PROP } from "../../../../../packages/shared/src/catalog/bindings/accessibilityProps";
import { deriveOptions } from "../../../../../packages/shared/src/catalog/outputs/editFields";
import { readPropSource } from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import {
  getCatalogEntry,
  isRuleDefaultRef,
  resolveComponentRule,
  type EditContract,
  type PropContract,
  type ResolvedField,
  type VisibilityCondition,
} from "@composition/shared";
import type { DataBindingValue } from "@composition/shared";
import { chartMetricPx } from "@composition/rendering";
import {
  setFields,
  setTableCellSpan,
} from "../../../../../packages/shared/src/catalog/commands";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import {
  composeCommands,
  composeOver,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import {
  definitionTypeName,
  fail,
  templateDefinitionId,
} from "../../../../../packages/shared/src/catalog/commands/context";
import type {
  AuthoredValue,
  CatalogReader,
  DefinitionId,
  EditTarget,
  PropWrites,
  WriteValue,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import { normalizeColorControlPatch } from "../../../../../packages/shared/src/catalog/document/colorValue";
import { RULE_TYPE_PROP_CONTRACTS } from "../../../../../packages/shared/src/catalog/document/itemLinks";
import { componentPropertiesOf } from "../../../../../packages/shared/src/catalog/document/componentProperties";
import { catalogOwnedFieldContent } from "./fieldContent";
import { contractDefault } from "../panels/properties/generic/evaluateVisibility";
import { REUSABLE_PROPS_SCHEMAS } from "../components/reusablePropsSchemas";
import {
  catalogBindingRef,
  catalogBindingValue,
  catalogTargetBinding,
} from "./dataBinding";
import { catalogBindingCommand } from "./dataBindingCommand";
import type { CatalogReadModel } from "./readModel";
import {
  catalogCreationProps,
  catalogPaletteDefinitionId,
} from "./paletteInsert";

const ORIGIN_PREFIX = "lib:definition:origin-";
const NAVIGATION_MENU_DEFINITION =
  "lib:definition:origin-component-navigation-menu";
const COMMAND_DEFINITION = "lib:definition:origin-component-command";

/**
 * `defaultWhen` 의 rule 참조 (`RuleDefaultRef`) 를 활성 rule 의 값으로 바꾼 계약 — 숫자는 그대로, 토큰은 설치된 맵
 * (테마 · 기기 벌) 에서 px 로 (`chartMetricPx` — 그리는 쪽과 같은 함수). 참조가 없으면 같은 객체.
 */
export function withRuleDefaults(
  contract: PropContract,
  rule: unknown,
): PropContract {
  if (!contract.defaultWhen?.some((entry) => isRuleDefaultRef(entry.value)))
    return contract;
  return {
    ...contract,
    defaultWhen: contract.defaultWhen.map((entry) => {
      if (!isRuleDefaultRef(entry.value)) return entry;
      let value: unknown = rule;
      for (const part of entry.value.ruleValue.split("."))
        value =
          typeof value === "object" && value !== null
            ? (value as Record<string, unknown>)[part]
            : undefined;
      return {
        ...entry,
        value:
          typeof value === "number" || typeof value === "string"
            ? chartMetricPx(value, 0)
            : undefined,
      };
    }),
  };
}

function reusableOwner(
  graph: CatalogReader,
  target: EditTarget,
  definitionId: DefinitionId,
): EditTarget | undefined {
  // An owned link may be in a generic wrapper or a filled template slot. Both
  // inherit navigation behavior from the menu instance on their owner chain.
  for (
    let id = target.kind === "node" ? graph.ownerOf(target.id) : target.ownerId;
    id;
    id = graph.ownerOf(id)
  ) {
    const node = graph.getEntry(id);
    if (node?.kind === "node" && node.definitionId === definitionId)
      return { kind: "node", id: node.id };
  }
}

/** A reusable origin's type by its definition id (read per selection and per edited key). */
const ORIGIN_NAME_BY_ID: ReadonlyMap<string, string> = new Map(
  REUSABLE_ORIGIN_DEFINITIONS.map((definition) => [
    definition.id,
    definition.name,
  ]),
);

/** The definition an edit target shows (a node's own, or its template position's). */
export function catalogTargetDefinitionId(
  graph: CatalogReader,
  target: EditTarget,
): DefinitionId {
  if (target.kind === "descendant") {
    const path = target.address.templatePath;
    return templateDefinitionId(graph, path[path.length - 1]);
  }
  const node = graph.getEntry(target.id);
  if (node?.kind !== "node") throw new Error(`NODE_REQUIRED:${target.id}`);
  return node.definitionId;
}

/** The semantic props an edited definition offers: a reusable origin's own contract, else the
 * catalog accepts of the type it shows (the old contract's (A′) / (A) / (A″) paths). */
export function catalogSemanticContracts(
  definitionId: DefinitionId,
  type: string,
): Readonly<Record<string, PropContract>> {
  const schema = definitionId.startsWith(ORIGIN_PREFIX)
    ? REUSABLE_PROPS_SCHEMAS[definitionId.slice(ORIGIN_PREFIX.length)]
    : undefined;
  const entry = getCatalogEntry(type);
  const accepts =
    schema ??
    (entry?.kind === "primitive"
      ? (entry.binding.props.accepts ?? {})
      : (RULE_TYPE_PROP_CONTRACTS[type] ?? {}));
  // Trigger-root origins edit the actual controller's Slot on their public instance.
  const originType = ORIGIN_NAME_BY_ID.get(definitionId) ?? type;
  return catalogHasSlotContract(originType) && !accepts.slot
    ? { ...accepts, slot: RAC_SLOT_PROP }
    : accepts;
}

/** The semantic prop keys a definition offers (no data binding) — a node about to be created. */
export function catalogDefinitionPropKeys(
  graph: CatalogReader,
  definitionId: DefinitionId,
): Set<string> {
  const contracts = catalogSemanticContracts(
    definitionId,
    definitionTypeName(graph, definitionId),
  );
  return new Set(
    Object.entries(contracts)
      .filter(([, contract]) => contract.kind !== "binding")
      .map(([key]) => key),
  );
}

/**
 * 계약이 정한 기본값 — `defaultWhen` 조건이 읽는 형제 prop 값은 `sibling` 이 준다 (저장값, 없으면 그 키의
 * default). `rule` 을 주면 rule 참조 기준값을 활성 rule 의 값으로 푼 뒤 읽는다.
 */
export function catalogContractDefault(
  authored: PropContract,
  rule: unknown,
  sibling: (key: string) => unknown,
): unknown {
  const contract = rule ? withRuleDefaults(authored, rule) : authored;
  if (!contract.defaultWhen) return contract.default;
  const values: Record<string, unknown> = {};
  const visit = (condition: VisibilityCondition) => {
    if (condition.key && !(condition.key in values))
      values[condition.key] = sibling(condition.key);
    condition.all?.forEach(visit);
    condition.any?.forEach(visit);
  };
  contract.defaultWhen.forEach((entry) => visit(entry.when));
  return contractDefault(contract, values);
}

/**
 * ADR-248 Phase 4e-4: the Properties panel's edit contract of a catalog edit target — the semantic
 * fields of the definition it shows, each with its value source from the read model (`own` = the
 * target's own write; the base value is what shows without it). Same field shape as the old
 * `resolveEditContract`, so the generic field renderer is unchanged.
 */
export function catalogEditContract(
  graph: CatalogReader,
  readModel: Pick<CatalogReadModel, "propSource">,
  target: EditTarget,
): EditContract {
  const definitionId = catalogTargetDefinitionId(graph, target);
  const type = definitionTypeName(graph, definitionId);
  const rule = resolveComponentRule(type);
  const node = { type };
  const ownedContent = catalogOwnedFieldContent(graph, target, type);
  const contracts = catalogSemanticContracts(definitionId, type);
  const navigationMenu =
    type === "Link" && reusableOwner(graph, target, NAVIGATION_MENU_DEFINITION);
  const commandItem =
    (type === "MenuItem" || type === "ListBoxItem") &&
    reusableOwner(graph, target, COMMAND_DEFINITION);
  const stands = followsOrigin(graph, target, definitionId);
  const fields: ResolvedField[] = Object.entries(contracts).map(
    ([key, authored]) => {
      // rule 참조 기준값 (`RuleDefaultRef`) 은 여기서 활성 rule 의 값으로 — 아래 기준값 계산 · `defaultOf` 가 푼 값을 읽는다.
      const contract = withRuleDefaults(authored, rule);
      if (contract.kind === "binding") {
        // The data binding is the node's typed `binding`, not a prop (a template position has none
        // of its own and cannot take one).
        const value = catalogBindingValue(catalogTargetBinding(graph, target));
        return {
          key,
          kind: contract.kind,
          label: contract.label ?? key,
          section: contract.section ?? "content",
          origin: "semantic",
          isOverridden: value !== undefined,
          baseValue: undefined,
          currentValue: value,
          visibleWhen: contract.visibleWhen,
          editorHidden: contract.editorHidden || target.kind !== "node",
        };
      }
      const reading = readModel.propSource(target, key);
      const isNavigationLinkClose = navigationMenu && key === "closeOnSelect";
      const baseValue =
        reading.inherited.value ??
        (isNavigationLinkClose
          ? readModel.propSource(navigationMenu, key).value !== false
          : undefined) ??
        catalogContractDefault(
          contract,
          undefined,
          (sibling) =>
            readModel.propSource(target, sibling).value ??
            contracts[sibling]?.default,
        );
      const part = ownedContent.get(key);
      const value = part
        ? readPropSource(graph, part.target, part.key).value
        : reading.value;
      const isOverridden = part
        ? JSON.stringify(value) !== JSON.stringify(baseValue)
        : reading.own !== undefined;
      return {
        key,
        kind: contract.kind,
        label: contract.label ?? key,
        section: contract.section ?? "content",
        origin: "semantic",
        isOverridden,
        ...(stands && reading.own?.kind === "set" ? { isStated: true } : {}),
        baseValue,
        currentValue: isOverridden ? value : baseValue,
        min: contract.min,
        max: contract.max,
        step: contract.step,
        unit: contract.unit,
        options: deriveOptions(contract, rule, node, key),
        itemsManager: contract.itemsManager,
        visibleWhen: contract.visibleWhen,
        editorHidden:
          isNavigationLinkClose || (commandItem && key === "commandKeywords")
            ? false
            : contract.editorHidden,
        defaultOf:
          contract.defaultWhen && reading.value === undefined
            ? contract
            : undefined,
      };
    },
  );
  const contract: EditContract = {
    type,
    fields: [
      ...catalogComponentPropertyFields(graph, readModel, target, definitionId),
      ...fields,
    ],
  };
  if (definitionId.startsWith("project:"))
    PROPERTY_DEPENDENCIES.set(
      contract,
      catalogComponentPropertyDependencies(graph, definitionId),
    );
  return contract;
}

/**
 * Whether a target stands on an origin it can go back to: an instance of a component, or a position
 * of one's template. An unlocked origin's copy root and a plain element hold values of their own.
 */
function followsOrigin(
  graph: CatalogReader,
  target: EditTarget,
  definitionId: DefinitionId,
): boolean {
  if (target.kind !== "node") return true;
  const definition = definitionId.startsWith("lib:")
    ? graph.library.definitions.get(definitionId as never)
    : graph.getEntry(definitionId);
  return (
    !!definition &&
    "mode" in definition &&
    definition.mode === "composite" &&
    !graph.ownerOf(target.id)?.startsWith("project:definition")
  );
}

/** ADR-261 Decision 4: what a contract's property fields read besides the target (by contract). */
const PROPERTY_DEPENDENCIES = new WeakMap<EditContract, readonly string[]>();
export function catalogEditContractDependencies(
  contract: EditContract,
): readonly string[] {
  return PROPERTY_DEPENDENCIES.get(contract) ?? [];
}

/**
 * ADR-261 Decision 4 — a user component instance's property fields (Figma's instance properties):
 * text → a text field, boolean → a switch, labelled with the property's name, first in Content.
 * The base value is what the origin node shows (the default — nothing stored); the instance's own
 * write is the override.
 */
function catalogComponentPropertyFields(
  graph: CatalogReader,
  readModel: Pick<CatalogReadModel, "propSource">,
  target: EditTarget,
  definitionId: DefinitionId,
): ResolvedField[] {
  if (!definitionId.startsWith("project:")) return [];
  const properties = componentPropertiesOf(graph.getEntry(definitionId));
  if (!properties) return [];
  // (Review m3: the instance's own child list at a position — its first structural edit made the
  // template children there its own copies, values kept — leaves the property no layer below it.
  // pen.dev: what is in the slot is the instance's. Its field is not offered then.)
  const owner = target.kind === "node" ? graph.getEntry(target.id) : undefined;
  const cut = new Set(
    owner?.kind === "node"
      ? owner.descendantOverrides
          .filter(
            (item) =>
              // (Phase 5: a swapped nested instance — its replacement — is the instance's own too.)
              item.kind !== "patch" && item.address.instances.length === 1,
          )
          .map((item) => item.address.templatePath.at(-1)!)
      : [],
  );
  const reachable = (id: string) => {
    for (
      let cursor = graph.ownerOf(id);
      cursor && cut.size;
      cursor = graph.ownerOf(cursor)
    )
      if (cut.has(cursor as never)) return false;
    return true;
  };
  // (Phase 5: an instance swap property is no root prop — its own section picks the component.
  //  ADR-294: an event is received in Interactions — no field.)
  return properties.flatMap((property): ResolvedField[] => {
    if (property.kind === "instance" || property.kind === "event") return [];
    const reading = readModel.propSource(target, property.key);
    // ADR-294 — a variable property: the instance's literal of its variable's type (the default =
    // the variable's); an object · array variable takes a reference only (no literal field).
    if (property.kind === "variable") {
      const variable = graph.getEntry(property.variableId as never);
      if (variable?.kind !== "stateVariable") return [];
      const structured =
        variable.valueType === "object" || variable.valueType === "array";
      const baseValue = structured ? undefined : variable.defaultValue;
      return [
        {
          key: property.key,
          kind:
            variable.valueType === "number" || variable.valueType === "boolean"
              ? variable.valueType
              : "string",
          label: property.name,
          section: "content",
          origin: "semantic",
          isOverridden: reading.own !== undefined,
          baseValue: reading.inherited.value ?? baseValue,
          currentValue: reading.value ?? baseValue,
          // (A reference — `!var.<id>` — is picked in the Component section's 「값 출처」, not typed.)
          ...(structured ||
          (typeof reading.value === "string" &&
            reading.value.startsWith("!var."))
            ? { editorHidden: true }
            : {}),
        },
      ];
    }
    const [first] = property.targets;
    const origin = graph.getEntry(first.id);
    const baseValue =
      property.kind === "text"
        ? readPropSource(graph, { kind: "node", id: first.id }, first.prop!)
            .value
        : origin?.kind !== "node" || origin.enabled !== false;
    const isOverridden = reading.own !== undefined;
    return [
      {
        key: property.key,
        kind: property.kind === "text" ? "string" : "boolean",
        label: property.name,
        section: "content",
        origin: "semantic",
        isOverridden,
        // (A nested instance's value from its origin's template shows as its base.)
        baseValue: reading.inherited.value ?? baseValue,
        currentValue: reading.value ?? baseValue,
        ...(property.targets.some((item) => reachable(item.id))
          ? {}
          : { editorHidden: true }),
      },
    ];
  });
}

/**
 * ADR-261 Decision 4: the entries a component instance's property fields read besides the
 * target — its definition (the property list) and the driven origin nodes (the defaults).
 */
function catalogComponentPropertyDependencies(
  graph: CatalogReader,
  definitionId: DefinitionId,
): string[] {
  const properties = componentPropertiesOf(graph.getEntry(definitionId));
  return [
    definitionId,
    ...(properties ?? []).flatMap((property) => [
      ...property.targets.map((item) => item.id),
      // (ADR-294: a variable property's default is its input variable's.)
      ...(property.variableId ? [property.variableId] : []),
    ]),
  ];
}

/**
 * What a target's prop shows without its own write — the inherited value, else the contract's
 * default (the Properties field's `baseValue`).
 */
export function catalogPropBaseValue(
  graph: CatalogReader,
  target: EditTarget,
  key: string,
): unknown {
  const inherited = readPropSource(graph, target, key).inherited.value;
  if (inherited !== undefined) return inherited;
  const definitionId = catalogTargetDefinitionId(graph, target);
  return catalogSemanticContracts(
    definitionId,
    definitionTypeName(graph, definitionId),
  )[key]?.default;
}

/** Props whose clearing is the empty value, not 「back to the inherited value」. */
const BLANKABLE_KEYS: ReadonlySet<string> = new Set(["href"]);

/** What a target writes itself for a key (`PropReading.own`). */
type OwnWrite = (
  target: EditTarget,
  key: string,
) => WriteValue<AuthoredValue> | undefined;

/**
 * A Properties patch as one command (ADR-359 decision 10): a value the user gives is set — also one
 * equal to what the target inherits, so it stays when the origin changes. `undefined` and the keys in
 * `reset` remove the own write, back to the inherited value. Each target is judged by its own
 * write: one that already holds the value is left alone. `undefined` = nothing changes.
 */
export function catalogSemanticPatchCommand(
  targets: readonly EditTarget[],
  patch: Readonly<Record<string, unknown>>,
  own: OwnWrite,
  base?: (target: EditTarget, key: string) => unknown,
  reset?: ReadonlySet<string>,
): CatalogCommand | undefined {
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  // (The writes of targets that change the same way go as one.)
  const groups = new Map<
    string,
    { targets: EditTarget[]; props: Record<string, PropWrites[string]> }
  >();
  for (const target of targets) {
    const props: Record<string, PropWrites[string]> = {};
    for (const [key, value] of Object.entries(patch)) {
      const removes = value === undefined || reset?.has(key);
      // A cleared URL is a real value when the target would otherwise show one: removing the own
      // write brings the origin's value back (a sample row's `/settings`), so a parent row could
      // never lose its link (and stay a row that opens and closes, RAC `NavigationTreeItem`).
      const inherited =
        removes && !reset?.has(key) && BLANKABLE_KEYS.has(key)
          ? base?.(target, key)
          : undefined;
      const write: PropWrites[string] =
        typeof inherited === "string" && inherited !== ""
          ? { kind: "set", value: "" }
          : removes
            ? { kind: "remove" }
            : { kind: "set", value: value as AuthoredValue };
      const before = own(target, key);
      if (write.kind === "remove" ? !before : same(before, write)) continue;
      props[key] = write;
    }
    if (!Object.keys(props).length) continue;
    const id = JSON.stringify(props);
    const group = groups.get(id);
    if (group) group.targets.push(target);
    else groups.set(id, { targets: [target], props });
  }
  const commands = [...groups.values()].map((group) =>
    setFields({ ...group, label: "Edit properties" }),
  );
  if (commands.length < 2) return commands[0];
  return (reader) => composeOver(reader, "Edit properties", commands);
}

/**
 * ADR-257 Phase 2 — a table Cell's column span: the span command per owned Cell (the row keeps one
 * cell per column — the cells to the right are taken, new empty ones left). Undefined when a
 * target is not an owned Cell (the plain prop write).
 */
export function catalogCellSpanCommand(
  graph: CatalogGraph,
  targets: readonly EditTarget[],
  value: unknown,
  current: (key: string) => unknown,
  newId?: NewId,
): CatalogCommand | undefined {
  if (!targets.length) return undefined;
  const cells = targets.flatMap((target) => {
    if (target.kind !== "node") return [];
    const entry = graph.getEntry(target.id);
    return entry?.kind === "node" &&
      definitionTypeName(graph, entry.definitionId) === "Cell"
      ? [target.id]
      : [];
  });
  if (cells.length !== targets.length) return undefined;
  const span = value === undefined ? 1 : Number(value);
  if (JSON.stringify(current("colSpan") ?? 1) === JSON.stringify(span))
    return undefined;
  const buildCell = newId
    ? () => {
        const definitionId = catalogPaletteDefinitionId(graph.library, "Cell");
        const cell = {
          kind: "node" as const,
          id: newId("node") as (typeof cells)[number],
          definitionId,
          children: [],
          props: definitionId.startsWith("lib:")
            ? catalogCreationProps(
                graph,
                definitionId as `lib:definition:${string}`,
                "Cell",
              )
            : {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        };
        return { entries: [cell], rootId: cell.id };
      }
    : undefined;
  const commands = cells.map((cell) =>
    setTableCellSpan({ cell, span, buildCell }),
  );
  return commands.length === 1
    ? commands[0]
    : () => composeCommands(graph, "Edit column span", commands);
}

/** ADR-258 Decision 8 — the props a Color control's color space · channels · value live in. */
const COLOR_CONTROL_KEYS = [
  "colorSpace",
  "channel",
  "xChannel",
  "yChannel",
  "defaultValue",
  // (ColorField's value.)
  "value",
] as const;

const COLOR_CONTROL_PATCH_TYPES: ReadonlySet<string> = new Set([
  "ColorArea",
  "ColorSlider",
  "ColorField",
]);

/**
 * ADR-258 Decision 8 — a props patch on ColorArea · ColorSlider · ColorField targets, widened per target
 * (`normalizeColorControlPatch` against that target's own effective props) so one write keeps the
 * color space and the channels a combination RAC accepts. Targets whose widened patch is the same
 * share one command. `undefined` when no target is a Color control or the patch touches none of
 * its keys (the plain patch).
 */
export function catalogColorControlPatchCommand(
  graph: CatalogGraph,
  targets: readonly EditTarget[],
  patch: Readonly<Record<string, unknown>>,
  currentOf: (target: EditTarget, key: string) => unknown,
  reset?: ReadonlySet<string>,
): CatalogCommand | undefined {
  if (!COLOR_CONTROL_KEYS.some((key) => key in patch)) return undefined;
  const types = targets.map((target) => {
    if (target.kind !== "node") return "";
    const entry = graph.getEntry(target.id);
    if (entry?.kind !== "node") return "";
    try {
      return definitionTypeName(graph, entry.definitionId);
    } catch {
      return "";
    }
  });
  if (!types.some((type) => COLOR_CONTROL_PATCH_TYPES.has(type)))
    return undefined;
  const groups = new Map<
    string,
    { targets: EditTarget[]; patch: Record<string, unknown> }
  >();
  targets.forEach((target, index) => {
    const props = Object.fromEntries(
      COLOR_CONTROL_KEYS.map((key) => [key, currentOf(target, key)]),
    );
    const widened = normalizeColorControlPatch(types[index]!, props, patch);
    // (Only the keys the user gave are stated; one added here to fit them is written when it differs.)
    for (const [key, value] of Object.entries(widened))
      if (
        !(key in patch) &&
        JSON.stringify(value) === JSON.stringify(props[key])
      )
        delete widened[key];
    const id = JSON.stringify(
      Object.entries(widened).map(([key, value]) => [key, value ?? null]),
    );
    const group = groups.get(id) ?? { targets: [], patch: widened };
    group.targets.push(target);
    groups.set(id, group);
  });
  const commands = [...groups.values()].flatMap((group) => {
    const command = catalogSemanticPatchCommand(
      group.targets,
      group.patch,
      (target, key) => readPropSource(graph, target, key).own,
      (target, key) => catalogPropBaseValue(graph, target, key),
      reset,
    );
    return command ? [command] : [];
  });
  if (commands.length < 2) return commands[0];
  return () => composeCommands(graph, "Edit properties", commands);
}

/**
 * The Properties patch as one step: binding keys (`bindingKeys`, the contract's `binding` fields)
 * write the targets' typed binding, the rest their props. A picker value the document cannot hold
 * refuses the step (`UNSUPPORTED_BINDING`); `undefined` = nothing changes.
 */
export function catalogPropertiesPatchCommand(
  graph: CatalogGraph,
  targets: readonly EditTarget[],
  patch: Readonly<Record<string, unknown>>,
  current: (key: string) => unknown,
  bindingKeys: ReadonlySet<string>,
  /** New cells when a Cell's `colSpan` narrows (ADR-257 Phase 2) — refused without. */
  newId?: NewId,
  /** Each target's own effective prop (ADR-258 Decision 8 — the color patch is widened per target). */
  currentOf: (target: EditTarget, key: string) => unknown = (_, key) =>
    current(key),
  /** Keys whose value is the base the field goes back to: their own write is removed. */
  reset?: ReadonlySet<string>,
): CatalogCommand | undefined {
  // ADR-352 Phase 4: a Chart's data file is its whole source — its own command.
  if ("dataAsset" in patch && !("dataBinding" in patch)) {
    const ref = patch.dataAsset as string | undefined;
    // (Each target's own — one of a selection may read the file already.)
    if (targets.every((target) => currentOf(target, "dataAsset") === ref))
      return undefined;
    const file = ref ? peekChartFile(ref) : undefined;
    return chartDataFileCommand(
      targets,
      ref,
      file?.status === "ready" ? chartColumnsOfRows(file.rows) : undefined,
    );
  }
  const props: Record<string, unknown> = {};
  const commands: CatalogCommand[] = [];
  // ADR-257 Phase 2: a table Cell's `colSpan` keeps its row aligned (`setTableCellSpan`).
  const spanCommand =
    "colSpan" in patch
      ? catalogCellSpanCommand(graph, targets, patch.colSpan, current, newId)
      : undefined;
  if (spanCommand) commands.push(spanCommand);
  for (const [key, value] of Object.entries(patch)) {
    if (key === "colSpan" && spanCommand) continue;
    if (!bindingKeys.has(key)) {
      props[key] = value;
      continue;
    }
    const ref = catalogBindingRef(value as DataBindingValue | undefined);
    if (ref === null) return () => fail("UNSUPPORTED_BINDING", key);
    const first = targets[0];
    const before = first ? catalogTargetBinding(graph, first) : undefined;
    if (JSON.stringify(before) === JSON.stringify(ref)) continue;
    commands.push(
      catalogBindingCommand(
        targets,
        ref,
        newId,
        (value as DataBindingValue | undefined)?.rowTemplateMode,
      ),
    );
  }
  const propCommand =
    catalogColorControlPatchCommand(graph, targets, props, currentOf, reset) ??
    catalogSemanticPatchCommand(
      targets,
      props,
      (target, key) => readPropSource(graph, target, key).own,
      (target, key) => catalogPropBaseValue(graph, target, key),
      reset,
    );
  if (propCommand) commands.push(propCommand);
  // Prefix/wrapper edits materialize the template parts. Keep this panel's semantic edit atomic
  // with the actual content writes, including resets and already-saved materialized fields.
  for (const target of targets) {
    const parts = catalogOwnedFieldContent(graph, target);
    for (const [key, value] of Object.entries(props)) {
      const part = parts.get(key);
      if (!part) continue;
      const next =
        value === undefined ? catalogPropBaseValue(graph, target, key) : value;
      if (
        JSON.stringify(readPropSource(graph, part.target, part.key).value) ===
        JSON.stringify(next)
      )
        continue;
      commands.push(
        setFields({
          targets: [part.target],
          props: {
            [part.key]: { kind: "set", value: (next ?? "") as AuthoredValue },
          },
        }),
      );
    }
  }
  if (commands.length < 2) return commands[0];
  return () => composeCommands(graph, "Edit properties", commands);
}
