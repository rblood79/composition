/**
 * ADR-320 Phase 4 — the condition builder (breakdown §5.6 · Decision 3): the scope's tree as a RAC
 * `Tree` — a row a condition (its drag button, field · comparison · value buttons and row menu), a
 * row with children a group (its 「and · or」 switch and group menu). Order and membership change by
 * the Tree's drag and drop (pointer and keyboard — `useDragAndDrop`) and by the menus' 「Move up」 ·
 * 「Move down」. Groups nest three levels at most: a deeper drop is cancelled, 「Add group」 ·
 * 「Group」 are not offered where they would nest deeper. A scope that takes no group (§5.3 — a paged
 * `suffix` scope) offers no group feature (G4). Every edit is the scope's one write.
 *
 * Loads when the builder first opens (its own chunk — the Tree and drag and drop with it). D1: RAC
 * parts only — no role · aria literal (the names are RAC props: the Tree's · the Menus' `aria-label`).
 */
import {
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import type { Key } from "react-aria-components";
import { FilterBuilderPart } from "./filterBuilderPart";
import { FilterMenuOrigin } from "./filterMenuOrigin.components";
import { Collection } from "react-aria-components/Collection";
import {
  Menu,
  MenuItem,
  MenuTrigger,
  SubmenuTrigger,
} from "react-aria-components/Menu";
import { Popover } from "react-aria-components/Popover";
import { useDragAndDrop } from "react-aria-components/useDragAndDrop";
import type { ViewCondition, ViewConditionGroup } from "../document/types";
import {
  ComparisonMenu,
  FieldMenu,
  FieldSearch,
  ValueEditor,
} from "./filterBar.components";
import {
  afterKeyRelease,
  BarRunContext,
  fieldAt,
  FilterPlaceContext,
  newCondition,
  newId,
  renewed,
  useScopeTree,
  valueFor,
  type BarRun,
  type Item,
} from "./filterBarRun";
import type { CatalogFilterBarField } from "./filterBarAccess";
import {
  CATALOG_FILTER_GROUP_DEPTH,
  catalogFilterAdded,
  catalogFilterGroupsTaken,
  catalogFilterLevelOf,
  catalogFilterMoved,
  catalogFilterShifted,
  catalogFilterSwitched,
  catalogFilterTreeWith,
  catalogFilterUngrouped,
  catalogFilterWrapped,
  type CatalogFilterDropPosition,
} from "./filterTreeEdit";
import { catalogFilterValueText, catalogFilterWords } from "./filterWording";

const isGroup = (item: Item): item is ViewConditionGroup => "items" in item;
const groupIds = (items: readonly Item[]): string[] =>
  items.flatMap((item) =>
    isGroup(item) ? [item.id, ...groupIds(item.items)] : [],
  );

export default function CatalogFilterBuilder({
  overlay,
}: {
  overlay: boolean;
}): ReactNode {
  const run = useContext(BarRunContext)!;
  const tree = useScopeTree(run.access);
  const items = useMemo(() => tree?.items ?? [], [tree]);
  // (The scope's judgment of groups is the tree's — §5.3.)
  const groups = useMemo(
    () => catalogFilterGroupsTaken(run.access.fields(), tree, run.access.takes),
    [run.access, tree],
  );
  const fields = useMemo(() => run.access.fields(), [run.access, tree]); // eslint-disable-line react-hooks/exhaustive-deps
  const [collapsed, setCollapsed] = useState<ReadonlySet<Key>>(new Set());
  const expanded = useMemo(
    () => groupIds(items).filter((id) => !collapsed.has(id)),
    [items, collapsed],
  );
  const [dragged, setDragged] = useState<readonly string[]>([]);
  const write = (next: ViewConditionGroup | null | undefined) => {
    if (next !== undefined) run.access.write(next);
  };
  const moved = (target: Key, position: CatalogFilterDropPosition) =>
    catalogFilterMoved(run.access.tree(), dragged, String(target), position);
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ "text/plain": String(key) })),
    onDragStart: (event) => setDragged([...event.keys].map(String)),
    onDragEnd: () => setDragged([]),
    // (「Into」 a group only — a condition row takes no drop on it.)
    shouldAcceptItemDrop: (target) =>
      groups &&
      groupIds(run.access.tree()?.items ?? []).includes(String(target.key)),
    // (A drop that would nest deeper than three levels — or into a moved group — is cancelled.)
    getDropOperation: (target) =>
      target.type === "item" &&
      moved(target.key, target.dropPosition) !== undefined
        ? "move"
        : "cancel",
    onMove: (event) =>
      write(
        catalogFilterMoved(
          run.access.tree(),
          [...event.keys].map(String),
          String(event.target.key),
          event.target.dropPosition,
        ),
      ),
  });
  const added =
    (into: string | undefined, group: boolean) =>
    (condition: ViewCondition) => {
      const next = catalogFilterAdded(
        run.access.tree(),
        into,
        condition,
        group ? newId() : undefined,
      );
      write(next);
      return next !== undefined;
    };
  const context = { run, fields, groups, tree, write };
  const body = (
    <FilterBuilderPart name="body">
      {items.length ? (
        <FilterBuilderPart
          name="tree"
          props={{
            "aria-label": run.strings.conditions,
            items,
            expandedKeys: expanded,
            onExpandedChange: (keys: Set<Key>) =>
              setCollapsed(
                new Set(groupIds(items).filter((id) => !keys.has(id))),
              ),
            dragAndDropHooks,
            // (A row's menus read the tree · the group judgment · the fields: rows whose item did
            //  not change draw again when these do.)
            dependencies: [tree, groups, fields],
          }}
        >
          {function row(item: Item): ReactElement {
            return (
              <BuilderRow key={item.id} item={item} {...context}>
                {isGroup(item) ? (
                  <Collection items={item.items}>{row}</Collection>
                ) : null}
              </BuilderRow>
            );
          }}
        </FilterBuilderPart>
      ) : null}
      <FilterBuilderPart name="actions">
        <FieldMenu
          trigger={<FilterBuilderPart name="add" />}
          add={added(undefined, false)}
        />
        {groups ? (
          <FieldMenu
            trigger={<FilterBuilderPart name="addgroup" />}
            add={added(undefined, true)}
          />
        ) : null}
      </FilterBuilderPart>
    </FilterBuilderPart>
  );
  return (
    <FilterPlaceContext.Provider value="builder">
      {overlay ? (
        <FilterBuilderPart name="">
          <FilterBuilderPart name="dialog">
            <FilterBuilderPart name="title" />
            {body}
          </FilterBuilderPart>
        </FilterBuilderPart>
      ) : (
        body
      )}
    </FilterPlaceContext.Provider>
  );
}

