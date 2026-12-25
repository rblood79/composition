import { createContext } from "react";
import type { ToolbarProps } from "react-aria-components/Toolbar";
import type { ComponentSize, StaticColor } from "../types";

export interface ActionButtonGroupProps extends ToolbarProps {
  size?: ComponentSize;
  density?: "regular" | "compact";
  isQuiet?: boolean;
  isJustified?: boolean;
  staticColor?: StaticColor;
  isDisabled?: boolean;
  /** The root's class — a catalog Toolbar is this group under its own class (`react-aria-Toolbar`). */
  rootClassName?: string;
}

/**
 * What an ActionButtonGroup gives its buttons. Its own module: an ActionButton reads it without
 * receiving the group's Toolbar (ADR-353 — a document with a Button and no group).
 */
export const ActionButtonGroupContext =
  createContext<ActionButtonGroupProps | null>(null);
