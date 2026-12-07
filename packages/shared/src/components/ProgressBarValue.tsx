/**
 * ADR-335 Phase 1 — ProgressBarValue as a RAC-shaped static leaf (breakdown §3.6): a ProgressBar's value text,
 * `span.value` — the ProgressBar sheet places and sizes it (`.react-aria-ProgressBar .value`), so its
 * default class stays `value` (HC1). `ProgressBarValueContext` (`useContextProps`) and `useRenderProps`.
 */
import {
  createContext,
  createElement,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import { useRenderProps } from "react-aria-components/useRenderProps";

export interface ProgressBarValueProps
  extends
    SlotProps,
    Omit<
      HTMLAttributes<HTMLSpanElement>,
      "className" | "style" | "children" | "slot"
    > {
  /** The text (the ProgressBar's formatted value · its value label). */
  children?: ReactNode;
  /** After the default class — `value <className>` (the owner's sheet places `.value`). */
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLSpanElement>;
  [data: `data-${string}`]: string | undefined;
}

export const ProgressBarValueContext =
  createContext<ContextValue<ProgressBarValueProps, HTMLSpanElement>>(null);

export function ProgressBarValue(input: ProgressBarValueProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    ProgressBarValueContext,
  );
  const { className, style, children, ref: _ref, ...rest } = props;
  const renderProps = useRenderProps({
    // (After its sheet class, once — a placed one's authored list starts with it.)
    className:
      className === undefined
        ? undefined
        : className.split(" ").includes("value")
          ? className
          : `value ${className}`,
    style,
    children,
    defaultClassName: "value",
    values: {},
  });
  return createElement(
    "span",
    {
      ...rest,
      className: renderProps.className,
      style: renderProps.style,
      ref,
    },
    renderProps.children,
  );
}