interface RowContext {
  readonly run: BarRun;
  readonly fields: readonly CatalogFilterBarField[];
  readonly groups: boolean;
  readonly tree: ViewConditionGroup | undefined;
  readonly write: (next: ViewConditionGroup | null | undefined) => void;
}

/** A row: a condition's buttons and menu, or a group's switch and menu. */
function BuilderRow({
  item,
  children,
  run,
  fields,
  groups,
  tree,
  write,
}: RowContext & { item: Item; children: ReactNode }): ReactNode {
  const words = catalogFilterWords(run.locale);
  const at = (next: (item: Item) => readonly Item[]) =>
    write(catalogFilterTreeWith(run.access.tree(), item.id, next));
  const condition = isGroup(item) ? undefined : item;
  const field = condition && fieldAt(fields, condition.fields[0] ?? []);
  const off = condition?.enabled === false;
  const label = condition
    ? [
        field?.label ?? "",
        words.ops[condition.op],
        catalogFilterValueText(condition, words, field?.kind),
        off ? words.off : "",
      ]
        .filter(Boolean)
        .join(" ")
    : `${run.strings.conditions} ${item.op === "and" ? run.strings.and : run.strings.or}`;
  return (
    <FilterBuilderPart name="row" props={{ id: item.id, textValue: label }}>
      <FilterBuilderPart name="content">
        <FilterBuilderPart name="rowline">
          <FilterBuilderPart name="drag" />
          {isGroup(item) ? (
            <>
              <FilterBuilderPart name="expand" />
              {groups ? (
                <FilterBuilderPart
                  name="groupop"
                  label={item.op === "and" ? run.strings.and : run.strings.or}
                  onPress={() =>
                    write(catalogFilterSwitched(run.access.tree(), item.id))
                  }
                />
              ) : null}
              <GroupMenu
                group={item}
                run={run}
                fields={fields}
                groups={groups}
                tree={tree}
                write={write}
                at={at}
              />
            </>
          ) : (
            <>
              <FieldMenu
                trigger={
                  <FilterBuilderPart name="field" label={field?.label ?? ""} />
                }
                add={(next) => {
                  // (Another field: its start comparison, the value kept only while it means
                  //  the same — §5.5.)
                  at(() => [
                    {
                      ...next,
                      id: item.id,
                      ...(off ? { enabled: false } : {}),
                      ...valueFor(condition!, next.op),
                    },
                  ]);
                  return false;
                }}
              />
              <ComparisonMenu
                condition={condition!}
                trigger={
                  <FilterBuilderPart
                    name="comparison"
                    label={words.ops[condition!.op]}
                  />
                }
                write={at}
              />
              {condition!.op === "exists" ||
              condition!.op === "notExists" ? null : (
                <ValueEditor
                  condition={condition!}
                  trigger={
                    <FilterBuilderPart
                      name="value"
                      label={
                        catalogFilterValueText(
                          condition!,
                          words,
                          field?.kind,
                        ) || words.unset
                      }
                    />
                  }
                  write={at}
                />
              )}
              <RowMenu
                item={item}
                run={run}
                groups={groups}
                tree={tree}
                write={write}
                at={at}
              />
            </>
          )}
        </FilterBuilderPart>
      </FilterBuilderPart>
      {children}
    </FilterBuilderPart>
  );
}

