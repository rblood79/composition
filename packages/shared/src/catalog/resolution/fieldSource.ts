import type {
  AuthoredValue,
  CatalogReader,
  DefinitionId,
  DescendantOverride,
  EditTarget,
  InstanceAddress,
  LibraryTemplateId,
  NodeEntry,
  NodeId,
  TemplateId,
  WriteValue,
} from "../document/types";
import { descendantPatchOf } from "../document/types";
import { boundLabelOrigin } from "../document/originFork";
import {
  copyRootWrites,
  originDefaultReachesRoot,
  originKeyOfCopyRoot,
  projectOverrideOf,
  readsOriginKey,
} from "../document/originRootDefaults";
import {
  catalogCopyLibraryTexts,
  catalogCopyProps,
  catalogDefinitionDefaults,
  catalogSiteLanguage,
  catalogTemplateProps,
} from "../document/templateLocalizedProps";
import { componentPropertiesOf } from "../document/componentProperties";
import { CatalogValidationError } from "../document/validation";
import { nodeOwnedChildren, overridesAt } from "./templateOwners";
import { isInOwnCollection, isInOwnGroup } from "../document/collectionItems";
import { DISPLAY_STATE_PROPS } from "./displayStateProps";
import {
  CATALOG_FORM_CONTEXT_KEYS,
  CATALOG_FORM_FIELDS,
} from "../document/formContext";

/**
 * ADR-248 Phase 4c — where a prop value an edit target shows comes from, in the resolver's
 * precedence: the target's own write (an owned node's prop, a template position's path patch),
 * the enclosing instance's value for a composite root, a display state (a state origin), the
 * enclosing library template's patch, the template node, then the project and definition
 * defaults. Reads only the records on the way (no document scan).
 *
 * Panels read `value` (authored, before rules and bindings — the effective value is the resolved
 * record's), `own` (what a reset removes) and `inherited` (what shows after a reset).
 */
export type PropSource =
  | "own"
  | "instance"
  // (ADR-261 Decision 4 — the enclosing instance's component property driving this origin node.)
  | "property"
  | "state"
  // (The nearest Form's value — S2 Form context, `formContext.ts`.)
  | "form"
  | "library-patch"
  | "template"
  | "project-default"
  | "definition-default";
export interface PropLayer {
  source: PropSource;
  /** `undefined` for a mask (the layer hides every value below it). */
  value: AuthoredValue | undefined;
  /**
   * A `template` layer: the instance whose props a `{name}` binding written there reads — the
   * instance enclosing the position (its own template tree), or the position itself standing as
   * the root of a collapsed composite (`definitionChain` descending into a root template).
   */
  binder?: TemplateBinder;
}
export interface TemplateBinder {
  definitionId: DefinitionId;
  at: "enclosing" | "self";
}
export interface PropReading {
  /** The authored value shown (the first layer), `undefined` when none sets it or it is masked. */
  value: AuthoredValue | undefined;
  source?: PropSource;
  /** The target's own write, if any. */
  own?: WriteValue<AuthoredValue>;
  /** What shows without the own write. */
  inherited: { value: AuthoredValue | undefined; source?: PropSource };
  layers: readonly PropLayer[];
}

type TemplateRecord = {
  definitionId: DefinitionId;
  children: readonly TemplateId[];
  props: Readonly<Record<string, unknown>>;
  displayState?: keyof typeof DISPLAY_STATE_PROPS;
  descendantPatches?: readonly {
    templatePath: readonly string[];
    props?: Readonly<Record<string, unknown>>;
  }[];
};

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

function readTemplate(reader: CatalogReader, id: TemplateId): TemplateRecord {
  const template = id.startsWith("lib:")
    ? reader.library.templates.get(id as LibraryTemplateId)
    : reader.getEntry(id);
  if (!template || ("kind" in template && template.kind !== "node"))
    throw new CatalogValidationError("DANGLING_TEMPLATE", id);
  return template as TemplateRecord;
}
function readDefinition(reader: CatalogReader, id: DefinitionId) {
  const definition = id.startsWith("lib:")
    ? reader.library.definitions.get(id as `lib:definition:${string}`)
    : reader.getEntry(id);
  if (!definition || ("kind" in definition && definition.kind !== "definition"))
    throw new CatalogValidationError("DANGLING_DEFINITION", id);
  return definition as {
    name: string;
    mode: string;
    templateRootId?: TemplateId;
    accepts: Readonly<Record<string, unknown>>;
    defaults: Readonly<Record<string, unknown>>;
  };
}
/**
 * A template position's props in the site's language: a library node's `localizedProps`, or an
 * unlocked origin's copy node's library texts (`catalogCopyProps`).
 */
