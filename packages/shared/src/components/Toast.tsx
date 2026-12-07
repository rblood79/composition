/**
 * ADR-295 후속 C2 — the app's toasts as S2 1.8.1 draws them (`@react-spectrum/s2` `Toast.tsx`), on RAC's
 * toast primitives (D1 — `UNSTABLE_ToastRegion` · `UNSTABLE_ToastList` · `UNSTABLE_Toast` — region
 * landmark, `alertdialog`, the close button's name, F6 to the region).
 *
 * - `ToastQueue.<variant>(message, {timeout})`: `neutral` · `info` (absent) · `positive` · `negative` —
 *   a solid color with white text, its icon (`neutral` none). No timeout = the toast stays until closed;
 *   a set one is at least 5s (S2 `addToast`).
 * - One stack (S2 `ToastContainer`): the newest toast on top, the ones behind it a sliver of their color
 *   (three at most); 「Show all」 expands the list over a backdrop with 「Clear all」 · 「Collapse」
 *   (Escape · backdrop collapse it).
 * - Placement: S2 `ToastPlacement` (`top` · `top end` · `bottom` · `bottom end`), 16 from the edge.
 *
 * Its class names are its own (`catalog-toast*`): RAC's default `react-aria-Toast` is the document's Toast
 * node's (the generated sheet), not this. Sizes S2 grows on a touch device (`size()` — min height 56 ·
 * max width 336 · the close button) go inline as the device formula; the color · font come from the
 * theme tokens (`colorTokenToCss` · the `ui` font = `{typography.text-sm}`). The action button (S2
 * `actionLabel` · `onAction` · `shouldCloseOnAction`) is S2's `Button variant="secondary"
 * fillStyle="outline" staticColor="white"` — the document Button's sheet paints it.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { Button } from "react-aria-components/Button";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import {
  CATALOG_TOAST_CLOSE_ICON,
  CATALOG_TOAST_CLOSE_LABELS,
  CATALOG_TOAST_ICONS,
} from "../catalog/document/toastChrome";
import { useCatalogLocalized } from "../catalog/runtime/localizedStrings";
import { catalogLucideGlyph } from "../catalog/runtime/lucideGlyph";
import { CatalogToastShapeContext } from "../catalog/runtime/toastShapeContext";
import { racDomElement } from "./racDomElement";
import { ToastQueueContext } from "./ToastContext";

// (ADR-335 Decision 8 — the Code view imports the parts a Toast origin places from this file, S2
//  `exports/<Component>.ts` style — `codeViewFileExports`: its message Text and action Button.)
export { Button } from "./Button";
export { Text } from "./Content";
export { Icon } from "./Icon";

/** S2 1.8.1 `SpectrumToastValue.variant`. */
export type ToastVariant = "neutral" | "info" | "positive" | "negative";
/** S2 1.8.1 `ToastPlacement`. */
export type ToastPlacement = "top" | "top end" | "bottom" | "bottom end";

export interface ToastOptions {
  /** The toast's text (S2 `children`). */
  title: string;
  /** Absent = `info` (S2 `toast.content.variant || 'info'`). */
  variant?: ToastVariant;
  /** ms; absent = until closed. A set timeout is at least 5000 (S2); an actionable toast has none. */
  timeout?: number;
  onClose?: () => void;
  /** S2 `ToastOptions.actionLabel` — the action button's text (absent = no button). */
  actionLabel?: string;
  /** S2 `ToastOptions.onAction` — runs when the action button is pressed. */
  onAction?: () => void;
  /** S2 `ToastOptions.shouldCloseOnAction` — the toast closes after its action. */
  shouldCloseOnAction?: boolean;
}

type RegionModule = typeof import("./ToastRegion.lazy");

/** One queued toast as the app's own shape receives it (RAC `MyToastRegion`'s render function's `toast`). */
export interface ToastRenderInput {
  key: string;
  title: string;
  variant: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
  shouldCloseOnAction?: boolean;
  /** Closes this toast (the shape's close button · its action when `shouldCloseOnAction`). */
  close: () => void;
}
/**
 * The app's toast shape (user 2026-11-01 — RAC `Toast.tsx` `MyToastRegion`: one shape per app, the
 * queue passes data): what the region renders inside RAC's `<Toast>` for each toast instead of the
 * S2 look. Absent = S2's toast.
 */
export type ToastRenderer = (toast: ToastRenderInput) => ReactNode;

interface ToastProviderProps {
  children: ReactNode;
  /** S2 `ToastContainer` `placement` — default `bottom` (S2's). */
  placement?: ToastPlacement;
  renderToast?: ToastRenderer;
}

/**
 * The app's toast queue and region (S2 `ToastQueue` + `ToastContainer`). The region module loads with
 * the first toast; toasts added before it arrives are queued in order then.
 */
