/**
 * ADR-296 Phase 5 · Decision 4 (review h1 · round 2) — an instance's own share inside its component,
 * written on its page element as one `overrides` prop: a key per position — the inner path
 * `'<nested instance>/…/<node>'` (= `InstanceAddress`: each nested template instance by its name in
 * the template holding it, then the target node's name in the final template — names are classes,
 * unique per template, so the path is the address 1:1) — and its value (the position's props ·
 * `hidden` · per When `rules({inherited, own})`). The keys of `inherited` are the origin's rules by
 * their handler names (`on<Node><When>` · `2` …) — the rule ids. Reading it back is instance commands
 * only (descendant patch writes · the inherited rule's off / replace · the position's own rules).
 */
import type {
  CatalogReader,
  DefinitionEntry,
  DefinitionOverrideEntry,
  InstanceAddress,
  InteractionEntry,
  NodeEntry,
  ProjectEntry,
} from "../../catalog/document/types";
import { layoutContentSlotPath } from "../../catalog/commands/project";
import { WHOLE_TEMPLATE_BINDING } from "../../catalog/document/templateBindingValue";
import { isLibraryOrigin } from "../../catalog/runtime/originViewNode";
import { catalogIsEmptyState } from "../../catalog/nesting/nestingRules";
import { codeViewKebab, codeViewTypeName } from "./styleNames";

type Reader = Pick<CatalogReader, "projectId" | "getEntry" | "library">;

/** A template node as the names read it (a project node · a library template node). */
interface TreeNode {
  readonly id: string;
  readonly name?: string;
  readonly definitionId: string;
  readonly children: readonly string[];
  readonly descendantOverrides?: NodeEntry["descendantOverrides"];
  /** The slot this node declares (an instance's `<Slot name>` is this name). */
  readonly slot?: { readonly name: string };
}
function treeNode(reader: Reader, id: string): TreeNode | undefined {
  const entry = reader.getEntry(id);
  if (entry?.kind === "node") return entry as NodeEntry;
  return reader.library.templates.get(id as never) as TreeNode | undefined;
}
/**
 * A tree node's children as the names walk them: its own children, then its slot fills' (the one
 * set the class table and the address path read — 판독 Phase 5 MEDIUM-2 · 수리 검증).
 */
function ownedChildIds(node: TreeNode): readonly string[] {
  const fills = (node.descendantOverrides ?? []).flatMap((fill) =>
    fill.kind === "fillSlot" ? fill.childIds : [],
  );
  return fills.length ? [...node.children, ...fills] : node.children;
}
const typeOf = (reader: Reader, definitionId: string) =>
  codeViewTypeName(reader, definitionId);

/** Each node of a tree → its class (name kebab-case · type · `-2` — 사용자 결정 6), in tree order. */
export function codeViewTreeClasses(
  reader: Reader,
  roots: readonly string[],
): Map<string, string> {
  const taken = new Set<string>();
  const classes = new Map<string, string>();
  const walk = (ids: readonly string[]) => {
    for (const id of ids) {
      const node = treeNode(reader, id);
      if (!node) continue;
      const base = codeViewKebab(
        node.name ?? "",
        codeViewKebab(typeOf(reader, node.definitionId), "node"),
      );
      let name = base;
      for (let index = 2; taken.has(name); index += 1)
        name = `${base}-${index}`;
      taken.add(name);
      classes.set(id, name);
      // (A slot fill's nodes are the tree's too — `codeViewPageNodes` order.)
      walk(ownedChildIds(node));
    }
  };
  walk(roots);
  return classes;
}

/** The template a definition draws (a project component · an unlocked or a library origin). */
export function codeViewTemplateRoot(
  reader: Reader,
  definitionId: string,
): string | undefined {
  if (!definitionId.startsWith("lib:")) {
    const definition = reader.getEntry(definitionId) as
      DefinitionEntry | undefined;
    return definition?.kind === "definition"
      ? definition.templateRootId
      : undefined;
  }
  const project = reader.getEntry(reader.projectId) as ProjectEntry | undefined;
  for (const id of project?.overrideIds ?? []) {
    const override = reader.getEntry(id) as DefinitionOverrideEntry | undefined;
    if (override?.targetId === definitionId && override.templateRootId)
      return override.templateRootId;
  }
  return reader.library.definitions.get(definitionId as never)?.templateRootId;
}

