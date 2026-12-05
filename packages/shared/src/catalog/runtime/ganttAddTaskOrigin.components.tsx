import { GANTT_CREATE_MODAL_TEMPLATE } from "../document/dialogIdentity";
import { useGanttDialogChoices } from "./ganttDialogChoices";
import {
  catalogDialogActions,
  patchCatalogElement as patch,
} from "./patchCatalogElement";
import {
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import {
  renderCatalogDom,
  withRuntime,
  type CatalogDomContext,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import {
  addGanttTask,
  canAddGanttTask,
  canParentGanttTask,
} from "./ganttTaskCreation";
import { ganttBinding, ganttColorWritable } from "./tableTimelineEditing";
import { useGanttScene } from "./useGanttScene";

/** The authored trigger owns focus and dismissal. A new draft captures the binding at open. */
export function GanttAddTaskOrigin({
  root,
  owner,
  runtime,
  node,
  element,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
  node: CatalogConsumerNode;
  element: ReactElement;
}) {
  const { partName, options, colors, words, ownsPicker, colorLabel } =
    useGanttDialogChoices(root, `${GANTT_CREATE_MODAL_TEMPLATE}__`);
  const binding = ganttBinding(root, owner, runtime);
  const [initial, setInitial] = useState(() => ({ binding }));
  const [title, setTitle] = useState("");
  const [parent, setParent] = useState<{ key: string; storeKey?: string }>();
  const [color, setColor] = useState<string>();
  const [failed, setFailed] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const authored = !!(node.props.isOpen ?? node.props.defaultOpen);
  const [authoredBefore, rememberAuthored] = useState(authored);
  const [open, setOpen] = useState(authored);
  if (authoredBefore !== authored) {
    rememberAuthored(authored);
    setOpen(authored);
  }
  // (The record's view: closed, the trigger reads the axis settings only — open, the dialog's
  //  parent choices are every row, laid out then.)
  const scene = useGanttScene(
    root,
    owner,
    runtime,
    false,
    open ? "all" : "none",
  );
  useLayoutEffect(() => {
    if (open || !opener.current) return;
    const button = opener.current;
    if (button.isConnected) button.focus({ preventScroll: true });
    opener.current = null;
  }, [open]);
  if (!scene || !canAddGanttTask(scene, binding)) return null;
  const changeOpen = (value: boolean) => {
    if (value) {
      const trigger = document.querySelector<HTMLElement>(
        `[data-catalog-id="${CSS.escape(node.children[0]!)}"]`,
      );
      opener.current =
        trigger?.closest("button") ??
        trigger?.querySelector("button") ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      setTitle("");
      setParent(undefined);
      setColor(undefined);
      setFailed(false);
      setInitial({ binding });
    }
    setOpen(value);
  };
  const parents = open
    ? [...scene.trackOf.values()].filter((task) =>
        canParentGanttTask(task, binding),
      )
    : [];
  const context: CatalogDomContext = {
    runtime,
    fieldOf: (part) =>
      partName(part) === "title"
        ? { value: title, onChange: (v) => setTitle(String(v)) }
        : undefined,
    controlPart(part, el) {
      switch (partName(part)) {
        case "form": {
          const heading = root.domInputs
            .get(part.parentId)
            ?.children.map((id) => root.domInputs.get(id))
            .find((p) => p && partName(p) === "heading");
          return withRuntime(
            patch(el, {
              "aria-label":
                part.ariaLabel ??
                String(heading?.props.children || words.addTask),
            }),
            {
              onSubmit: (event) => {
                (event as FormEvent).preventDefault();
                const trigger = root.domInputs.get(node.children[0]!);
                if (
                  trigger &&
                  !trigger.derivedProps?.isDisabled &&
                  !(
                    runtime.overrideOf(trigger.id)?.isDisabled ??
                    trigger.props.isDisabled
                  ) &&
                  addGanttTask(
                    root,
                    owner,
                    runtime,
                    initial.binding,
                    parent,
                    title,
                    color,
                  )
                )
                  changeOpen(false);
                else setFailed(true);
              },
            },
          );
        }
        case "parent":
          return parents.length || parent
            ? patch(el, {
                value: parent?.key ?? "root",
                onChange: (key: string) =>
                  setParent(
                    key === "root" ? undefined : scene.trackOf.get(String(key)),
                  ),
              })
            : null;
        case "actions":
          return catalogDialogActions(part, el);
        case "color-label":
          return ganttColorWritable(binding)
            ? patch(el, {
                children: [
                  String(part.props.children ?? words.color),
                  colorLabel(color),
                ].join(" "),
              })
            : null;
        case "color":
          return ganttColorWritable(binding)
            ? colors(part, el, color, setColor)
            : null;
        case "close":
          return withRuntime(el, { onPress: () => changeOpen(false) });
        case "error":
          return failed ? el : null;
      }
      if (part.ruleId === "ListBox" && ownsPicker(part, "parent"))
        return options(part, el, [
          { key: "root", label: words.topLevel },
          ...parents.map((task) => ({ key: task.key, label: task.title })),
        ]);
    },
  };
  return patch(element, {
    isOpen: open,
    onOpenChange: (next: boolean) => {
      (
        element.props as { onOpenChange?: (value: boolean) => void }
      ).onOpenChange?.(next);
      changeOpen(next);
    },
    children: (open ? node.children : node.children.slice(0, 1)).map((id) =>
      renderCatalogDom(root, id, context),
    ),
  });
}
