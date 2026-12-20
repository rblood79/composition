/**
 * ADR-295 후속 C2 — the toast region (RAC toast primitives + S2's look), loaded with the first toast
 * (`Toast.tsx` `ToastProvider`) so a page that shows none does not carry it in its first bundle.
 *
 * C6 (S2 1.8.1 `Toast.tsx` · `Toast.module.css`): every queue update and the expand · collapse run in
 * a view transition (`document.startViewTransition` + `flushSync`, the type as an html class — the
 * new toast slides in from its edge, a removed one slides out, the stack and the list morph; reduced
 * motion cross-fades); the expanded list takes over the screen as S2's does — `useModalOverlay`
 * (scroll lock · the rest hidden from assistive tech) and `FocusScope contain`.
 *
 * Skin (user 2026-11-11 「builder 의 toast 도 S2 형태로」): the stack · expand · view transitions are one
 * implementation; the class prefix, the inline sizes · colors and the action button's sheet are the
 * caller's (`ToastRegionSkin`). Preview · Publish use `CATALOG_TOAST_SKIN` (`catalog-toast*`, theme tokens,
 * the document Button sheet); the builder chrome passes its own prefix and sheet — ADR-305 keeps the
 * catalog sheets out of the builder document.
 */
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { flushSync } from "react-dom";
import { FocusScope } from "react-aria/FocusScope";
import { useModalOverlay } from "react-aria/useModalOverlay";
import { useOverlayTriggerState } from "react-stately/useOverlayTriggerState";
import {
  UNSTABLE_Toast as RACToast,
  UNSTABLE_ToastContent as RACToastContent,
  UNSTABLE_ToastList as RACToastList,
  UNSTABLE_ToastQueue as RACToastQueue,
  UNSTABLE_ToastRegion as RACToastRegion,
  UNSTABLE_ToastStateContext as RACToastStateContext,
  type QueuedToast,
} from "react-aria-components/Toast";
import { Button } from "react-aria-components/Button";
import { Text } from "react-aria-components/Text";
import { useLocale } from "react-aria-components/I18nProvider";
import { ChevronDown, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { colorTokenToCss } from "../catalog/resolvers/colorTokenToCss";
import {
  catalogDeviceLength,
  catalogDeviceScaledCss,
} from "../catalog/runtime/deviceTypography";
import { ruleLengthCss, ruleSizeLengthRef } from "@composition/rendering";
import { resolveComponentRule } from "../catalog/resolvers/resolveComponentRule";
import { CATALOG_TOAST_ICONS } from "../catalog/document/toastChrome";

import type {
  ToastOptions,
  ToastPlacement,
  ToastRenderer,
  ToastVariant,
} from "./Toast";

interface ToastValue {
  title: string;
  variant: ToastVariant;
  /** S2 `SpectrumToastValue.actionLabel` · `onAction` · `shouldCloseOnAction`. */
  actionLabel?: string;
  onAction?: () => void;
  shouldCloseOnAction?: boolean;
}

/** S2 `addToast` — "Minimum time of 5s" (Spectrum toast options). */
const MIN_TIMEOUT = 5000;

const BACKGROUND: Record<ToastVariant, string> = {
  neutral: colorTokenToCss("{color.neutral-subdued}"),
  info: colorTokenToCss("{color.informative}"),
  positive: colorTokenToCss("{color.positive}"),
  negative: colorTokenToCss("{color.negative}"),
};
const WHITE = colorTokenToCss("{color.white}", "white");
const ICONS: Partial<Record<ToastVariant, typeof Info>> = {
  info: Info,
  positive: CircleCheck,
  negative: TriangleAlert,
};

/** S2 `globalReduceMotion` — the region's `prefers-reduced-motion` while it is mounted. */
let reduceMotion = false;

/**
 * S2 `startViewTransition`: the update in a view transition, its type as a class on the html element
 * (Safari has no `:active-view-transition-type()` — `Toast.css` reads the class). No API → the update.
 */
function startViewTransition(fn: () => void, type: string, prefix: string) {
  if (typeof document === "undefined" || !("startViewTransition" in document)) {
    fn();
    return;
  }
  const root = document.documentElement;
  const classes = [`${prefix}-${type}`];
  if (reduceMotion) classes.push(`${prefix}-reduce-motion`);
  root.classList.add(...classes);
  const transition = (
    document as Document & {
      startViewTransition: (update: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    }
  ).startViewTransition(() => flushSync(fn));
  transition.ready.catch(() => {});
  void transition.finished.finally(() => root.classList.remove(...classes));
}

/**
 * The queue the provider fills (S2 `getGlobalToastQueue` — every toast visible, the stack shows them).
 * `prefix` = the region skin's (its view transition classes on the html element).
 */
export function createToastQueue(prefix: string = CATALOG_TOAST_SKIN.prefix) {
  const queue = new RACToastQueue<ToastValue>({
    maxVisibleToasts: Infinity,
    // (S2: an add · remove · clear is a view transition — `toast-add` · `toast-remove` · `toast-clear`.)
    wrapUpdate: (fn, action) => startViewTransition(fn, action, prefix),
  });
  return {
    queue,
    add: ({
      title,
      variant = "info",
      timeout,
      onClose,
      actionLabel,
      onAction,
      shouldCloseOnAction,
    }: ToastOptions): string =>
      queue.add(
        {
          title,
          variant,
          ...(actionLabel
            ? { actionLabel, onAction, shouldCloseOnAction }
            : {}),
        },
        {
          // S2 `addToast`: "Actionable toasts cannot be auto dismissed" (WCAG 2.2.1) — a timeout
          // only without an action label, and at least 5s.
          ...(timeout && !actionLabel
            ? { timeout: Math.max(timeout, MIN_TIMEOUT) }
            : {}),
          ...(onClose ? { onClose } : {}),
        },
      ),
    close: (key: string) => queue.close(key),
    clear: () => queue.clear(),
  };
}
export type CatalogToastQueue = ReturnType<typeof createToastQueue>;
/** The app's (Preview · Publish) queue — the catalog skin. */
export const createCatalogToastQueue = () => createToastQueue();

/**
 * S2 `intlMessages` (`toast.showAll` · `toast.clearAll` · `toast.collapse` · the close button's
 * `dialog.dismiss` — S2 `CloseButton`) — en-US · ko-KR.
 */
const MESSAGES = {
  en: {
    showAll: "Show all",
    clearAll: "Clear all",
    collapse: "Collapse",
    dismiss: "Dismiss",
  },
  ko: {
    showAll: "모두 표시",
    clearAll: "모두 지우기",
    collapse: "접기",
    dismiss: "무시",
  },
} as const;
type ToastMessages = {
  showAll: string;
  clearAll: string;
  collapse: string;
  dismiss: string;
};
function useMessages(override?: ToastMessages): ToastMessages {
  const { locale } = useLocale();
  if (override) return override;
  return locale.toLowerCase().startsWith("ko") ? MESSAGES.ko : MESSAGES.en;
}

/**
 * What differs between the app's toasts and the builder's: class prefix (every class and view
 * transition name — the sheet is the caller's), inline sizes · colors, the action button's sheet,
 * the stack controls' text and the region's own inline style.
 */
export interface ToastRegionSkin {
  prefix: string;
  /** The toast box's inline style (absent = the sheet's `[data-variant]`). */
  boxStyle?: (variant: ToastVariant) => CSSProperties;
  iconStyle?: CSSProperties;
  closeStyle?: CSSProperties;
  expandStyle?: CSSProperties;
  /** S2 `Button variant="secondary" fillStyle="fill" staticColor="white"` — whose sheet paints it. */
  action: { className?: string; data?: Readonly<Record<string, string>> };
  /** 「Show all」 · 「Clear all」 · 「Collapse」 (absent = en · ko by the RAC locale). */
  messages?: ToastMessages;
  regionStyle?: CSSProperties;
}

interface StackValue {
  expanded: boolean;
  toggle: () => void;
  count: number;
  placement: "top" | "bottom";
  align: "center" | "end";
  reduceMotion: boolean;
  /** The app's own toast shape (absent = S2's look). */
  renderToast?: ToastRenderer;
  skin: ToastRegionSkin;
}
const StackContext = createContext<StackValue>({
  expanded: false,
  toggle: () => {},
  count: 0,
  placement: "bottom",
  align: "center",
  reduceMotion: false,
  skin: { prefix: "catalog-toast", action: {} },
});

/** S2 `ToastContainer`: the region at its placement, the stack, and the expanded list's controls. */
export function ToastRegion({
  queue,
  placement,
  renderToast,
  skin = CATALOG_TOAST_SKIN,
}: {
  queue: RACToastQueue<ToastValue>;
  placement: ToastPlacement;
  renderToast?: ToastRenderer;
  skin?: ToastRegionSkin;
}) {
  const p = skin.prefix;
  const [side, align = "center"] = placement.split(" ") as [
    "top" | "bottom",
    "end" | undefined,
  ];
  const subscribe = useCallback(
    (onChange: () => void) => queue.subscribe(onChange),
    [queue],
  );
  const count = useSyncExternalStore(
    subscribe,
    () => queue.visibleToasts.length,
    () => 0,
  );
  // (S2: the expanded list is an overlay state — `useModalOverlay` below reads it.)
  const state = useOverlayTriggerState({});
  const { isOpen: expanded, close, toggle: flip } = state;
  // (S2: collapsed again when the queue empties.)
  useEffect(() => {
    if (count === 0 && expanded) close();
  }, [count, expanded, close]);
  // (S2 `toggleExpanded`: a single toast does not expand; the change is a view transition.)
  const toggle = useCallback(() => {
    if (!expanded && queue.visibleToasts.length <= 1) return;
    startViewTransition(flip, expanded ? "collapse" : "expand", p);
  }, [expanded, flip, queue, p]);
  const messages = useMessages(skin.messages);
  const region = useRef<HTMLDivElement>(null);
  // (S2: collapsing moves focus to the region first — the list's toasts are leaving the screen.)
  const collapse = useCallback(() => {
    region.current?.focus();
    toggle();
  }, [toggle]);
  // S2: the expanded list takes over the screen — scroll lock, the rest hidden from assistive tech
  // (focus is contained by the `FocusScope` below).
  useModalOverlay({}, state, region);
  // (S2: Escape collapses — on the region's element, RAC's region takes no onKeyDown.)
  useEffect(() => {
    const element = region.current;
    if (!element || !expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") collapse();
    };
    element.addEventListener("keydown", onKeyDown);
    return () => element.removeEventListener("keydown", onKeyDown);
  }, [expanded, collapse]);
  const prefersReducedMotion = usePrefersReducedMotion();
  useEffect(() => {
    const before = reduceMotion;
    reduceMotion = prefersReducedMotion;
    return () => {
      reduceMotion = before;
    };
  }, [prefersReducedMotion]);
  // (S2: a click on the collapsed stack — not on a button — expands it; native, RAC's list takes no onClick.)
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const element = list.current;
    if (!element || expanded) return;
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element | null)?.closest?.("button")) toggle();
    };
    element.addEventListener("click", onClick);
    return () => element.removeEventListener("click", onClick);
  }, [expanded, toggle]);
  const stack = useMemo(
    () => ({
      expanded,
      toggle,
      count,
      placement: side,
      align: align === "end" ? ("end" as const) : ("center" as const),
      reduceMotion: prefersReducedMotion,
      ...(renderToast ? { renderToast } : {}),
      skin,
    }),
    [
      expanded,
      toggle,
      count,
      side,
      align,
      prefersReducedMotion,
      renderToast,
      skin,
    ],
  );
  return (
    <RACToastRegion
      queue={queue}
      className={`${p}-region`}
      style={skin.regionStyle}
      data-placement={side}
      data-align={align}
      data-expanded={expanded || undefined}
      ref={region}
    >
      <FocusScope contain={expanded}>
        <StackContext.Provider value={stack}>
          {expanded && (
            <div className={`${p}-backdrop`} aria-hidden onClick={collapse} />
          )}
          <RACToastList<ToastValue>
            ref={list}
            className={`${p}-list ${expanded ? `${p}-list-expanded` : `${p}-list-collapsed`}`}
            style={({ isHovered }) => {
              // (S2: the stack's slivers lean away from the top toast — a perspective origin past it.)
              const origin = isHovered ? 95 : 55;
              return {
                perspective: 80,
                perspectiveOrigin: `center ${side === "top" ? `calc(100% + ${origin}px)` : `${-origin}px`}`,
                transition: "perspective-origin 400ms",
              };
            }}
          >
            {({ toast }) => <ToastItem toast={toast} />}
          </RACToastList>
          {/* (S2: the controls stay in the DOM — the view transition shows them while it runs.) */}
          <div
            className={`${p}-controls`}
            data-expanded={expanded || undefined}
          >
            <Button className={`${p}-control`} onPress={() => queue.clear()}>
              {messages.clearAll}
            </Button>
            <Button className={`${p}-control`} onPress={collapse}>
              {messages.collapse}
            </Button>
          </div>
        </StackContext.Provider>
      </FocusScope>
    </RACToastRegion>
  );
}