const definitionOf = (reader: Reader, id: string) =>
  treeNode(reader, id)?.definitionId;

/** An address as its `overrides` key (`'left-picker/save-button'`); undefined = not nameable. */
export function codeViewAddressKey(
  reader: Reader,
  address: InstanceAddress,
): string | undefined {
  const [first, ...nested] = address.instances;
  if (!first) return undefined;
  const segments: string[] = [];
  let level = codeViewTemplateRoot(reader, definitionOf(reader, first) ?? "");
  for (const id of nested) {
    if (!level) return undefined;
    const name = codeViewTreeClasses(reader, [level]).get(id);
    if (!name) return undefined;
    segments.push(name);
    level = codeViewTemplateRoot(reader, definitionOf(reader, id) ?? "");
  }
  const target = address.templatePath.at(-1);
  const root = address.templatePath[0] ?? level;
  if (!target || !root) return undefined;
  const name = codeViewTreeClasses(reader, [root]).get(target);
  return name ? [...segments, name].join("/") : undefined;
}

/**
 * ADR-296 follow-up (2026-11-05) — a slot position's key for `<Slot name>`: the address key with
 * the declared slot name as its last segment (`content` — the Popover origin's content frame,
 * whose class would be `frame`). A position that declares no slot keeps its class.
 */
export function codeViewSlotKey(
  reader: Reader,
  address: InstanceAddress,
): string | undefined {
  const key = codeViewAddressKey(reader, address);
  const target = address.templatePath.at(-1);
  const slot = target ? treeNode(reader, target)?.slot?.name : undefined;
  if (!key || !slot) return key;
  const segments = key.split("/");
  segments[segments.length - 1] = slot;
  return segments.join("/");
}

/**
 * `codeViewAddressKey`'s · `codeViewSlotKey`'s inverse for an instance (undefined = no such
 * position). The last segment names a declared slot first, else a node's class.
 */
export function codeViewAddressOf(
  reader: Reader,
  instanceId: string,
  key: string,
  /** The instance's definition (a new instance — not in the document yet). */
  definitionId?: string,
  /** ADR-301 — a `position` key: classes only (a declared slot name is `<Slot name>`'s). */
  classOnly = false,
): InstanceAddress | undefined {
  // A position the instance already writes (its own patch's address — the exact one).
  const own = reader.getEntry(instanceId) as NodeEntry | undefined;
  for (const override of own?.kind === "node" ? own.descendantOverrides : [])
    if (
      codeViewAddressKey(reader, override.address) === key ||
      (!classOnly && codeViewSlotKey(reader, override.address) === key)
    )
      return override.address;
  const segments = key.split("/");
  const instances: string[] = [instanceId];
  let level = codeViewTemplateRoot(
    reader,
    definitionId ?? definitionOf(reader, instanceId) ?? "",
  );
  const find = (root: string, name: string) =>
    [...codeViewTreeClasses(reader, [root])].find(
      ([, item]) => item === name,
    )?.[0];
  for (const segment of segments.slice(0, -1)) {
    if (!level) return undefined;
    const id = find(level, segment);
    if (!id) return undefined;
    instances.push(id);
    level = codeViewTemplateRoot(reader, definitionOf(reader, id) ?? "");
  }
  if (!level) return undefined;
  const last = segments.at(-1)!;
  const target =
    (classOnly
      ? undefined
      : [...codeViewTreeClasses(reader, [level]).keys()].find(
          (id) => treeNode(reader, id)?.slot?.name === last,
        )) ?? find(level, last);
  if (!target) return undefined;
  // The path from the template's root to the target.
  const path = (id: string, trail: string[]): string[] | undefined => {
    const next = [...trail, id];
    if (id === target) return next;
    const node = treeNode(reader, id);
    for (const child of node ? ownedChildIds(node) : []) {
      const found = path(child, next);
      if (found) return found;
    }
    return undefined;
  };
  const templatePath = path(level, []);
  return templatePath
    ? ({ instances, templatePath } as unknown as InstanceAddress)
    : undefined;
}

const pascal = (kebab: string) =>
  kebab
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");

/** A When as a handler name's tail (`onPress` → `Press` · `property:select` → `Select`). */
const whenName = (trigger: string) =>
  pascal(trigger.replace(/^on(?=[A-Z])/, "").replace(/^property:/, ""));

