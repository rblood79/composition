import type { CatalogRecordLookup } from "../runtime/presence";
import type { CatalogRowSource, ResolvedCatalogNode } from "./resolver";
import type { PropValue } from "../document/types";
import type { DialogInputs, projectDialogSample } from "./dialogSample";
import {
  COLUMN_FILTER_DEFINITION,
  EVENT_EDITOR_DEFINITION,
  GANTT_EDITOR_DEFINITION,
} from "../document/dialogIdentity";
import { catalogPartSource } from "../document/originFork";
import { ganttAddTaskNode } from "./ganttGroup";

export type DialogProjection = (...args: DialogInputs) => ResolvedCatalogNode;

/** composite 대화상자의 실제 Modal이 실행 속성과 Open 상태를 소유한다. */
function dialogSurface(node: ResolvedCatalogNode) {
  return node.definitionId === EVENT_EDITOR_DEFINITION ||
    node.definitionId === COLUMN_FILTER_DEFINITION ||
    node.definitionId === GANTT_EDITOR_DEFINITION
    ? (node.children[0] ?? node)
    : node;
}

function dialogBodyProps(
  node: ResolvedCatalogNode,
  writes: Readonly<Record<string, PropValue>>,
): ResolvedCatalogNode {
  const surface = dialogSurface(node);
  const updated = { ...surface, props: { ...surface.props, ...writes } };
  return surface === node
    ? updated
    : { ...node, children: [updated, ...node.children.slice(1)] };
}

/** `source` is the child's template id — an unlocked origin's copy read back as its original. */
function isOpenDialog(
  child: ResolvedCatalogNode,
  source: string,
  addTask: boolean,
) {
  const surface = dialogSurface(child);
  if (
    surface === child &&
    !source.endsWith("__column-filter") &&
    !addTask &&
    !source.endsWith("__task-editor")
  )
    return false;
  return (
    surface.props.isOpen ??
    child.props.isOpen ??
    surface.props.defaultOpen ??
    child.props.defaultOpen
  );
}

/** 대화상자를 열어 둔 문서만 대상과 draft를 계산하는 코드를 요청한다. */
export function createDialogProjection(
  refresh: (owners: ReadonlySet<string>) => void,
  lookup: CatalogRecordLookup,
  expanded: ReadonlySet<string>,
  rows: CatalogRowSource,
): DialogProjection {
  const owners = new Set<string>();
  let loaded: typeof projectDialogSample | undefined;
  let pending: Promise<void> | undefined;
  return (...args) => {
    const [graph, owner, body, typeOf] = args;
    const type = typeOf(body);
    // (The Gantt's add-task DialogTrigger — its button's `addTask` slot, ADR-334.)
    const isAddTask = (child: ResolvedCatalogNode) =>
      ganttAddTaskNode(graph, child);
    const sourceOf = (node: ResolvedCatalogNode) =>
      catalogPartSource(graph.library, node.sourceId);
    // (ADR-334 — the Gantt owns its task editor; its add-task trigger is found by its `addTask`
    //  slot wherever the Gantt's parts sit.)
    if (
      type !== "Table" &&
      type !== "EventCalendar" &&
      type !== "Gantt" &&
      !body.children.some(isAddTask)
    )
      return body;
    const isOpen = (child: ResolvedCatalogNode) =>
      isOpenDialog(child, sourceOf(child), isAddTask(child));
    // Layers는 문서 위치를 직접 읽는다. 닫힌 열 필터는 두 소비자에 Popover 한 자리만 등록한다.
    const children =
      type === "Table" &&
      body.children.some(
        (child) => child.definitionId === COLUMN_FILTER_DEFINITION,
      )
        ? body.children.map((child) => {
            if (child.definitionId !== COLUMN_FILTER_DEFINITION) return child;
            const surface = dialogSurface(child);
            const recordId =
              child.instancePath.join("/") + "::" + child.sourceId;
            const include = isOpen(child) || expanded.has(recordId);
            return {
              ...child,
              children: [
                {
                  ...surface,
                  props: { ...surface.props, catalogColumnFilter: true },
                  children: include ? surface.children : [],
                },
              ],
            };
          })
        : body.children;
    const projected = children === body.children ? body : { ...body, children };
    const opened = children.filter(isOpen);
    if (!opened.length) return projected;
    if (loaded)
      return loaded(
        opened,
        dialogBodyProps,
        lookup,
        rows,
        graph,
        owner,
        projected,
        typeOf,
        args[4],
        args[5],
        args[6],
        args[7],
      );
    owners.add(owner.id);
    pending ??= import("./dialogSample")
      .then((module) => {
        loaded = module.projectDialogSample;
        const changed = new Set(owners);
        owners.clear();
        refresh(changed);
      })
      .finally(() => {
        pending = undefined;
      });
    return {
      ...projected,
      children: children.map((child) =>
        opened.includes(child) && !isAddTask(child)
          ? dialogBodyProps(child, { catalogDialogUnavailable: true })
          : child,
      ),
    };
  };
}