function templatePropsOf(
  reader: CatalogReader,
  template: TemplateRecord,
): Readonly<Record<string, unknown>> {
  const language = catalogSiteLanguage(reader);
  return "kind" in template
    ? catalogCopyProps(reader.library, template as NodeEntry, language)
    : catalogTemplateProps(template, language);
}
/** A template value: a project template node holds writes, a library template plain values. */
function templateLayer(value: unknown): PropLayer["value"] | typeof ABSENT {
  if (value === undefined) return ABSENT;
  if (value && typeof value === "object" && "kind" in value) {
    const write = value as WriteValue<AuthoredValue>;
    if (write.kind === "set") return write.value;
    if (write.kind === "mask") return undefined;
    return ABSENT;
  }
  return value as AuthoredValue;
}
const ABSENT = Symbol("absent");

/** Project default (a definition override) then the definition default of a prop. */
function defaultLayers(
  reader: CatalogReader,
  definitionId: DefinitionId,
  key: string,
): PropLayer[] {
  const layers: PropLayer[] = [];
  const write = projectOverrideOf(reader, definitionId)?.defaults[key];
  if (write?.kind === "set")
    layers.push({ source: "project-default", value: write.value });
  else if (write?.kind === "mask")
    layers.push({ source: "project-default", value: undefined });
  // (A library origin's defaults in the site's language — `catalogDefinitionDefaults`.)
  const own = catalogDefinitionDefaults(
    reader.library,
    readDefinition(reader, definitionId),
    catalogSiteLanguage(reader),
  )[key];
  if (own !== undefined)
    layers.push({
      source: "definition-default",
      value: own as AuthoredValue,
    });
  return layers;
}

/**
 * Layers of a template node and what it stands on. A leaf template: its display state (outer
 * one first), the enclosing library patch, its own value, its definition's defaults. A composite
 * template (a nested instance): its own values are the instance's for its root — they beat the
 * display state, which passes to the root (an instance position's state replaces the root's).
 */
function templateChain(
  reader: CatalogReader,
  templateId: TemplateId,
  key: string,
  libraryPatch: PropLayer | undefined,
  seen: ReadonlySet<string> = new Set(),
  outerState?: TemplateRecord["displayState"],
  ancestors: Ancestors = NO_ANCESTORS,
  context?: PropLayer,
  binder?: TemplateBinder,
  /** The composite whose root this template is, where it takes `key` itself. */
  origin?: DefinitionId,
): PropLayer[] {
  const template = readTemplate(reader, templateId);
  const state = ownedSelection(
    reader,
    template.definitionId,
    outerState ?? template.displayState,
    ancestors,
  );
  const layers: PropLayer[] = [];
  const props = templatePropsOf(reader, template);
  const own = Object.hasOwn(props, key) ? templateLayer(props[key]) : ABSENT;
  // The state sets the node's own accepted boolean props (a composite accepts its schema; its
  // root's props take the state below its instance values).
  const forced =
    state &&
    readDefinition(reader, template.definitionId).accepts[key] === "boolean"
      ? DISPLAY_STATE_PROPS[state]?.[key]
      : undefined;
  if (forced !== undefined) layers.push({ source: "state", value: forced });
  // (The Form context: under the authored values and the display state, over the template's.)
  if (context) layers.push(context);
  if (libraryPatch) layers.push(libraryPatch);
  const written: PropLayer[] =
    own === ABSENT
      ? []
      : [{ source: "template", value: own, ...(binder ? { binder } : {}) }];
  layers.push(
    ...(origin
      ? originRootLayers(reader, origin, template, key, written)
      : written),
    ...definitionChain(
      reader,
      template.definitionId,
      key,
      seen,
      state,
      ancestors,
    ),
  );
  return layers;
}
/**
 * The values a composite gives its own root for a key it accepts, in the resolver's order (ADR-359
 * Phase 2): the project's default stands in for the root's own value, which stands over the value
 * the origin was declared with. A root that binds the key (`size: "{size}"`) has no value of its
 * own: the defaults are what it reads. An unlocked origin's copy that wrote another value keeps it.
 */