/**
 * The box of a queued toast: the S2 sizes that grow on a touch device (`size()` — the device unit), the
 * `ui` font and the active set's distances (the Toast rule — `Toast.css` reads them as variables).
 */
function toastBoxStyle(variant: ToastVariant): CSSProperties {
  const block = resolveComponentRule("Toast")!.sizes!.M!;
  const edge = block.toastEdge!;
  // (a distance a design system set states as a length is its device formula, else its px)
  const css = (from: object, key: string): string => {
    const ref = ruleSizeLengthRef(from, key);
    return (
      (ref && ruleLengthCss(ref)) ??
      `${Number((from as Record<string, unknown>)[key])}px`
    );
  };
  return {
    "--catalog-toast-block": css(edge, "block"),
    "--catalog-toast-start": css(
      edge,
      CATALOG_TOAST_ICONS[variant] ? "iconStart" : "start",
    ),
    "--catalog-toast-end": css(edge, "end"),
    "--catalog-toast-room":
      edge.room === "control"
        ? `calc(2 * ${css(edge, "end")} + var(--catalog-token-size-height-M))`
        : css(edge, "room"),
    "--catalog-toast-icon-gap": css(edge, "iconGap"),
    "--catalog-toast-body-gap": css(block, "gap"),
    "--catalog-toast-row-gap": css(edge, "rowGap"),
    minHeight: catalogDeviceScaledCss(Number(block.minHeight)),
    maxWidth: `min(${catalogDeviceScaledCss(Number(block.maxWidth))}, 90vw)`,
    fontSize: catalogDeviceLength("{typography.text-sm}"),
    lineHeight: catalogDeviceLength("{typography.text-sm--line-height}"),
    backgroundColor: BACKGROUND[variant],
    color: WHITE,
  } as CSSProperties;
}

