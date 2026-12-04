import {
  cloneElement,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";
import { catalogOwnedPartSource } from "../document/originFork";
import { BarRunContext, type BarRun } from "./filterBarRun";
import { withRuntime } from "./domBinding.runtime";

const prefix = "lib:template:component-filterbar__builderdialog";
function find(run: BarRun, id: string, source: string): string | undefined {
  const node = run.root.domInputs.get(id);
  if (!node) return;
  const path = catalogOwnedPartSource(run.root.runtime.graph, node.sourceId);
  if (path === source) return id;
  if (!path.startsWith(prefix)) return;
  for (const child of node.children) {
    const result = find(run, child, source);
    if (result) return result;
  }
}

/** 주소는 행들이 공유하며 선택·열림·편집 대상은 RAC의 조건 id가 소유한다. */
export function FilterBuilderPart({
  name,
  props = {},
  children,
  label,
  onPress,
}: {
  name: string;
  props?: Record<string, unknown>;
  children?: ReactNode | ((...args: never[]) => ReactNode);
  label?: string;
  onPress?: () => void;
}) {
  const run = useContext(BarRunContext)!;
  const owner = run.dialogs.get("builderdialog");
  const id = owner && find(run, owner, prefix + (name ? "__" + name : ""));
  if (!id) return null;
  return run.renderPart(id, {
    controlPart(part, el) {
      if (part.id === id) {
        const patch = {
          ...props,
          ...(children === undefined ? {} : { children }),
        };
        if (part.ruleId === "Popover")
          Object.assign(patch, {
            isOpen: undefined,
            defaultOpen: undefined,
            onOpenChange: undefined,
          });
        if (part.ruleId === "TreeItem") {
          // TreeItem의 단독 렌더러는 표본 Tree로 감싼다. 실제 Tree에는 같은 record의 행만 전달한다.
          const row = (el.props as { children?: ReactElement[] | ReactElement })
            .children;
          const item = Array.isArray(row) ? row[0] : row;
          if (item)
            return cloneElement(
              item as ReactElement<Record<string, unknown>>,
              patch,
            );
        }
        const element = cloneElement(
          el as ReactElement<Record<string, unknown>>,
          patch,
        );
        return onPress ? withRuntime(element, { onPress }) : element;
      }
      if (
        label !== undefined &&
        part.bindingId === "text" &&
        part.props.slot === "label"
      )
        return cloneElement(el as ReactElement<Record<string, unknown>>, {
          children: label,
        });
    },
  });
}