function originRootLayers(
  reader: CatalogReader,
  origin: DefinitionId,
  root: TemplateRecord,
  key: string,
  written: readonly PropLayer[],
): PropLayer[] {
  const definition = readDefinition(reader, origin);
  const defaults = defaultLayers(reader, origin, key);
  const value = written[0]?.value;
  if (readsOriginKey(definition, value)) {
    const name = WHOLE_TEMPLATE_BINDING.exec(value as string)?.[1];
    // (Bound to another of its keys: that key's value, read through the binding.)
    return name && name !== key && Object.hasOwn(definition.accepts, name)
      ? [...written, ...defaults]
      : defaults;
  }
  const override = projectOverrideOf(reader, origin);
  if (
    !override ||
    !originDefaultReachesRoot(reader.library, override, root, key)
  )
    return [...written, ...defaults];
  return [
    ...defaults.filter((layer) => layer.source === "project-default"),
    ...written,
    ...defaults.filter((layer) => layer.source !== "project-default"),
  ];
}
/** A definition's defaults; a composite's stand around its root template's value of the key. */
function definitionChain(
  reader: CatalogReader,
  definitionId: DefinitionId,
  key: string,
  seen: ReadonlySet<string> = new Set(),
  outerState?: TemplateRecord["displayState"],
  ancestors: Ancestors = NO_ANCESTORS,
  context?: PropLayer,
): PropLayer[] {
  const definition = readDefinition(reader, definitionId);
  const composite =
    definition.mode === "composite" && definition.templateRootId
      ? definition.templateRootId
      : undefined;
  // A composite's own defaults are its schema's; its root's value of the key stands between them
  // (`originRootLayers`). Other keys are its root's.
  if (!composite || seen.has(definitionId))
    return [
      ...(context && !composite ? [context] : []),
      ...(!composite || key in definition.accepts
        ? defaultLayers(reader, definitionId, key)
        : []),
    ];
  return templateChain(
    reader,
    composite,
    key,
    undefined,
    new Set([...seen, definitionId]),
    outerState,
    ancestors,
    context,
    { definitionId, at: "self" },
    Object.hasOwn(definition.accepts, key) ? definitionId : undefined,
  );
}

function overrideAt(
  owner: NodeEntry,
  address: InstanceAddress,
): DescendantOverride | undefined {
  return owner.descendantOverrides.find(
    (item) =>
      sameIds(item.address.instances, address.instances) &&
      sameIds(item.address.templatePath, address.templatePath),
  );
}
/** The path from a template root to one of its nodes (a walk inside one template). */
function pathInside(
  reader: CatalogReader,
  rootId: TemplateId,
  sought: TemplateId,
): TemplateId[] | undefined {
  if (rootId === sought) return [rootId];
  const template = readTemplate(reader, rootId);
  // (A project template node's slot contents are positions too — ADR-260 Decision 11.)
  for (const child of "kind" in template
    ? nodeOwnedChildren(template as unknown as NodeEntry)
    : template.children) {
    const rest = pathInside(reader, child, sought);
    if (rest) return [rootId, ...rest];
  }
  return undefined;
}
/**
 * The position a nested instance root stands in: the address of the template position that is
 * the nested instance (its instances without the last, its path inside the enclosing template).
 */
function enclosingAddress(
  reader: CatalogReader,
  owner: NodeEntry,
  instances: readonly (NodeId | TemplateId)[],
): InstanceAddress {
  const outer = instances.slice(0, -1);
  const position = instances[instances.length - 1] as TemplateId;
  const scopeDefinition =
    outer.length === 1
      ? owner.definitionId
      : readTemplate(reader, outer[outer.length - 1] as TemplateId)
          .definitionId;
  const root = readDefinition(reader, scopeDefinition).templateRootId;
  const templatePath = root && pathInside(reader, root, position);
  if (!templatePath)
    throw new CatalogValidationError("INSTANCE_POSITION_NOT_FOUND", position);
  return { instances: outer, templatePath };
}

/**
 * ADR-261 Decision 4 — the value a text property of the enclosing component writes on this origin
 * node's `key` (the resolver's property scope): the composite position's own value — the owner's
 * root write, or a nested instance's value under the owner's patch at it.
 */
