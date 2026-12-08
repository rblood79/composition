import { projectInstancesOf } from "../../../../../packages/shared/src/catalog/document/componentPages";
import {
  catalogNewSlotRole,
  createComponent,
  insertNodes,
  removeTargets,
  setFields,
  setSlotDeclaration,
  setWholeField,
} from "../../../../../packages/shared/src/catalog/commands";
import { frameClipInputToOperation } from "../../../../../packages/shared/src/catalog/transactions/frameClip";
import {
  composeCommands,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import { normalizeColorControlPatch } from "../../../../../packages/shared/src/catalog/document/colorValue";
import type {
  DefinitionId,
  EditTarget,
  NodeEntry,
  NodeId,
  NodeParent,
  Scalar,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { InteractionAction } from "@composition/shared";
import type { CatalogPosition } from "../../../../../packages/shared/src/catalog/resolution/positions";
import type { AiElementRow, AiReadHost } from "../../services/ai/aiReadHost";
import { catalogPageContentTarget } from "./pageSettings";
import type {
  AiElementWrite,
  AiWriteHost,
} from "../../services/ai/aiWriteHost";
import { FILL_DERIVED_STYLE_PROPS } from "../panels/styles/utils/fillDerivedStyleProps";
import { panelFillItems, panelFillLayers } from "./panelTokens";
import {
  catalogDefinitionPropKeys,
  catalogEditContract,
  catalogColorControlPatchCommand,
  catalogSemanticPatchCommand,
} from "./editContract";
import {
  catalogCreationProps,
  catalogPaletteDefinitionId,
  catalogInsertPlacement,
  type CatalogInsertCandidate,
  type CatalogPaletteHost,
} from "./paletteInsert";
import { catalogFieldsAt } from "./responsiveFields";
import type { CatalogSelectionItem } from "./session";
import {
  catalogInteractionOwner,
  catalogInteractionsCommand,
  catalogInteractionsOf,
  catalogNewInteraction,
  type CatalogInteractionAction,
  type CatalogInteractionOwner,
} from "./interactions";
import { catalogTargetRefOf } from "./targetRef";
import {
  catalogVariableIndex,
  catalogVariableUsageCounter,
} from "./dataVariables";
import { catalogSlotDeclaration, type CatalogSlotReader } from "./slots";
import { catalogStyleView, catalogStyleWritesOf } from "./styleFields";
import type { CatalogWorkspace } from "./workspace";

const typeOf = (workspace: CatalogWorkspace, position: CatalogPosition) => {
  try {
    return definitionTypeName(workspace.runtime.graph, position.definitionId);
  } catch {
    return "";
  }
};

const typeOfDefinition = (
  workspace: CatalogWorkspace,
  definitionId: string,
) => {
  try {
    return definitionTypeName(
      workspace.runtime.graph,
      definitionId as Parameters<typeof definitionTypeName>[1],
    );
  } catch {
    return definitionId;
  }
};

/** The drawn font size of a record (a px line height is a ratio to it). */
function fontSizeOf(workspace: CatalogWorkspace, identity: string) {
  const size = workspace.root.domInputs.get(identity)?.visual.fontSize;
  return typeof size === "number" ? size : undefined;
}

/** The project's element rows for the AI (ids = record identities). */
function projectElements(workspace: CatalogWorkspace): AiElementRow[] {
  const graph = workspace.runtime.graph;
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") return [];
  // ADR-307: the AI reads every page's records — the pages still to fill are filled first.
  workspace.ensureAllPages();
  const records = workspace.root.domInputs;
  const { breakpoint } = workspace.session.getSnapshot();
  const out: AiElementRow[] = [];
  const visit = (
    position: CatalogPosition,
    parentId: string | null,
    pageId: string,
  ) => {
    const node =
      position.target.kind === "node"
        ? graph.getEntry(position.target.id)
        : undefined;
    const own = workspace.readModel.ownFields(position.target);
    const style = catalogStyleView(catalogFieldsAt(own, breakpoint), {
      fontSize: fontSizeOf(workspace, position.identity),
    });
    const fills = panelFillItems(own.fills);
    const props: Record<string, unknown> = {
      ...(records.get(position.identity)?.props ?? {}),
    };
    // 원본의 label/icon 같은 저작 필드는 렌더된 Button props에서 소비·변환된다.
    // AI 반영 검증은 이 필드를 잃지 않도록 Properties와 같은 읽기 계약으로 보완한다.
    for (const field of catalogEditContract(
      graph,
      workspace.readModel,
      position.target,
    ).fields) {
      if (field.origin === "semantic" && !(field.key in props)) {
        props[field.key] = field.currentValue;
      }
    }
    out.push({
      id: position.identity,
      type: typeOf(workspace, position),
      props: {
        ...props,
        ...(Object.keys(style).length ? { style } : {}),
      },
      ...(fills ? { fills: fills as AiElementRow["fills"] } : {}),
      parent_id: parentId,
      page_id: pageId,
      ...(node?.kind === "node" && node.name ? { customId: node.name } : {}),
    });
    for (const child of workspace.readModel.childRows(position))
      visit(child, position.identity, pageId);
  };
  for (const pageId of project.pageIds)
    for (const row of workspace.readModel.pageRows(pageId))
      visit(row, null, pageId);
  return out;
}

const PROBE: NodeEntry = {
  kind: "node",
  id: "project:node:__ai_parent_probe__" as NodeId,
  definitionId: "lib:definition:type-frame",
  children: [],
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
};

const parentOf = (target: EditTarget): NodeParent =>
  target.kind === "node"
    ? { kind: "node", id: target.id }
    : { kind: "descendant", ownerId: target.ownerId, address: target.address };

/** The palette's insert host over the workspace — the AI's create goes where a palette click goes. */
function paletteHostOf(workspace: CatalogWorkspace): CatalogPaletteHost {
  return {
    graph: workspace.runtime.graph,
    get records() {
      return workspace.root.domInputs;
    },
    selection: () => workspace.session.getSnapshot().selection,
    itemOfRecord: (identity) => workspace.itemOfRecord(identity),
    pageContent: () => {
      const { pageId } = workspace.session.getSnapshot();
      const page = pageId && workspace.runtime.graph.getEntry(pageId);
      const body = page && page.kind === "page" ? page.children[0] : undefined;
      return body
        ? catalogPageContentTarget(workspace.runtime.graph, body as NodeId)
        : undefined;
    },
    newId: workspace.newId,
  };
}

/** The drawn record a candidate stands for (the page content has none of its own). */
function candidateIdentity(
  workspace: CatalogWorkspace,
  candidate: CatalogInsertCandidate,
): string | undefined {
  if (candidate.identity) return candidate.identity;
  const id =
    candidate.target.kind === "node"
      ? candidate.target.id
      : candidate.target.kind === "descendant"
        ? candidate.target.ownerId
        : undefined;
  return id ? workspace.recordsOfNode(id)[0] : undefined;
}

/**
 * Where a new element goes: the selection, the nearest ancestor that takes the new element's
 * definition (after the child the selection sits in), the body — the palette's placement
 * (`catalogInsertPlacement`). The probe carries the real definition (2026-11-09): a field takes a
 * frame (a parts wrapper) but not a second field, so a frame probe would pick a place the insert
 * refuses.
 */
function creationParent(
  workspace: CatalogWorkspace,
  definitionId: DefinitionId = PROBE.definitionId,
): CatalogSelectionItem | undefined {
  const placed = catalogInsertPlacement(paletteHostOf(workspace), (candidate) =>
    insertNodes({
      parent: parentOf(candidate.target),
      index: candidate.index,
      entries: [{ ...PROBE, definitionId }],
      rootIds: [PROBE.id],
      newId: workspace.newId,
    }),
  );
  if (!placed.command) return undefined;
  const identity = candidateIdentity(workspace, placed.candidate);
  return identity ? { target: placed.candidate.target, identity } : undefined;
}

/**
 * ADR-248 Phase 4e-5: the AI's read host over the open catalog workspace — the element rows of
 * every page (Layers rows; props = the resolved record props), the session page and selection,
 * the Properties edit contract per element, and the creation parent (the selection, or the
 * nearest ancestor that takes a Frame, else the page body — the palette's rule).
 */
export function createCatalogAiReadHost(
  workspace: CatalogWorkspace,
): AiReadHost {
  // One projection per document revision and composition root (a breakpoint switch makes a new
  // root).
  let cache:
    { revision: number; root: object; elements: AiElementRow[] } | undefined;
  const documentKey = () =>
    `${workspace.runtime.graph.revision}:${workspace.session.getSnapshot().breakpoint}`;
  const selection = () => workspace.session.getSnapshot().selection;
  return {
    version: () =>
      `${documentKey()}|${workspace.session.getSnapshot().pageId ?? ""}|${selection()
        .map((item) => item.identity)
        .join(",")}`,
    subscribe(listener) {
      const offs = [
        workspace.runtime.subscribeSteps(() => listener()),
        workspace.session.subscribe(listener),
        workspace.subscribeRows(listener),
        workspace.subscribeRoot(listener),
      ];
      return () => offs.forEach((off) => off());
    },
    elements() {
      const revision = workspace.runtime.graph.revision;
      const root = workspace.root;
      if (cache?.revision !== revision || cache.root !== root)
        cache = { revision, root, elements: projectElements(workspace) };
      return cache.elements;
    },
    currentPageId: () => workspace.session.getSnapshot().pageId ?? null,
    selectedIds: () => selection().map((item) => item.identity),
    fields(id) {
      const position = workspace.positionOfRecord(id);
      if (!position) return [];
      try {
        return catalogEditContract(
          workspace.runtime.graph,
          workspace.readModel,
          position.target,
        ).fields;
      } catch {
        return [];
      }
    },
    creationParentId: () => creationParent(workspace)?.identity ?? null,
    pages() {
      const graph = workspace.runtime.graph;
      const project = graph.getEntry(graph.projectId);
      if (project?.kind !== "project") return [];
      return project.pageIds.flatMap((id) => {
        const page = graph.getEntry(id);
        return page?.kind === "page" ? [{ id, title: page.name }] : [];
      });
    },
    interactionRules() {
      const graph = workspace.runtime.graph;
      const project = graph.getEntry(graph.projectId);
      if (project?.kind !== "project") return [];
      return project.interactionIds.flatMap((id) => {
        const rule = graph.getEntry(id);
        if (rule?.kind !== "interaction") return [];
        return [
          {
            id,
            elementId: workspace.recordsOfNode(rule.ownerId)[0] ?? rule.ownerId,
            trigger: rule.trigger,
            actionKind: rule.actions.map((action) => action.opcode).join(","),
          },
        ];
      });
    },
    variables(projectDefs) {
      const graph = workspace.runtime.graph;
      const usedBy = catalogVariableUsageCounter(graph, projectDefs);
      const pageTitle = (pageId: string) => {
        const page = graph.getEntry(pageId);
        return page?.kind === "page" ? page.name : pageId;
      };
      return [
        ...projectDefs.map((def) => ({
          id: def.id,
          name: def.name,
          type: def.type,
          owner: { kind: "project" as const },
          usedBy: usedBy(def.id),
          ...(def.defaultValue !== undefined
            ? { defaultValue: def.defaultValue }
            : {}),
        })),
        ...catalogVariableIndex(graph).map(
          ({ variable, pageId, ownerLabel }) => {
            const owner = graph.getEntry(variable.ownerId);
            return {
              id: variable.id,
              name: variable.name,
              type: variable.valueType,
              owner:
                ownerLabel === null
                  ? {
                      kind: "page" as const,
                      pageId,
                      pageTitle: pageTitle(pageId),
                    }
                  : {
                      kind: "element" as const,
                      elementId:
                        workspace.recordsOfNode(variable.ownerId)[0] ??
                        variable.ownerId,
                      elementType:
                        owner?.kind === "node"
                          ? typeOfDefinition(workspace, owner.definitionId)
                          : variable.ownerId,
                      pageId,
                    },
              usedBy: usedBy(variable.id),
              ...(variable.defaultValue !== undefined
                ? { defaultValue: variable.defaultValue }
                : {}),
            };
          },
        ),
      ];
    },
    projectId: () => workspace.projectId,
  };
}

/** A new node's own props before the AI's: the definition's defaults and its creation defaults. */
function catalogStartingProps(
  graph: CatalogWorkspace["runtime"]["graph"],
  definitionId: Parameters<typeof catalogCreationProps>[1],
  type: string,
): Record<string, unknown> {
  const definition = graph.library.definitions.get(definitionId) as
    { defaults?: Readonly<Record<string, unknown>> } | undefined;
  const creation = Object.fromEntries(
    Object.entries(catalogCreationProps(graph, definitionId, type)).flatMap(
      ([key, write]) =>
        write.kind === "set"
          ? [[key, (write as { value: unknown }).value]]
          : [],
    ),
  );
  return { ...(definition?.defaults ?? {}), ...creation };
}

/** A write's commands on existing (or staged) targets: semantic props, CSS, fills. */
function writeCommands(
  workspace: CatalogWorkspace,
  targets: readonly EditTarget[],
  input: AiElementWrite,
  accepted: ReadonlySet<string>,
  fontSize: number | undefined,
  visual?: Readonly<Record<string, unknown>>,
): CatalogCommand[] {
  const commands: CatalogCommand[] = [];
  const props = input.props ?? {};
  const refused = Object.keys(props).filter((key) => !accepted.has(key));
  if (refused.length)
    throw new Error(`PROP_NOT_ACCEPTED: ${refused.join(", ")}`);
  const first = targets[0];
  // ADR-258 Decision 8 — the AI's write does not pass the panel's wrapper: a Color control's color
  //   space · channels are widened here, per target, before the semantic command.
  const propCommand =
    first &&
    (catalogColorControlPatchCommand(
      workspace.runtime.graph,
      targets,
      props,
      (target, key) => workspace.readModel.propSource(target, key).value,
    ) ??
      catalogSemanticPatchCommand(
        targets,
        props,
        (key) => workspace.readModel.propSource(first, key).value,
      ));
  if (propCommand) commands.push(propCommand);
  const styles = Object.fromEntries(
    Object.entries(input.styles ?? {}).filter(
      ([, value]) => typeof value === "string" || typeof value === "number",
    ),
  ) as Record<string, string | number>;
  if (Object.keys(styles).length) {
    const { breakpoint } = workspace.session.getSnapshot();
    commands.push(
      setFields({
        targets,
        ...(breakpoint === "desktop" ? {} : { breakpoint }),
        ...catalogStyleWritesOf(styles, { fontSize, visual }),
        label: "AI: style",
      } as Parameters<typeof setFields>[0]),
    );
  }
  if (input.fills) {
    commands.push(
      setWholeField({
        targets,
        field: "fills",
        value: input.fills.length ? panelFillLayers(input.fills) : [],
        label: "AI: fill",
      }),
      setFields({
        targets,
        visual: Object.fromEntries(
          FILL_DERIVED_STYLE_PROPS.map((key) => [key, { kind: "remove" }]),
        ),
      }),
    );
  }
  return commands;
}

const acceptedKeys = (workspace: CatalogWorkspace, target: EditTarget) =>
  new Set(
    catalogEditContract(workspace.runtime.graph, workspace.readModel, target)
      .fields.filter((field) => field.kind !== "binding")
      .map((field) => field.key),
  );

/**
 * The canonical first-class fields as commands on an owned node (after its other writes): clip =
 * the Frame's overflow (`frameClipInputToOperation`), slot / placeholder = its slot declaration
 * (a slot only inside a component template — the old recommended component ids have no place in
 * the declaration), reusable = make a component of it (last — the definition owns the node and an
 * instance takes its place, ADR-279: the element is that instance from then on). `reusable: false`
 * is refused (deleting a component is the Component section's, it detaches every instance).
 */
export function catalogCanonicalCommands(
  workspace: CatalogWorkspace,
  target: EditTarget,
  canonical: AiElementWrite["canonical"],
  name: () => string,
): { commands: CatalogCommand[] } {
  const commands: CatalogCommand[] = [];
  const fields = canonical ?? {};
  if (!Object.keys(fields).length) return { commands };
  if (target.kind !== "node") throw new Error("CANONICAL_NODE_REQUIRED");
  const id = target.id;
  if (fields.reusable === false)
    throw new Error("REUSABLE_FALSE_NOT_SUPPORTED");
  if (fields.clip !== undefined)
    commands.push(() => ({
      label: "AI: clip",
      ops: [frameClipInputToOperation(id, { clip: fields.clip })],
    }));
  if (fields.slot !== undefined || fields.placeholder !== undefined)
    commands.push((reader) => {
      const node = reader.getEntry(id);
      if (node?.kind !== "node") throw new Error(`NODE_REQUIRED: ${id}`);
      let slot = node.slot;
      let elementType: string | undefined;
      if (fields.slot === false) slot = undefined;
      else if (fields.slot) {
        if (!catalogSlotDeclaration(reader as CatalogSlotReader, id))
          throw new Error(`SLOT_NOT_DECLARABLE: ${id}`);
        if (!slot) {
          const role = catalogNewSlotRole(reader, id);
          elementType = role.elementType;
          slot = { name: role.name, required: false };
        }
      }
      return setSlotDeclaration({
        id,
        slot,
        elementType,
        regions: node.regions,
        placeholder: fields.placeholder ?? node.placeholder,
        label: "AI: slot",
      })(reader);
    });
  if (fields.reusable)
    commands.push(
      createComponent({
        id,
        name: name(),
        newId: workspace.newId,
        label: "AI: component",
      }),
    );
  return { commands };
}

/** One step of several commands, without moving the user's selection. */
function runSteps(
  workspace: CatalogWorkspace,
  label: string,
  commands: readonly CatalogCommand[],
): void {
  if (!commands.length) return;
  workspace.execute(() => {
    const plan = composeCommands(workspace.runtime.graph, label, commands);
    return { label: plan.label, ops: plan.ops };
  });
}

const failure = (error: unknown) => ({
  ok: false as const,
  error: error instanceof Error ? error.message : String(error),
});

/**
 * ADR-248 Phase 4e-5: the AI's write host over the open catalog workspace — create = the palette
 * definition of the type with its initial props, CSS and fills in one step (under the given
 * element, else where a new element goes); update = the element's props (only the keys its
 * contract offers), CSS at the open breakpoint and fills in one step; remove = one step; a batch
 * joins its steps into one history entry. The user's selection does not move.
 */
export function createCatalogAiWriteHost(
  workspace: CatalogWorkspace,
): AiWriteHost {
  const graph = workspace.runtime.graph;
  const targetOf = (id: string) => workspace.positionOfRecord(id)?.target;
  /**
   * ADR-279: a node made a component (`canonical.reusable`) is the definition's template now —
   * the element the AI goes on with is the instance that took its place (its one instance).
   */
  const elementNodeAfter = (nodeId: NodeId): NodeId => {
    const definitionId = graph.definitionOfTemplateRoot(nodeId);
    const instance = definitionId
      ? projectInstancesOf(graph, definitionId)[0]
      : undefined;
    return (instance as NodeId | undefined) ?? nodeId;
  };
  return {
    create(input) {
      try {
        const definitionId = catalogPaletteDefinitionId(
          graph.library,
          input.type,
        );
        const nodeId = workspace.newId("node") as NodeId;
        const entry: NodeEntry = {
          kind: "node",
          id: nodeId,
          definitionId,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        };
        const target: EditTarget = { kind: "node", id: nodeId };
        const accepted = catalogDefinitionPropKeys(graph, definitionId);
        const given = input.props ?? {};
        const refused = Object.keys(given).filter((key) => !accepted.has(key));
        if (refused.length)
          return {
            ok: false,
            error: `PROP_NOT_ACCEPTED: ${refused.join(", ")}`,
          };
        // ADR-258 Decision 8 — a new Color control's initial props are widened against the
        //   definition's own starting props (its defaults · creation defaults), in the same insert.
        const props = normalizeColorControlPatch(
          input.type,
          catalogStartingProps(graph, definitionId, input.type),
          given,
        );
        const build = (parent: NodeParent, index?: number) =>
          insertNodes({
            parent,
            index,
            entries: [
              {
                ...entry,
                props: catalogCreationProps(
                  graph,
                  definitionId,
                  input.type,
                  props,
                ),
              },
            ],
            rootIds: [nodeId],
            newId: workspace.newId,
            label: `AI: add ${input.type}`,
          });
        // An aimed parent is used as given; otherwise the palette's placement (the selection, the
        // nearest accepting ancestor after the selection, the body) — one dry run, same command.
        let insert: CatalogCommand;
        let parentIdentity: string | undefined;
        if (input.parentId) {
          const parent = workspace.itemOfRecord(input.parentId);
          if (!parent)
            return { ok: false, error: `PARENT_NOT_FOUND: ${input.parentId}` };
          insert = build(parentOf(parent.target));
          parentIdentity = parent.identity;
        } else {
          const placed = catalogInsertPlacement(
            paletteHostOf(workspace),
            (candidate) => build(parentOf(candidate.target), candidate.index),
          );
          if (!placed.command) return { ok: false, error: "NO_PARENT" };
          insert = placed.command;
          parentIdentity = candidateIdentity(workspace, placed.candidate);
        }
        const commands: CatalogCommand[] = [
          insert,
          ...writeCommands(
            workspace,
            [target],
            { styles: input.styles, fills: input.fills },
            accepted,
            undefined,
          ),
        ];
        const canonical = catalogCanonicalCommands(
          workspace,
          target,
          input.canonical,
          () => input.type,
        );
        commands.push(...canonical.commands);
        runSteps(workspace, `AI: add ${input.type}`, commands);
        const elementId = workspace.recordsOfNode(elementNodeAfter(nodeId))[0];
        if (!elementId) return { ok: false, error: `NOT_DRAWN: ${nodeId}` };
        return { ok: true, elementId, parentId: parentIdentity ?? "" };
      } catch (error) {
        return failure(error);
      }
    },
    update(id, input) {
      try {
        const target = targetOf(id);
        if (!target) return { ok: false, error: `ELEMENT_NOT_FOUND: ${id}` };
        const fontSize = workspace.root.domInputs.get(id)?.visual.fontSize;
        const canonical = catalogCanonicalCommands(
          workspace,
          target,
          input.canonical,
          () => {
            const node =
              target.kind === "node" ? graph.getEntry(target.id) : undefined;
            return (
              (node?.kind === "node" && node.name) ||
              typeOf(workspace, workspace.positionOfRecord(id)!) ||
              "Component"
            );
          },
        );
        runSteps(workspace, "AI: edit", [
          ...writeCommands(
            workspace,
            [target],
            input,
            acceptedKeys(workspace, target),
            typeof fontSize === "number" ? fontSize : undefined,
            workspace.root.domInputs.get(id)?.visual,
          ),
          ...canonical.commands,
        ]);
        const nodeId = target.kind === "node" ? target.id : undefined;
        const after = nodeId ? elementNodeAfter(nodeId) : undefined;
        return {
          ok: true,
          elementId:
            after && after !== nodeId
              ? (workspace.recordsOfNode(after)[0] ?? id)
              : id,
        };
      } catch (error) {
        return failure(error);
      }
    },
    remove(id) {
      try {
        const target = targetOf(id);
        if (!target) return { ok: false, error: `ELEMENT_NOT_FOUND: ${id}` };
        runSteps(workspace, "AI: delete", [
          removeTargets({ targets: [target], newId: workspace.newId }),
        ]);
        return { ok: true };
      } catch (error) {
        return failure(error);
      }
    },
    addInteraction(elementId, trigger, action) {
      try {
        const target = targetOf(elementId);
        if (!target)
          return { ok: false, error: `ELEMENT_NOT_FOUND: ${elementId}` };
        const owner = catalogInteractionOwner(target);
        const list: readonly InteractionAction[] = Array.isArray(action)
          ? action
          : [action as InteractionAction];
        const actions: CatalogInteractionAction[] = [];
        for (const [index, item] of list.entries()) {
          const catalogAction = catalogRuleAction(workspace, item, owner);
          if ("error" in catalogAction)
            return {
              ok: false,
              error:
                list.length > 1
                  ? `Do ${index + 1}: ${catalogAction.error}`
                  : catalogAction.error,
            };
          actions.push(catalogAction.action);
        }
        const entry = catalogNewInteraction(
          owner,
          trigger,
          actions,
          workspace.newId,
        );
        runSteps(workspace, "AI: interaction", [
          catalogInteractionsCommand(
            owner,
            [...catalogInteractionsOf(graph, owner), entry],
            "AI: interaction",
          ),
        ]);
        return { ok: true, ruleId: entry.id };
      } catch (error) {
        return failure(error);
      }
    },
    async batch(label, run) {
      const before = workspace.runtime.historyDepth.undo;
      try {
        return await run();
      } finally {
        const added = workspace.runtime.historyDepth.undo - before;
        if (added > 1) workspace.mergeHistory(added, label);
      }
    },
  };
}

/** An old rule action (the AI tool's shape) as the catalog interaction action. */
function catalogRuleAction(
  workspace: CatalogWorkspace,
  action: InteractionAction,
  owner?: CatalogInteractionOwner,
): { action: CatalogInteractionAction } | { error: string } {
  const graph = workspace.runtime.graph;
  if (action.kind === "toast")
    return {
      action: {
        opcode: "toast",
        message: String(
          (action.params as { message?: unknown })?.message ?? "",
        ),
      },
    };
  if (action.kind === "navigate") {
    const path = String((action.params as { path?: unknown })?.path ?? "");
    const project = graph.getEntry(graph.projectId);
    const pageId =
      project?.kind === "project"
        ? project.pageIds.find((id) => {
            const page = graph.getEntry(id);
            return page?.kind === "page" && page.route === path;
          })
        : undefined;
    return pageId
      ? { action: { opcode: "navigate", pageId } }
      : { error: `PAGE_NOT_FOUND: ${path}` };
  }
  if (action.kind === "capability") {
    // ADR-283: the element (a page node or a place inside an instance) as the stored reference.
    const position = workspace.positionOfRecord(action.targetId)?.target;
    const target =
      position && owner
        ? catalogTargetRefOf(graph, owner, position)
        : undefined;
    if (!target)
      return { error: `CAPABILITY_TARGET_OUT_OF_REACH: ${action.targetId}` };
    const value = (action.params as { value?: unknown } | undefined)?.value;
    return {
      action: {
        opcode: "capability",
        target,
        capabilityId: action.capability,
        ...(value !== undefined ? { value: value as Scalar } : {}),
      },
    };
  }
  return { error: `UNSUPPORTED_ACTION: ${(action as { kind: string }).kind}` };
}
