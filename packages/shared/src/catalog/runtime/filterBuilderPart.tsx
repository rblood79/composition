import {
  cloneElement,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";
import { BarRunContext, filterDialogPartIds } from "./filterBarRun";
import { withRuntime } from "./domBinding.runtime";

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
  const id = filterDialogPartIds(run, "builderdialog").get(
    name ? "__" + name : "",
  );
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
            shouldCloseOnInteractOutside(target: Element) {
              // 안쪽 필드의 autofocus는 RAC가 새 FocusScope를 등록하기 전에 발생할 수 있다.
              const record =
                target.closest<HTMLElement>("[data-catalog-id]")?.dataset
                  .catalogId;
              let part = record && run.root.domInputs.get(record);
              const surfaces = new Set(run.dialogs.values());
              while (part) {
                if (part.id !== id && surfaces.has(part.id)) return false;
                part = run.root.domInputs.get(part.parentId);
              }
              return true;
            },
            restoreFocus: false,
            autoFocus: false,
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