function propertyLayer(
  reader: CatalogReader,
  owner: NodeEntry,
  instances: readonly (NodeId | TemplateId)[],
  templateId: TemplateId,
  key: string,
): PropLayer | undefined {
  const step = instances[instances.length - 1];
  const scope =
    instances.length === 1
      ? owner
      : step.startsWith("project:")
        ? reader.getEntry(step)
        : undefined;
  if (scope?.kind !== "node" || !scope.definitionId.startsWith("project:"))
    return undefined;
  const property = componentPropertiesOf(
    reader.getEntry(scope.definitionId),
  )?.find(
    (item) =>
      item.kind === "text" &&
      item.targets.some(
        (target) => target.id === templateId && target.prop === key,
      ),
  );
  if (!property) return undefined;
  let write = scope.props[property.key];
  if (instances.length > 1) {
    const outer = instances.slice(0, -1);
    const patched = descendantPatchOf(
      owner.descendantOverrides.find(
        (item) =>
          item.address.templatePath[item.address.templatePath.length - 1] ===
            step && sameIds(item.address.instances, outer),
      ),
    )?.props?.[property.key];
    if (patched) write = patched;
  }
  return write?.kind === "set" && typeof write.value === "string"
    ? { source: "property", value: write.value }
    : undefined;
}

const WHOLE_TEMPLATE_BINDING = /^\{([a-zA-Z][a-zA-Z0-9_-]*)\}$/;
/**
 * A template position's prop written as one `{name}` binding its origin accepts (a Popover's
 * `offset: "{offset}"`, a Label's `{label}`) shows the binder instance's `name` — the resolver
 * binds it there (ADR-254 Decision 5 for text; every prop the same). From that layer down the
 * reading is the binder's reading of `name` (its own write counts as the instance's value, not
 * this position's). A name the origin does not accept (a `{field}` row-data binding) stays as
 * written; a binding with no value below it shows nothing (the resolver keeps its placeholder,
 * which hides the part).
 */
function followTemplateBinding(
  reader: CatalogReader,
  target: EditTarget,
  layers: PropLayer[],
  following: ReadonlySet<string>,
): PropLayer[] {
  const index = layers.findIndex(
    (layer) =>
      layer.source === "template" &&
      layer.binder !== undefined &&
      typeof layer.value === "string" &&
      WHOLE_TEMPLATE_BINDING.test(layer.value),
  );
  if (index < 0) return layers;
  const layer = layers[index]!;
  const name = WHOLE_TEMPLATE_BINDING.exec(layer.value as string)![1]!;
  const binder = layer.binder!;
  const followKey = `${binder.definitionId}:${binder.at}:${name}`;
  if (
    following.has(followKey) ||
    !Object.hasOwn(readDefinition(reader, binder.definitionId).accepts, name)
  )
    return layers;
  let bound: EditTarget = target;
  if (binder.at === "enclosing") {
    if (target.kind !== "node") {
      const owner = reader.getEntry(target.ownerId);
      if (owner?.kind !== "node") return layers;
      const { instances } = target.address;
      bound =
        instances.length === 1
          ? { kind: "node", id: owner.id }
          : {
              kind: "descendant",
              ownerId: owner.id,
              address: enclosingAddress(reader, owner, instances),
            };
    }
  }
  return [
    ...layers.slice(0, index),
    ...propLayers(reader, bound, name, new Set([...following, followKey])).map(
      (found) =>
        found.source === "own"
          ? { ...found, source: "instance" as const }
          : found,
    ),
  ];
}

/** The enclosing library template's patch at a position (a nested library instance). */
function libraryPatchLayer(
  reader: CatalogReader,
  { instances, templatePath }: InstanceAddress,
  key: string,
): PropLayer | undefined {
  const step = instances[instances.length - 1];
  if (instances.length < 2 || !step.startsWith("lib:")) return undefined;
  const value = readTemplate(
    reader,
    step as TemplateId,
  ).descendantPatches?.find((item) => sameIds(item.templatePath, templatePath))
    ?.props?.[key];
  return value === undefined
    ? undefined
    : { source: "library-patch", value: value as AuthoredValue };
}

/**
 * An unlocked library origin's copy root shows what its instances do (ADR-359 Phase 2): a key the
 * origin takes is the project's default for it — the copy's own where it holds another value than
 * the library's. `undefined` = not such a key: the node's own layers.
 */