/**
 * The origin's rules on a template node by their handler names (`onSaveButtonPress` ·
 * `onSaveButtonPress2` — the component file's E9 names): rule id → name.
 */
export function codeViewRuleKeys(
  reader: Reader,
  nodeId: string,
  nodeClass: string,
): Map<string, string> {
  const project = reader.getEntry(reader.projectId) as ProjectEntry;
  const counts = new Map<string, number>();
  const out = new Map<string, string>();
  for (const id of project.interactionIds) {
    const rule = reader.getEntry(id) as InteractionEntry | undefined;
    if (rule?.kind !== "interaction" || rule.ownerId !== nodeId || rule.address)
      continue;
    const base = `on${pascal(nodeClass)}${whenName(rule.trigger)}`;
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    out.set(rule.id, count > 1 ? `${base}${count}` : base);
  }
  return out;
}

/** A slot fill of an instance: its position, its key, whether it is the template root's. */
export interface CodeViewSlotFill {
  readonly address: InstanceAddress;
  readonly key: string;
  /** The template root's own slot — its children are the instance element's children. */
  readonly root: boolean;
  readonly childIds: readonly string[];
}

/**
 * A layout instance (a page's body under `applyLayout`): the template path of the slot its page's
 * content fills. The page file writes that fill as the page's own children (the layout itself is
 * the layout route's — `App.tsx`). Undefined = not a layout instance.
 */
function layoutContentPath(
  reader: Reader,
  definitionId: string,
): readonly string[] | undefined {
  if (definitionId.startsWith("lib:")) return undefined;
  const definition = reader.getEntry(definitionId) as
    DefinitionEntry | undefined;
  return definition?.kind === "definition" && definition.usage === "layout"
    ? layoutContentSlotPath(reader as never, definition.id)
    : undefined;
}

/** An instance's slot fills (`fillSlot` overrides), the root's first. */
export function codeViewSlotFills(
  reader: Reader,
  node: Pick<NodeEntry, "definitionId" | "descendantOverrides">,
): CodeViewSlotFill[] {
  const content = layoutContentPath(reader, node.definitionId)?.join();
  const out: CodeViewSlotFill[] = [];
  for (const override of node.descendantOverrides ?? []) {
    if (override.kind !== "fillSlot") continue;
    if (
      override.address.templatePath.some((id) =>
        codeViewRuntimePart(reader, id),
      )
    )
      continue;
    const key = codeViewSlotKey(reader, override.address);
    if (!key) continue;
    out.push({
      address: override.address,
      key,
      root:
        override.address.instances.length === 1 &&
        (content === undefined
          ? override.address.templatePath.length === 1
          : override.address.templatePath.join() === content),
      childIds: override.childIds,
    });
  }
  // (The template's order — a fill's place in its override list moves when it is written.)
  const order = (fill: CodeViewSlotFill) => {
    const root = fill.address.templatePath[0];
    const target = fill.address.templatePath.at(-1);
    const ids = root ? [...codeViewTreeClasses(reader, [root]).keys()] : [];
    return target ? ids.indexOf(target) : -1;
  };
  return out.sort(
    (a, b) =>
      Number(b.root) - Number(a.root) ||
      a.address.instances.length - b.address.instances.length ||
      order(a) - order(b) ||
      a.key.localeCompare(b.key),
  );
}

/** Whether an instance's template root takes children (it declares a slot · it is filled). */
export function codeViewRootSlot(
  reader: Reader,
  node: Pick<NodeEntry, "definitionId" | "descendantOverrides">,
): InstanceAddress | undefined {
  const content = layoutContentPath(reader, node.definitionId);
  if (content)
    return {
      instances: [],
      templatePath: content,
    } as unknown as InstanceAddress;
  const root = codeViewTemplateRoot(reader, node.definitionId);
  if (!root) return undefined;
  const filled = (node.descendantOverrides ?? []).find(
    (item) =>
      item.kind === "fillSlot" &&
      item.address.instances.length === 1 &&
      item.address.templatePath.length === 1,
  );
  if (filled) return filled.address;
  const template = treeNode(reader, root) as
    (TreeNode & { slot?: unknown }) | undefined;
  return template?.slot
    ? ({ instances: [], templatePath: [root] } as unknown as InstanceAddress)
    : undefined;
}

