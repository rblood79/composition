import { patchCatalogElement as patch } from "./patchCatalogElement";
import {
  Fragment,
  createElement,
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
  useRef,
  type ReactElement,
} from "react";
import { parseColor } from "react-aria-components/ColorField";
import { resolveToken } from "@composition/rendering/renderers/utils/tokenResolver";
import { catalogOwnedPartName } from "../document/originFork";
import { ganttWords } from "../document/ganttLabels";
import {
  ganttBadgeColors,
  ganttBarColor,
  GANTT_DEFAULT_COLOR,
} from "../rule/ganttBarColors";
import { catalogRacColor } from "./colorControlParts";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import { renderCatalogDom } from "./domBinding.runtime";
import { useCatalogLocalized } from "./localizedStrings";
import { colorNames } from "../document/ganttDialogLabels";
type Option = { key: string; label: string };
type ElementProps = Record<string, unknown>;
const OptionLabel = createContext("");
function ChoiceLabel({ element }: { element: ReactElement<ElementProps> }) {
  return patch(element, { children: useContext(OptionLabel) });
}
export function useGanttDialogChoices(
  root: CatalogCompositionRoot,
  prefix: string,
) {
  const choices = useRef<
    | {
        root: CatalogCompositionRoot;
        template: string;
        options: readonly Option[];
        children: ReactElement;
      }
    | undefined
  >(undefined);
  const swatchRows = useRef<{
    root: CatalogCompositionRoot;
    sample: string;
    swatch: string;
    names: Record<string, string>;
    mode: CatalogCompositionRoot["colorMode"];
    original?: string;
    children: ReactElement;
  }>(undefined);
  const words = useCatalogLocalized(ganttWords);
  const names = useCatalogLocalized(colorNames);
  const partName = (part: CatalogConsumerNode) =>
    catalogOwnedPartName(root.runtime.graph, part.sourceId, prefix);
  function ownsPicker(list: CatalogConsumerNode, field: string) {
    let parent = root.domInputs.get(list.parentId);
    while (parent && parent.ruleId !== "Select")
      parent = root.domInputs.get(parent.parentId);
    return !!parent && partName(parent) === field;
  }
  function options(
    list: CatalogConsumerNode,
    el: ReactElement,
    options: readonly Option[],
  ) {
    const template = list.children.find(
      (id) => root.domInputs.get(id)?.ruleId === "ListBoxItem",
    );
    if (!template) return el;
    const prior = choices.current;
    if (
      prior?.root === root &&
      prior.template === template &&
      options.length === prior.options.length &&
      options.every(
        (option, i) =>
          option.key === prior.options[i]?.key &&
          option.label === prior.options[i]?.label,
      )
    )
      return patch(el, { children: prior.children });
    // RAC가 닫힌 Select의 collection을 만들 때에도 원본 행은 한 번만 구독한다.
    // 열린 각 행은 원래 children 함수와 선택 상태를 그대로 받고 표시할 글자만 바꾼다.
    const children = renderCatalogDom(root, template, {
      controlPart: (record, content) => {
        if (record.id === template) {
          const body = (
            content.props as {
              children?: ReactNode | ((state: unknown) => ReactNode);
            }
          ).children;
          return createElement(
            Fragment,
            null,
            ...options.map((option) =>
              patch(content, {
                key: option.key,
                id: option.key,
                textValue: option.label,
                "aria-label": option.label,
                children: (state: unknown) =>
                  createElement(
                    OptionLabel.Provider,
                    { value: option.label },
                    typeof body === "function" ? body(state) : body,
                  ),
              }),
            ),
          );
        }
        if (record.bindingId === "text" && record.props.slot === "label")
          return createElement(ChoiceLabel, {
            element: content as ReactElement<ElementProps>,
          });
      },
    });
    choices.current = { root, template, options, children };
    return patch(el, { children });
  }
  // A task's color is any CSS color; RAC reads fewer, so the rest is painted over its swatch.
  const colorOf = (key: string) => {
    const css = ganttBarColor(key, (ref) =>
      String(resolveToken(ref, root.colorMode)),
    );
    const rac = catalogRacColor(css);
    return {
      color: parseColor(rac ?? "#00000000"),
      background: rac ? undefined : css,
    };
  };
  const swatchProps = (
    element: ReactElement,
    row: { label: string } & ReturnType<typeof colorOf>,
  ) => ({
    color: row.color,
    colorName: row.label,
    ...(row.background
      ? {
          style: {
            ...(element.props as { style?: CSSProperties }).style,
            background: row.background,
          },
        }
      : {}),
  });
  const colorLabel = (key = GANTT_DEFAULT_COLOR) =>
    names[key] ??
    (ganttBadgeColors().includes(key)
      ? key.charAt(0).toUpperCase() + key.slice(1)
      : key);
  // 의미 키와 선택 상태는 option이 읽어 주며 swatch는 장식이다.
  const decorative = (element: ReactElement) =>
    patch(element, { "aria-hidden": true });
  function colors(
    record: CatalogConsumerNode,
    el: ReactElement,
    color: string | undefined,
    setColor: (color: string) => void,
    original?: string,
  ) {
    const sample = record.children[0];
    if (!sample) return el;
    const template = root.domInputs.get(sample)!;
    const swatch = root.domInputs.get(template.children[0]!);
    // 한 부품을 여러 색으로 그린다. 기본 구조는 원본 두 개만 구독하고,
    // 사용자가 자손이나 조건을 추가한 구조는 각 행의 전체 트리를 그대로 그린다.
    const simple =
      swatch?.ruleId === "ColorSwatch" &&
      template.children.length === 1 &&
      swatch.children.length === 0 &&
      !template.showWhen &&
      !swatch.showWhen &&
      !swatch.valueTemplate;
    const prior = swatchRows.current;
    let children: ReactElement | ReactElement[];
    if (
      simple &&
      prior?.root === root &&
      prior.sample === sample &&
      prior.swatch === swatch.id &&
      prior.names === names &&
      prior.original === original &&
      prior.mode === root.colorMode
    ) {
      children = prior.children;
    } else {
      const choices =
        original && !ganttBadgeColors().includes(original)
          ? [original, ...ganttBadgeColors()]
          : ganttBadgeColors();
      const rows = choices.map((key) => ({
        key,
        label: colorLabel(key),
        ...colorOf(key),
      }));
      if (simple) {
        children = renderCatalogDom(root, sample, {
          controlPart: (item, itemElement) => {
            if (item.id !== sample) return;
            return renderCatalogDom(root, swatch.id, {
              controlPart: (part, swatchElement) => {
                if (part.id !== swatch.id) return;
                return createElement(
                  Fragment,
                  null,
                  ...rows.map((row) =>
                    patch(itemElement, {
                      key: row.key,
                      id: row.key,
                      textValue: row.label,
                      "aria-label": row.label,
                      children: decorative(
                        patch(swatchElement, swatchProps(swatchElement, row)),
                      ),
                    }),
                  ),
                );
              },
            });
          },
        });
        swatchRows.current = {
          root,
          sample,
          swatch: swatch.id,
          names,
          mode: root.colorMode,
          original,
          children,
        };
      } else
        children = rows.map((row) =>
          patch(
            renderCatalogDom(root, sample, {
              controlPart: (part, content) => {
                if (part.id === sample)
                  return patch(content, {
                    id: row.key,
                    textValue: row.label,
                    "aria-label": row.label,
                  });
                if (part.ruleId === "ColorSwatch")
                  return decorative(patch(content, swatchProps(content, row)));
              },
            }),
            { key: row.key },
          ),
        );
    }
    return patch(el, {
      selectedKeys: [color ?? GANTT_DEFAULT_COLOR],
      selectionMode: "single",
      disallowEmptySelection: true,
      "aria-label": words.color,
      layout: "grid",
      children,
      onSelectionChange: (keys: Set<string>) => {
        const [key] = keys;
        if (key) setColor(key);
      },
    });
  }
  return { partName, options, colors, words, ownsPicker, colorLabel };
}