function copyRootLayers(
  reader: CatalogReader,
  node: NodeEntry,
  key: string,
): PropLayer[] | undefined {
  // (By its owner: the index read would make every prop reading depend on every step.)
  const ownerId = reader.ownerOf(node.id);
  const owner = ownerId?.startsWith("project:definitionOverride:")
    ? reader.getEntry(ownerId)
    : undefined;
  const origin =
    owner?.kind === "definitionOverride" && owner.templateRootId === node.id
      ? owner.targetId
      : undefined;
  if (!originKeyOfCopyRoot(reader.library, origin, key)) return undefined;
  const own = node.props[key];
  const value = own?.kind === "set" ? own.value : undefined;
  const bound =
    readsOriginKey(readDefinition(reader, origin), value) &&
    WHOLE_TEMPLATE_BINDING.exec(value as string)?.[1];
  const name = bound || key;
  const defaults = defaultLayers(reader, origin, name).map((layer) =>
    layer.source === "project-default"
      ? { ...layer, source: "own" as const }
      : layer,
  );
  if (bound) return defaults;
  return defaults[0]?.source === "own" &&
    !copyRootWrites(reader.library, origin, node, key)
    ? defaults
    : undefined;
}

function propLayers(
  reader: CatalogReader,
  target: EditTarget,
  key: string,
  following: ReadonlySet<string> = new Set(),
): PropLayer[] {
  if (target.kind === "node") {
    const node = reader.getEntry(target.id);
    if (node?.kind !== "node")
      throw new CatalogValidationError("NODE_REQUIRED", target.id);
    if (key === "label") {
      const origin = reader.definitionOfTemplateRoot(node.id);
      if (boundLabelOrigin(reader.library, origin))
        return defaultLayers(reader, origin, key).map((layer) =>
          layer.source === "project-default"
            ? { ...layer, source: "own" }
            : layer,
        );
    }
    const copied = copyRootLayers(reader, node, key);
    if (copied) return copied;
    const own = node.props[key];
    // (An owned copy of an origin position · an unlocked origin's copy node leaves its library texts
    // unwritten: they are its template's value, in the site's language — not the user's — and what
    // a reset goes back to.)
    const library = catalogCopyLibraryTexts(
      reader.library,
      node,
      catalogSiteLanguage(reader),
    );
    return followTemplateBinding(
      reader,
      target,
      [
        ...(own?.kind === "set"
          ? [{ source: "own" as const, value: own.value }]
          : own?.kind === "mask"
            ? [{ source: "own" as const, value: undefined }]
            : []),
        ...(library && Object.hasOwn(library, key)
          ? [{ source: "template" as const, value: library[key] }]
          : []),
        ...definitionChain(
          reader,
          node.definitionId,
          key,
          new Set(),
          undefined,
          lazy(() => nodeAncestors(reader, node.id)),
          formContextLayer(reader, target, node.definitionId, key),
        ),
      ],
      following,
    );
  }
  const owner = reader.getEntry(target.ownerId);
  if (owner?.kind !== "node")
    throw new CatalogValidationError("NODE_REQUIRED", target.ownerId);
  const { instances, templatePath } = target.address;
  const layers: PropLayer[] = [];
  // The owner's write, then those of the project template nodes on the way — the origin's values
  // (ADR-260 Decision 11, the resolver's layering).
  for (const found of overridesAt(
    (id) => reader.getEntry(id),
    owner,
    instances,
    templatePath,
  )) {
    const patched = descendantPatchOf(found.override)?.props?.[key];
    const source = found.owner === owner ? "own" : "template";
    if (patched?.kind === "set") layers.push({ source, value: patched.value });
    else if (patched?.kind === "mask")
      layers.push({ source, value: undefined });
  }
  const property = propertyLayer(
    reader,
    owner,
    instances,
    templatePath[templatePath.length - 1],
    key,
  );
  if (property) layers.push(property);
  // A composite root: the instance's value for it (the owner node, or the enclosing position's
  // own patch and template value) and the enclosing position's display state.
  let enclosingState: TemplateRecord["displayState"];
  if (templatePath.length === 1) {
    if (instances.length === 1) {
      const write = owner.props[key];
      if (write?.kind === "set")
        layers.push({ source: "instance", value: write.value });
    } else {
      const enclosing = enclosingAddress(reader, owner, instances);
      const change = overrideAt(owner, enclosing);
      const write = descendantPatchOf(change)?.props?.[key];
      const position = readTemplate(
        reader,
        enclosing.templatePath[enclosing.templatePath.length - 1],
      );
      enclosingState = position.displayState;
      const value =
        write?.kind === "set"
          ? write.value
          : (libraryPatchLayer(reader, enclosing, key)?.value ??
            templateLayer(templatePropsOf(reader, position)[key]));
      if (value !== ABSENT && value !== undefined)
        layers.push({ source: "instance", value });
    }
  }
  const libraryPatch = libraryPatchLayer(reader, target.address, key);
  // The position's own template tree: its `{name}` bindings read the enclosing instance.
  const enclosingDefinition =
    instances.length === 1
      ? owner.definitionId
      : readTemplate(reader, instances[instances.length - 1] as TemplateId)
          .definitionId;
  layers.push(
    ...templateChain(
      reader,
      templatePath[templatePath.length - 1],
      key,
      libraryPatch,
      new Set(),
      enclosingState,
      lazy(() => positionAncestors(reader, owner, target.address)),
      formContextLayer(
        reader,
        target,
        readTemplate(reader, templatePath[templatePath.length - 1])
          .definitionId,
        key,
      ),
      { definitionId: enclosingDefinition, at: "enclosing" },
      templatePath.length === 1 &&
        Object.hasOwn(readDefinition(reader, enclosingDefinition).accepts, key)
        ? enclosingDefinition
        : undefined,
    ),
  );
  return followTemplateBinding(reader, target, layers, following);
}