function MenuButton({ name }: { name: string }): ReactElement {
  return <FilterBuilderPart name="rowactions" props={{ "aria-label": name }} />;
}

/** The moves of a row's menu (the items its group's order allows). */
function moveItems(
  tree: ViewConditionGroup | undefined,
  id: string,
  run: BarRun,
) {
  return [
    ...(catalogFilterShifted(tree, id, -1) !== undefined
      ? [{ id: "up", label: run.strings.moveUp }]
      : []),
    ...(catalogFilterShifted(tree, id, 1) !== undefined
      ? [{ id: "down", label: run.strings.moveDown }]
      : []),
  ];
}

function RowMenu({
  item,
  run,
  groups,
  tree,
  write,
  at,
}: {
  item: ViewCondition;
  run: BarRun;
  groups: boolean;
  tree: ViewConditionGroup | undefined;
  write: RowContext["write"];
  at: (next: (item: Item) => readonly Item[]) => void;
}): ReactNode {
  const off = item.enabled === false;
  const wrap =
    groups && catalogFilterWrapped(tree, item.id, "probe") !== undefined;
  return (
    <MenuTrigger>
      <MenuButton name={run.strings.actions} />
      <FilterMenuOrigin
        name="rowmenu"
        label={run.strings.actions}
        options={[
          { id: "duplicate", label: run.strings.duplicate },
          {
            id: "toggle",
            label: off ? run.strings.turnOn : run.strings.turnOff,
          },
          ...(wrap ? [{ id: "wrap", label: run.strings.group }] : []),
          ...moveItems(tree, item.id, run),
          { id: "delete", label: run.strings.remove },
        ]}
        onAction={(key) => {
          const now = run.access.tree();
          if (key === "duplicate") at((self) => [self, renewed(self)]);
          else if (key === "toggle")
            at(() => {
              const { enabled: _e, ...rest } = item;
              return [off ? rest : { ...rest, enabled: false }];
            });
          else if (key === "wrap")
            write(catalogFilterWrapped(now, item.id, newId()));
          else if (key === "up") write(catalogFilterShifted(now, item.id, -1));
          else if (key === "down") write(catalogFilterShifted(now, item.id, 1));
          else if (key === "delete") at(() => []);
        }}
      />
    </MenuTrigger>
  );
}

/** A group's menu: add a condition · a group (submenus of the fields), ungroup, move, delete. */
function GroupMenu({
  group,
  run,
  fields,
  groups,
  tree,
  write,
  at,
}: {
  group: ViewConditionGroup;
  run: BarRun;
  fields: readonly CatalogFilterBarField[];
  groups: boolean;
  tree: ViewConditionGroup | undefined;
  write: RowContext["write"];
  at: (next: (item: Item) => readonly Item[]) => void;
}): ReactNode {
  const [open, setOpen] = useState(false);
  const deeper =
    groups && catalogFilterLevelOf(tree, group.id) < CATALOG_FILTER_GROUP_DEPTH;
  const add = (asGroup: boolean) => (field: CatalogFilterBarField) => {
    const condition = newCondition(field);
    setOpen(false);
    if (!condition) return;
    const next = catalogFilterAdded(
      run.access.tree(),
      group.id,
      condition,
      asGroup ? newId() : undefined,
    );
    if (next === undefined) return;
    write(next);
    afterKeyRelease(() =>
      run.setPending({
        id: condition.id,
        step: "comparison",
        place: "builder",
      }),
    );
  };
  return (
    <MenuTrigger isOpen={open} onOpenChange={setOpen}>
      <MenuButton name={run.strings.groupActions} />
      <FilterMenuOrigin
        name="groupmenu"
        label={run.strings.groupActions}
        options={[
          { id: "ungroup", label: run.strings.ungroup },
          { id: "duplicate", label: run.strings.duplicate },
          ...moveItems(tree, group.id, run),
          { id: "delete", label: run.strings.remove },
        ]}
        onAction={(key) => {
          const now = run.access.tree();
          if (key === "ungroup") write(catalogFilterUngrouped(now, group.id));
          else if (key === "duplicate") at((self) => [self, renewed(self)]);
          else if (key === "up") write(catalogFilterShifted(now, group.id, -1));
          else if (key === "down")
            write(catalogFilterShifted(now, group.id, 1));
          else if (key === "delete") at(() => []);
        }}
        before={
          <>
            <SubmenuTrigger>
              <MenuItem id="add">{run.strings.addCondition}</MenuItem>
              <Popover placement="end top">
                <FieldSearch fields={fields} pick={add(false)} />
              </Popover>
            </SubmenuTrigger>
            {deeper ? (
              <SubmenuTrigger>
                <MenuItem id="addGroup">{run.strings.addGroup}</MenuItem>
                <Popover placement="end top">
                  <FieldSearch fields={fields} pick={add(true)} />
                </Popover>
              </SubmenuTrigger>
            ) : null}
          </>
        }
      />
    </MenuTrigger>
  );
}