/** Two addresses name the same position (their ids, in order). */
export function codeViewSameAddress(
  a: InstanceAddress | undefined,
  b: InstanceAddress | undefined,
): boolean {
  const same = (x: readonly string[], y: readonly string[]) =>
    x.length === y.length && x.every((id, index) => id === y[index]);
  return (
    !!a &&
    !!b &&
    same(a.instances as readonly string[], b.instances as readonly string[]) &&
    same(
      a.templatePath as readonly string[],
      b.templatePath as readonly string[],
    )
  );
}

/**
 * ADR-301 Decision 1 · 사용자 결정 1 — the template roots whose instance the code writes as its
 * template tree: an overlay trigger (the reference's `<DialogTrigger><Button/><Popover>…`) and a
 * structure whose template root holds only RAC elements as slot positions (`<Tabs><TabList>…` —
 * not a frame, not a group's item box).
 */
const EXPANDED_TRIGGER_TYPES = new Set([
  "DialogTrigger",
  "MenuTrigger",
  "TooltipTrigger",
  "SheetTrigger",
  "PreviewTrigger",
]);
const NOT_AN_ELEMENT_POSITION = new Set([
  "frame",
  "RadioItems",
  "CheckboxItems",
]);

/**
 * S2 정렬 — 선택 부품 묶음 (2026-11-18): the parts S2 Card draws itself — its `SelectionIndicator`
 * and `CardCheckbox` (the Card origin's nodes, so both consumers draw them). S2's use code has no
 * element for them (`<Card><CardPreview>…<Content>…<Footer>`), so an expanded Card instance's
 * code skips their positions.
 */
export function codeViewOwnerDrawnPosition(
  reader: Reader,
  id: string,
): boolean {
  const node = treeNode(reader, id);
  if (!node) return false;
  const type = typeOf(reader, node.definitionId);
  if (type === "SelectionIndicator") return true;
  // (`CardCheckbox` — the plate `frame` around the selection Checkbox)
  const selection = (child: TreeNode | undefined) => {
    const slot = (child as { props?: Record<string, unknown> } | undefined)
      ?.props?.slot;
    return (
      !!child &&
      typeOf(reader, child.definitionId) === "Checkbox" &&
      (slot === "selection" ||
        (typeof slot === "object" &&
          slot !== null &&
          (slot as { value?: unknown }).value === "selection"))
    );
  };
  return (
    type === "frame" &&
    node.children.some((child) => selection(treeNode(reader, child)))
  );
}

/**
 * ADR-332 — an origin's fixed runtime part (a Table's column filter · column and row menus · cell
 * editor · task editor): the origin runs it, so it is no position of the user's code — nor is a
 * slot inside it.
 */
export function codeViewRuntimePart(reader: Reader, id: string): boolean {
  const node = treeNode(reader, id);
  return (
    !!node &&
    ((node as { fixedPart?: boolean }).fixedPart === true ||
      !!(node as { fixedPartOf?: string }).fixedPartOf)
  );
}

/**
 * A collection origin's empty-state position (S2 체크리스트 부록 D.3 2단계 — a Table's IllustratedMessage):
 * no position of the reference's use code — S2 writes it as TableBody's `renderEmptyState`, not an
 * element of the structure.
 */
export function codeViewEmptyStatePosition(
  reader: Reader,
  ownerDefinitionId: string,
  id: string,
): boolean {
  const node = treeNode(reader, id);
  return (
    !!node &&
    catalogIsEmptyState(
      typeOf(reader, node.definitionId),
      typeOf(reader, ownerDefinitionId),
    )
  );
}

/**
 * ADR-301 — the Library template root a Library origin instance is written as (its template tree
 * in the page's code); undefined = written as one element (a field wrapper · an unlocked origin ·
 * the rest).
 */