/** The definition a definition draws: a composite's root template's, else its own. */
function shownDefinition(
  reader: CatalogReader,
  definitionId: DefinitionId,
  seen: ReadonlySet<string> = new Set(),
): ReturnType<typeof readDefinition> {
  const definition = readDefinition(reader, definitionId);
  return definition.mode === "composite" &&
    definition.templateRootId &&
    !seen.has(definitionId)
    ? shownDefinition(
        reader,
        readTemplate(reader, definition.templateRootId).definitionId,
        new Set([...seen, definitionId]),
      )
    : definition;
}
/**
 * The edit targets above a target, nearest first — the positions above it in its template, then
 * above each enclosing instance position, then the owner and its ancestors (`positionAncestors`).
 */
function* targetsAbove(
  reader: CatalogReader,
  target: EditTarget,
): Generator<{ target: EditTarget; definitionId: DefinitionId }> {
  let ownerId: NodeId = target.kind === "node" ? target.id : target.ownerId;
  if (target.kind === "descendant") {
    const owner = reader.getEntry(target.ownerId);
    if (owner?.kind !== "node") return;
    let at = target.address;
    for (;;) {
      for (let length = at.templatePath.length - 1; length >= 1; length--) {
        const templatePath = at.templatePath.slice(0, length);
        yield {
          target: {
            kind: "descendant",
            ownerId: target.ownerId,
            address: { instances: at.instances, templatePath },
          },
          definitionId: readTemplate(reader, templatePath[length - 1])
            .definitionId,
        };
      }
      if (at.instances.length <= 1) break;
      at = enclosingAddress(reader, owner, at.instances);
    }
    yield {
      target: { kind: "node", id: owner.id },
      definitionId: owner.definitionId,
    };
    ownerId = owner.id;
  }
  for (
    let at = reader.ownerOf(ownerId);
    at !== undefined;
    at = reader.ownerOf(at)
  ) {
    const entry = reader.getEntry(at);
    if (entry?.kind !== "node") break;
    yield {
      target: { kind: "node", id: entry.id },
      definitionId: entry.definitionId,
    };
  }
}
/**
 * The S2 Form context layer of a field's prop (`formContext.ts` — the resolver's
 * `applyFormContext`): the nearest Form's value of a context key the field accepts.
 */
function formContextLayer(
  reader: CatalogReader,
  target: EditTarget,
  definitionId: DefinitionId,
  key: string,
): PropLayer | undefined {
  if (!(CATALOG_FORM_CONTEXT_KEYS as readonly string[]).includes(key))
    return undefined;
  const shown = shownDefinition(reader, definitionId);
  if (!CATALOG_FORM_FIELDS.has(shown.name) || !(key in shown.accepts))
    return undefined;
  for (const above of targetsAbove(reader, target))
    if (shownDefinition(reader, above.definitionId).name === "Form") {
      const value = readPropSource(reader, above.target, key).value;
      return value === undefined ? undefined : { source: "form", value };
    }
  return undefined;
}

/**
 * A selection display state the node's RAC collection (its keys) or group (its value) owns is not
 * forced — as the resolver (ADR-256 후속 7): `ancestors` are the node's ancestor type names,
 * nearest first.
 */