/** Preview · Publish: the `catalog-toast*` sheet, theme tokens · device sizes inline, the document Button. */
export const CATALOG_TOAST_SKIN: ToastRegionSkin = {
  prefix: "catalog-toast",
  boxStyle: toastBoxStyle,
  iconStyle: {
    width: catalogDeviceLength("{size.icon.M}"),
    height: catalogDeviceLength("{size.icon.M}"),
  },
  closeStyle: {
    width: catalogDeviceLength("{size.height.M}"),
    height: catalogDeviceLength("{size.height.M}"),
  },
  expandStyle: { minHeight: catalogDeviceLength("{size.height.M}") },
  // The document Button's generated sheet (`react-aria-Button` + its data attributes) and `.button-base`.
  action: {
    className: "react-aria-Button button-base",
    data: {
      "data-variant": "secondary",
      "data-fill-style": "fill",
      "data-static-color": "white",
      "data-size": "M",
    },
  },
};

/**
 * S2 `SpectrumToast`. (Its `Text`s carry their own class — RAC's default `react-aria-Text` is the document's
 * Text node's sheet, which paints `--fg` over the toast's white.)
 */
function ToastItem({ toast }: { toast: QueuedToast<ToastValue> }) {
  const {
    expanded,
    toggle,
    count,
    placement,
    align,
    reduceMotion,
    renderToast,
    skin,
  } = useContext(StackContext);
  const p = skin.prefix;
  const toastRef = useRef<HTMLDivElement>(null);
  const messages = useMessages(skin.messages);
  const variant = toast.content.variant;
  const index = useIndexOf(toast);
  const state = useContext(RACToastStateContext);
  const isMain = index <= 0;
  // (S2: behind the top toast of a collapsed stack, only the color — a sliver pushed back in depth.
  //  The app's shape: the shape's own box, its contents hidden — not the S2 skin's variant color.)
  if (!isMain && !expanded)
    return (
      <div
        role="presentation"
        aria-hidden="true"
        className={`${p} ${p}-behind${renderToast ? ` ${p}-behind-shaped` : ""}`}
        data-variant={variant}
        {...(renderToast ? { inert: true } : {})}
        style={{
          ...(renderToast ? {} : skin.boxStyle?.(variant)),
          position: "absolute",
          [placement === "top" ? "bottom" : "top"]: 0,
          left: 0,
          width: "100%",
          translate: `0 0 ${(-12 * index) / 16}rem`,
          opacity: index >= 3 ? 0 : 1,
          zIndex: count - index - 1,
          // (S2: a toast's transition name is its key — reduced motion adds its index, so a move
          //  cross-fades instead of sliding.)
          ...viewTransition(toast.key + (reduceMotion ? `-${index}` : ""), [
            p,
            `${p}-bg`,
          ]),
        }}
      >
        {renderToast?.({
          key: toast.key,
          title: toast.content.title,
          variant,
          close: () => {},
        })}
      </div>
    );
  const Icon = ICONS[variant];
  const single = !isMain || count <= 1 || expanded;
  // The app's own shape (user 2026-11-01 — RAC `MyToastRegion`): RAC's `<Toast>` (the alertdialog ·
  // F6 · focus) holds the shape's element; the shape draws the box, its text, its action and close.
  if (renderToast)
    return (
      <RACToast
        ref={toastRef}
        toast={toast}
        className={`${p} ${p}-shaped`}
        data-variant={variant}
        style={{
          zIndex: count - index - 1,
          ...viewTransition(toast.key, [
            p,
            isMain ? "" : `${p}-bg`,
            `${p}-${placement}`,
            align === "end" ? `${p}-end` : "",
          ]),
        }}
      >
        {renderToast({
          key: toast.key,
          title: toast.content.title,
          variant,
          ...(toast.content.actionLabel
            ? {
                actionLabel: toast.content.actionLabel,
                onAction: toast.content.onAction,
                shouldCloseOnAction: toast.content.shouldCloseOnAction,
              }
            : {}),
          close: () => state?.close(toast.key),
        })}
        {!single && (
          <Button
            className={`${p}-expand ${p}-shaped-expand`}
            style={skin.expandStyle}
            onPress={() => {
              toastRef.current?.focus();
              toggle();
            }}
          >
            <Text className={`${p}-title`}>{messages.showAll}</Text>
            <ChevronDown
              aria-hidden
              style={placement === "bottom" ? { rotate: "180deg" } : undefined}
            />
          </Button>
        )}
      </RACToast>
    );
  return (
    <RACToast
      ref={toastRef}
      toast={toast}
      className={p}
      data-variant={variant}
      style={{
        ...skin.boxStyle?.(variant),
        zIndex: count - index - 1,
        ...viewTransition(toast.key, [
          p,
          isMain ? "" : `${p}-bg`,
          `${p}-${placement}`,
          align === "end" ? `${p}-end` : "",
        ]),
      }}
    >
      <div
        role="presentation"
        className={`${p}-body`}
        data-single={single || undefined}
      >
        <RACToastContent
          className={`${p}-content${isMain ? ` ${p}-vt-content` : ""}`}
        >
          {Icon && (
            <span className={`${p}-icon`} aria-hidden>
              <Icon style={skin.iconStyle} />
            </span>
          )}
          <Text slot="title" className={`${p}-title`}>
            {toast.content.title}
          </Text>
        </RACToastContent>
        {!single && (
          <Button
            className={`${p}-expand ${p}-vt-expand`}
            style={skin.expandStyle}
            onPress={() => {
              // (S2: this button goes away when pressed — focus moves to the toast.)
              toastRef.current?.focus();
              toggle();
            }}
          >
            <Text className={`${p}-title`}>{messages.showAll}</Text>
            <ChevronDown
              aria-hidden
              style={placement === "bottom" ? { rotate: "180deg" } : undefined}
            />
          </Button>
        )}
        {toast.content.actionLabel && (
          // S2 `<Button variant="secondary" fillStyle="fill" staticColor="white">` — the skin's sheet
          // paints it (the app: the document Button's generated sheet, as a Button node with those props).
          <Button
            className={[
              skin.action.className,
              `${p}-action`,
              isMain ? `${p}-vt-action` : "",
            ]
              .filter(Boolean)
              .join(" ")}
            {...skin.action.data}
            onPress={() => {
              toast.content.onAction?.();
              if (toast.content.shouldCloseOnAction) state?.close(toast.key);
            }}
          >
            {toast.content.actionLabel}
          </Button>
        )}
      </div>
      <Button
        slot="close"
        aria-label={messages.dismiss}
        className={`${p}-close${isMain ? ` ${p}-vt-close` : ""}`}
        style={skin.closeStyle}
      >
        <X aria-hidden />
      </Button>
    </RACToast>
  );
}

/** S2's per-toast `viewTransitionName` · `viewTransitionClass` (React has no typed key for the class). */
function viewTransition(name: string, classes: string[]): CSSProperties {
  return {
    viewTransitionName: CSS_ESCAPE(name),
    viewTransitionClass: classes.filter(Boolean).join(" "),
  } as CSSProperties;
}
/** (A toast key is a generated id — escaped for a CSS identifier, S2 `CSS.escape`.) */
const CSS_ESCAPE = (value: string) =>
  typeof CSS !== "undefined" && CSS.escape
    ? CSS.escape(value)
    : value.replace(/[^\w-]/g, "_");

/** The toast's place in the visible list (0 = the newest, on top). */
function useIndexOf(toast: QueuedToast<ToastValue>): number {
  const state = useContext(RACToastStateContext);
  return state ? state.visibleToasts.indexOf(toast) : 0;
}