export function codeViewExpandedRoot(
  reader: Reader,
  definitionId: string,
): string | undefined {
  if (!isLibraryOrigin(definitionId)) return undefined;
  const root = reader.library.definitions.get(definitionId as never)
    ?.templateRootId as string | undefined;
  // (An unlocked origin draws its project copy — it is a Local component's.)
  if (!root || codeViewTemplateRoot(reader, definitionId) !== root)
    return undefined;
  const template = treeNode(reader, root);
  if (!template || template.slot) return undefined;
  if (EXPANDED_TRIGGER_TYPES.has(typeOf(reader, template.definitionId)))
    return root;
  // (An origin rooted in a frame has no component of its own — an App header: its parts are the
  // code, ADR-340.)
  if (typeOf(reader, template.definitionId) === "frame") return root;
  // (A structure: every child of the root is such a slot position — `Tabs > TabList + TabPanels`
  // · `Table > TableHeader + TableBody` · `Card > CardPreview + Content + Footer`. A root with
  // its own inner parts too — TagGroup's Label · ActionBar's clear button — is a field wrapper:
  // the reference's use code is one element, its insides the component file's.)
  // (A Card's own drawn parts — `codeViewOwnerDrawnPosition` — are no positions of its code.)
  const positions = template.children.filter(
    (id) =>
      !(
        typeOf(reader, template.definitionId) === "Card" &&
        codeViewOwnerDrawnPosition(reader, id)
      ) &&
      !codeViewEmptyStatePosition(reader, template.definitionId, id) &&
      !codeViewRuntimePart(reader, id),
  );
  return positions.length > 0 &&
    positions.every((id) => {
      const child = treeNode(reader, id);
      return (
        !!child?.slot &&
        !isLibraryOrigin(child.definitionId) &&
        !NOT_AN_ELEMENT_POSITION.has(typeOf(reader, child.definitionId))
      );
    })
    ? root
    : undefined;
}

/**
 * ADR-301 Decision 3 — a position of an expanded instance as an anchor's unit id (the `nodeId` of
 * its attribute · text anchors): the owner and the position's key — no node has it.
 */
const CODE_VIEW_POSITION_PREFIX = "position\u0000";
export const codeViewPositionUnit = (ownerId: string, key: string) =>
  `${CODE_VIEW_POSITION_PREFIX}${ownerId}\u0000${key}`;
export function codeViewPositionOf(
  unit: string,
): { readonly ownerId: string; readonly key: string } | undefined {
  if (!unit.startsWith(CODE_VIEW_POSITION_PREFIX)) return undefined;
  const [ownerId, key] = unit
    .slice(CODE_VIEW_POSITION_PREFIX.length)
    .split("\u0000");
  return ownerId && key !== undefined ? { ownerId, key } : undefined;
}

/**
 * ADR-301 Decision 1 · 사용자 결정 5 — the props of a template position that read the instance's
 * own props (`size: "{size}"`): prop → the instance prop key.
 */
export function codeViewPositionBindings(template: {
  readonly props?: Readonly<Record<string, unknown>>;
}): Map<string, string> {
  const out = new Map<string, string>();
  for (const [prop, value] of Object.entries(template.props ?? {})) {
    const m =
      typeof value === "string" ? WHOLE_TEMPLATE_BINDING.exec(value) : null;
    if (m) out.set(prop, m[1]!);
  }
  return out;
}

/** Each `(position prop, instance prop key)` the expanded template's positions bind (nested insides aside). */
function expandedBindings(reader: Reader, root: string): [string, string][] {
  const out: [string, string][] = [];
  const templateOf = (id: string) =>
    reader.library.templates.get(id as never) as
      (TreeNode & { props?: Record<string, unknown> }) | undefined;
  const walk = (id: string) => {
    const node = templateOf(id);
    if (!node) return;
    out.push(...codeViewPositionBindings(node));
    if (isLibraryOrigin(node.definitionId)) return;
    for (const child of node.children) walk(child);
  };
  for (const child of templateOf(root)?.children ?? []) walk(child);
  return out;
}

/**
 * ADR-301 (판독 round 3 m1) — each instance prop key the expanded template's positions read, with
 * the position props that read it (`size` → `{size}` on the overlay): where the generator writes a
 * new instance's own value.
 */
export function codeViewExpandedBindingProps(
  reader: Reader,
  root: string,
): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const [prop, key] of expandedBindings(reader, root))
    out.set(key, (out.get(key) ?? new Set<string>()).add(prop));
  return out;
}

/** ADR-301 — every instance prop key the expanded template's positions read (nested insides aside). */
export function codeViewExpandedBoundKeys(
  reader: Reader,
  root: string,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const [, key] of expandedBindings(reader, root))
    counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}