function ownedSelection(
  reader: CatalogReader,
  definitionId: DefinitionId,
  state: TemplateRecord["displayState"],
  ancestors: Ancestors,
): TemplateRecord["displayState"] {
  if (state !== "selected" && state !== "unselected") return state;
  const name = readDefinition(reader, definitionId).name;
  return isInOwnCollection(name, ancestors()) || isInOwnGroup(name, ancestors())
    ? undefined
    : state;
}
/** A node's ancestor type names, walked only when a selection display state asks (prop reads). */
type Ancestors = () => readonly string[];
const NO_ANCESTORS: Ancestors = () => [];
function lazy(walk: () => readonly string[]): Ancestors {
  let names: readonly string[] | undefined;
  return () => (names ??= walk());
}
/** A document node's ancestor type names, nearest first. */
function nodeAncestors(reader: CatalogReader, id: string): string[] {
  const names: string[] = [];
  for (let at = reader.ownerOf(id); at !== undefined; at = reader.ownerOf(at)) {
    const entry = reader.getEntry(at);
    if (entry?.kind !== "node") break;
    names.push(readDefinition(reader, entry.definitionId).name);
  }
  return names;
}
/**
 * A template position's ancestor type names, nearest first: the positions above it in its
 * template, then those above each enclosing instance position, then the owner and its ancestors.
 */
function positionAncestors(
  reader: CatalogReader,
  owner: NodeEntry,
  address: InstanceAddress,
): string[] {
  const names: string[] = [];
  let at = address;
  for (;;) {
    for (const templateId of at.templatePath.slice(0, -1).reverse())
      names.push(
        readDefinition(reader, readTemplate(reader, templateId).definitionId)
          .name,
      );
    if (at.instances.length <= 1) break;
    at = enclosingAddress(reader, owner, at.instances);
  }
  names.push(readDefinition(reader, owner.definitionId).name);
  return [...names, ...nodeAncestors(reader, owner.id)];
}

/**
 * ADR-352 Phase 4 — a Chart's sample rows · connection · data file are one source, the nearest layer's that names one
 * (the resolver's rule): whether that is not a file.
 */
function namesRows(reader: CatalogReader, target: EditTarget): boolean {
  type Writes = Readonly<Record<string, { kind: string }>> | undefined;
  const named = (props: Writes, bound = false): boolean | undefined =>
    props?.dataAsset?.kind === "set"
      ? false
      : bound || props?.data?.kind === "set"
        ? true
        : undefined;
  let at: EntryLike | undefined;
  if (target.kind === "node") at = reader.getEntry(target.id);
  else {
    const owner = reader.getEntry(target.ownerId);
    const { instances, templatePath } = target.address;
    if (owner?.kind === "node")
      for (const found of overridesAt(
        (id) => reader.getEntry(id),
        owner,
        instances,
        templatePath,
      )) {
        const own = named(descendantPatchOf(found.override)?.props);
        if (own !== undefined) return own;
      }
    at = readTemplate(reader, templatePath[templatePath.length - 1]!);
  }
  for (const seen = new Set<unknown>(); at && !seen.has(at);) {
    seen.add(at);
    // (A Library template holds none of the three but the origin's sample.)
    if (!("kind" in at) || at.kind !== "node") return false;
    const own = named(at.props, !!at.binding);
    if (own !== undefined) return own;
    const { templateRootId } = readDefinition(reader, at.definitionId);
    at = templateRootId ? readTemplate(reader, templateRootId) : undefined;
  }
  return false;
}
type EntryLike =
  ReturnType<CatalogReader["getEntry"]> | ReturnType<typeof readTemplate>;

/** Where a target's prop value comes from (see the module comment). */
export function readPropSource(
  reader: CatalogReader,
  target: EditTarget,
  key: string,
): PropReading {
  const all = propLayers(reader, target, key);
  const layers =
    key === "dataAsset" && all.length > 0 && namesRows(reader, target)
      ? []
      : all;
  const [first] = layers;
  const ownLayer = first?.source === "own" ? first : undefined;
  const below = ownLayer ? layers[1] : first;
  return {
    value: first?.value,
    ...(first ? { source: first.source } : {}),
    ...(ownLayer
      ? {
          own:
            ownLayer.value === undefined
              ? { kind: "mask" as const }
              : { kind: "set" as const, value: ownLayer.value },
        }
      : {}),
    inherited: {
      value: below?.value,
      ...(below ? { source: below.source } : {}),
    },
    layers,
  };
}

/**
 * What a new node of a definition shows for `key` before it writes anything — the value a reset
 * falls back to on an owned node (`readPropSource(...).inherited`), read before the node exists:
 * placement (a Form's context, a display state) is not read. A composite's keys outside its schema
 * are its template root's (the reader's — an unlocked origin's template is the project's copy) —
 * the Chart origin keeps every value there (`defaults: {}`), so a creation write compared with the
 * definition's defaults alone was always kept (2026-11-16 /fix: each palette Chart listed ~30
 * Overrides when placed).
 */
