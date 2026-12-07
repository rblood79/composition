/**
 * ADR-335 Phase 1 — MeterValue as a RAC-shaped static leaf (breakdown §3.6): a Meter's value text,
 * `span.value` — the Meter sheet places and sizes it (`.react-aria-Meter .value`), so its
 * default class stays `value` (HC1). `MeterValueContext` (`useContextProps`) and `useRenderProps`.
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

export interface MeterValueProps
  extends
    SlotProps,
    Omit<
      HTMLAttributes<HTMLSpanElement>,
      "className" | "style" | "children" | "slot"
    > {
  /** The text (the Meter's formatted value · its value label). */
  children?: ReactNode;
  /** After the default class — `value <className>` (the owner's sheet places `.value`). */
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLSpanElement>;
  [data: `data-${string}`]: string | undefined;
}

export const MeterValueContext =
  createContext<ContextValue<MeterValueProps, HTMLSpanElement>>(null);

export function MeterValue(input: MeterValueProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    MeterValueContext,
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