export function ToastProvider({
  children,
  placement = "bottom",
  renderToast,
}: ToastProviderProps) {
  const [region, setRegion] = useState<{
    module: RegionModule;
    queue: import("./ToastRegion.lazy").CatalogToastQueue;
  } | null>(null);
  const queue = useRef<import("./ToastRegion.lazy").CatalogToastQueue | null>(
    null,
  );
  const pending = useRef<{ key: string; options: ToastOptions }[]>([]);
  const loading = useRef(false);
  const load = useCallback(() => {
    if (loading.current) return;
    loading.current = true;
    void import("./ToastRegion.lazy").then((module) => {
      const next = module.createCatalogToastQueue();
      queue.current = next;
      for (const { options } of pending.current.splice(0)) next.add(options);
      setRegion({ module, queue: next });
    });
  }, []);
  const addToast = useCallback(
    (options: ToastOptions): string => {
      if (queue.current) return queue.current.add(options);
      const key = `pending-toast-${pending.current.length}-${Date.now()}`;
      pending.current.push({ key, options });
      load();
      return key;
    },
    [load],
  );
  const value = useMemo(
    () => ({
      addToast,
      removeToast: (key: string) => {
        pending.current = pending.current.filter((item) => item.key !== key);
        queue.current?.close(key);
      },
      removeAllToasts: () => {
        pending.current = [];
        queue.current?.clear();
      },
    }),
    [addToast],
  );
  const Region = region?.module.ToastRegion;
  return (
    <ToastQueueContext.Provider value={value}>
      {children}
      {Region && region && (
        <Region
          queue={region.queue.queue}
          placement={placement}
          renderToast={renderToast}
        />
      )}
    </ToastQueueContext.Provider>
  );
}

type DomAttributes = Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "style" | "children" | "slot"
>;

export interface ToastRenderProps {
  /** The toast's S2 variant (`data-variant`). */
  variant: ToastVariant;
}

/**
 * ADR-335 Phase 2 — a placed Toast (the page's toast box, S2 `Toast` 1.8.1's look): its variant's
 * icon before the content and S2's `CloseButton` after it, both in the rule's padding
 * (`toastChrome.ts` — the Canvas draws the same glyphs). On a page it is an `alert`; inside the app's
 * toast region (the shape of a queued toast — RAC's `Toast`, already an `alertdialog`) it is a plain
 * box and its close button closes that toast.
 */
export interface ToastProps
  extends RenderProps<ToastRenderProps, "div">, SlotProps, DomAttributes {
  /** S2 `SpectrumToastValue.variant` — absent = `info` (S2's). */
  variant?: ToastVariant;
  /** The rule's size (`data-size`). */
  size?: string;
  /** The close button's press — outside the app's toast region. */
  onClose?: () => void;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

export const ToastContext =
  createContext<ContextValue<ToastProps, HTMLDivElement>>(null);

/**
 * The placed Toast's accessibility: the box is an `alert` unless it is a queued toast's shape (RAC's
 * Toast around it is the `alertdialog`); the close button's name in the site's language and what it
 * does (closes that toast in the region, else `onClose`).
 */
export function useToastNode(onClose: (() => void) | undefined): {
  boxProps: { role?: "alert" };
  closeProps: { "aria-label": string; onPress?: () => void };
} {
  const shape = useContext(CatalogToastShapeContext);
  const label = useCatalogLocalized(CATALOG_TOAST_CLOSE_LABELS);
  const press = shape ? shape.close : onClose;
  return {
    boxProps: shape ? {} : { role: "alert" },
    closeProps: { "aria-label": label, ...(press ? { onPress: press } : {}) },
  };
}

export function Toast(input: ToastProps): ReactNode {
  const [props, ref] = useContextProps(input, input.ref ?? null, ToastContext);
  const {
    variant = "info",
    size = "M",
    onClose,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  const { boxProps, closeProps } = useToastNode(onClose);
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-Toast",
    values: { variant },
    render,
  });
  const icon = CATALOG_TOAST_ICONS[variant];
  return racDomElement(
    "div",
    {
      ...rest,
      ...boxProps,
      className: renderProps.className,
      style: renderProps.style,
      "data-size": size,
      "data-variant": variant,
      "data-rac": "",
      ref,
      children: (
        <>
          {icon ? (
            <span className="toast-variant-icon" aria-hidden="true">
              {catalogLucideGlyph(icon)}
            </span>
          ) : null}
          {renderProps.children}
          <Button className="toast-close-button" {...closeProps}>
            {catalogLucideGlyph(CATALOG_TOAST_CLOSE_ICON)}
          </Button>
        </>
      ),
    },
    renderProps.render,
  );
}