export function readDefinitionProp(
  reader: CatalogReader,
  definitionId: DefinitionId,
  key: string,
  following: ReadonlySet<string> = new Set(),
): AuthoredValue | undefined {
  const [first] = definitionChain(reader, definitionId, key);
  // A whole `{name}` binding on the root reads the node's own `name` — none yet: its chain
  // (`followTemplateBinding` with no own layer).
  const name =
    first?.source === "template" && typeof first.value === "string"
      ? WHOLE_TEMPLATE_BINDING.exec(first.value)?.[1]
      : undefined;
  const binder = first?.binder;
  if (name && binder) {
    const followKey = `${binder.definitionId}:${binder.at}:${name}`;
    if (
      !following.has(followKey) &&
      Object.hasOwn(readDefinition(reader, binder.definitionId).accepts, name)
    )
      return readDefinitionProp(
        reader,
        definitionId,
        name,
        new Set([...following, followKey]),
      );
  }
  return first?.value;
}

/** A prop value a target shows now (authored, before rules): `readPropSource(...).value`. */
export function readTargetProp(
  reader: CatalogReader,
  target: EditTarget,
  key: string,
): AuthoredValue | undefined {
  return readPropSource(reader, target, key).value;
}

/**
 * The same prop over several targets (multi-selection): one value, or `mixed` with the distinct
 * values in target order.
 */
export function readCommonProp(
  reader: CatalogReader,
  targets: readonly EditTarget[],
  key: string,
):
  | { mixed: false; value: AuthoredValue | undefined }
  | { mixed: true; values: readonly (AuthoredValue | undefined)[] } {
  const values: (AuthoredValue | undefined)[] = [];
  for (const target of targets) {
    const value = readTargetProp(reader, target, key);
    if (!values.some((seen) => JSON.stringify(seen) === JSON.stringify(value)))
      values.push(value);
  }
  return values.length <= 1
    ? { mixed: false, value: values[0] }
    : { mixed: true, values };
}

/**
 * What a target authors itself (a reset removes it): an owned node's own fields, or a template
 * position's path patch. Style panels read it for their "modified" marks; values stay authored
 * writes (the effective value is the resolved record's).
 */
export interface OwnFields {
  props: NodeEntry["props"];
  visual: NodeEntry["visual"];
  layout: NonNullable<NodeEntry["layout"]>;
  sizing: NodeEntry["sizing"];
  fills?: NodeEntry["fills"];
  fillSizing?: NodeEntry["fillSizing"];
  responsive?: NodeEntry["responsive"];
  visibility?: NodeEntry["visibility"];
  enabled?: boolean;
}
export function readOwnFields(
  reader: CatalogReader,
  target: EditTarget,
): OwnFields {
  if (target.kind === "node") {
    const node = reader.getEntry(target.id);
    if (node?.kind !== "node")
      throw new CatalogValidationError("NODE_REQUIRED", target.id);
    return {
      props: node.props,
      visual: node.visual,
      layout: node.layout ?? {},
      sizing: node.sizing,
      ...(node.fills ? { fills: node.fills } : {}),
      ...(node.fillSizing ? { fillSizing: node.fillSizing } : {}),
      ...(node.responsive ? { responsive: node.responsive } : {}),
      ...(node.visibility ? { visibility: node.visibility } : {}),
      ...(node.enabled !== undefined ? { enabled: node.enabled } : {}),
    };
  }
  const owner = reader.getEntry(target.ownerId);
  if (owner?.kind !== "node")
    throw new CatalogValidationError("NODE_REQUIRED", target.ownerId);
  const patch = descendantPatchOf(overrideAt(owner, target.address));
  if (!patch) return { props: {}, visual: {}, layout: {}, sizing: {} };
  return {
    props: patch.props ?? {},
    visual: patch.visual ?? {},
    layout: patch.layout ?? {},
    sizing: patch.sizing ?? {},
    ...(patch.fills ? { fills: patch.fills } : {}),
    ...(patch.fillSizing ? { fillSizing: patch.fillSizing } : {}),
    ...(patch.responsive ? { responsive: patch.responsive } : {}),
    ...(patch.visibility ? { visibility: patch.visibility } : {}),
    ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
  };
}
