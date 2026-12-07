/**
 * ADR-335 Phase 1 — Illustration as a RAC-shaped static leaf (breakdown §3.6): the S2
 * IllustratedMessage's picture — an Icon with its own class (the owner sheet places it). Its
 * `IllustrationContext` (`useContextProps`) and `useRenderProps` default class
 * `react-aria-Illustration` — the Icon writes `react-aria-Icon` before it (the Icon sheet's glyph box).
 */
import { createContext, createElement, type ReactNode, type Ref } from "react";
import {
  useContextProps,
  type ContextValue,
} from "react-aria-components/slots";
import { useRenderProps } from "react-aria-components/useRenderProps";
import { Icon, type IconProps } from "./Icon";

export interface IllustrationProps extends IconProps {
  /** The picture. @default "image" */
  iconName?: string;
  /** S2 `Illustration` sizes — S 48 · M 96 · L 160 px. @default "M" */
  size?: "S" | "M" | "L";
  /** The picture's line (half the Icon's). @default 1 */
  strokeWidth?: number;
}

/** S2 `createIllustration`'s sizes (`Illustration.binding.ts`). */
const ILLUSTRATION_SIZE: Readonly<Record<string, number>> = {
  S: 48,
  M: 96,
  L: 160,
};

export const IllustrationContext =
  createContext<ContextValue<IllustrationProps, HTMLElement>>(null);

const OWN_CLASS = "react-aria-Illustration";

export function Illustration(input: IllustrationProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    (input.ref ?? null) as Ref<HTMLElement> | null,
    IllustrationContext,
  );
  const {
    className,
    style,
    size = "M",
    strokeWidth = 1,
    ref: _ref,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    // (Its class once — a placed one's authored class list may start with it already.)
    className:
      className === undefined
        ? undefined
        : className.split(" ").includes(OWN_CLASS)
          ? className
          : `${OWN_CLASS} ${className}`,
    style,
    defaultClassName: "react-aria-Illustration",
    values: {},
  });
  // (A placed one's box comes from the catalog — its font size; else the S2 size's, on the device
  //  scale (`scaled(n)` — the touch theme's unit, as `catalogDeviceScaledCss` writes it; 1px when
  //  no theme sets it).)
  const px = `calc(var(--catalog-token-size-unit, 1px) * ${ILLUSTRATION_SIZE[size] ?? 96} / 1)`;
  return createElement(Icon, {
    iconName: "image",
    ...rest,
    size,
    strokeWidth,
    ref,
    className: renderProps.className,
    style:
      renderProps.style?.fontSize != null
        ? renderProps.style
        : { fontSize: px, width: px, height: px, ...renderProps.style },
  });
}
