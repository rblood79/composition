import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type Ref,
} from "react";
import { useInteractOutside } from "react-aria/useInteractOutside";
import { Nav, type NavProps } from "../../components/Nav";
import { useNavigationMenuPanelPlacement } from "./navigationMenuViewportPlacement";

const ROOT = "[data-catalog-navigation-menu]";
const ITEM = "[data-catalog-navigation-item]";
const PANEL = ".react-aria-DisclosurePanel";
const TRIGGER = 'button[slot="trigger"]';
const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
const VIEWPORT_CONTENT = "data-catalog-navigation-viewport-content";
const VIEWPORT_ENTERING = "data-catalog-navigation-viewport-entering";
const PANEL_PAINT = [
  "backgroundColor",
  "backgroundImage",
  "backgroundSize",
  "backgroundPosition",
  "backgroundRepeat",
  "backgroundOrigin",
  "backgroundClip",
  "backgroundBlendMode",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderTopStyle",
  "borderRightStyle",
  "borderBottomStyle",
  "borderLeftStyle",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomRightRadius",
  "borderBottomLeftRadius",
  "borderImageSource",
  "borderImageSlice",
  "borderImageWidth",
  "borderImageOutset",
  "borderImageRepeat",
  "boxShadow",
  "zIndex",
] as const;

function NavigationMenuViewport({
  open,
  placement,
}: {
  open: boolean;
  placement: ReturnType<typeof useNavigationMenuPanelPlacement>;
}) {
  const panel = placement?.panel ?? null;
  const [paint, setPaint] = useState<{
    panel: HTMLElement;
    properties: CSSProperties;
  } | null>(null);
  const [style, setStyle] = useState<CSSProperties>();

  useLayoutEffect(() => {
    if (!panel) return;
    const view = panel.ownerDocument.defaultView;
    if (!view) return;
    function updatePaint() {
      if (!panel || !view) return;
      // Suppression only affects paint. Authored widths and the RAC content
      // remain in their own box under the corresponding trigger.
      panel.removeAttribute(VIEWPORT_CONTENT);
      const computed = view.getComputedStyle(panel);
      const properties = Object.fromEntries(
        PANEL_PAINT.map((field) => [
          field,
          panel.style[field] || computed[field],
        ]),
      ) as CSSProperties;
      panel.setAttribute(VIEWPORT_CONTENT, "");
      setPaint((previous) =>
        previous?.panel === panel &&
        PANEL_PAINT.every(
          (field) => previous.properties[field] === properties[field],
        )
          ? previous
          : { panel, properties },
      );
    }
    updatePaint();
    panel.setAttribute(VIEWPORT_ENTERING, "");
    const observer = new view.MutationObserver(updatePaint);
    observer.observe(panel, { attributeFilter: ["style", "class"] });
    return () => {
      observer.disconnect();
      panel.removeAttribute(VIEWPORT_CONTENT);
      panel.removeAttribute(VIEWPORT_ENTERING);
    };
  }, [panel]);

  useLayoutEffect(() => {
    if (!open) {
      setStyle(undefined);
      return;
    }
    // Keep the single painted box visible during the active-to-active handoff.
    // Hiding it between the old and new measurement cancels the transition.
    const root = panel?.closest<HTMLElement>(ROOT);
    if (!root || !placement || paint?.panel !== panel) return;
    const anchor = root.getBoundingClientRect();
    const scaleX =
      root.offsetWidth > 0 ? anchor.width / root.offsetWidth || 1 : 1;
    const scaleY =
      root.offsetHeight > 0 ? anchor.height / root.offsetHeight || 1 : 1;
    const { box } = placement;
    setStyle({
      ...paint.properties,
      top: (box.top - anchor.top) / scaleY - root.clientTop + root.scrollTop,
      left:
        (box.left - anchor.left) / scaleX - root.clientLeft + root.scrollLeft,
      width: box.width / scaleX,
      height: box.height / scaleY,
    });
  }, [open, paint, panel, placement]);
  return (
    <div
      aria-hidden="true"
      data-catalog-navigation-viewport=""
      hidden={!open || !style}
      style={style}
    />
  );
}

interface NavigationMenuContextValue {
  active: string | null;
  closeChain: () => void;
  toggle: (id: string, expanded: boolean) => void;
  syncRuntime: (id: string, expanded: boolean) => void;
}

const MenuContext = createContext<NavigationMenuContextValue | null>(null);
const DisclosureContext = createContext<boolean | null>(null);

interface CatalogNavigationMenuProps extends NavProps {
  initialItem: string | null;
  itemIds: readonly string[];
  orientation: "horizontal" | "vertical";
  openOnHover: boolean;
  closeOnSelect: boolean;
  delay: number;
  closeDelay: number;
  panelAlign?: "start" | "center" | "end";
  panelAlignOffset?: number;
  collisionPadding?: number;
  onItemChange?: (previous: string | null, next: string | null) => void;
}

export function CatalogNavigationMenu({
  initialItem,
  itemIds,
  orientation,
  openOnHover,
  closeOnSelect,
  delay,
  closeDelay,
  panelAlign,
  panelAlignOffset,
  collisionPadding,
  onItemChange,
  children,
  style,
  ...props
}: CatalogNavigationMenuProps) {
  const parent = useContext(MenuContext);
  const containingPanelOpen = useContext(DisclosureContext);
  const nested = parent !== null && containingPanelOpen !== null;
  const ref = useRef<HTMLElement>(null);
  const [selected, setActive] = useState(initialItem);
  const currentItem = useRef(initialItem);
  const lastInitialItem = useRef(initialItem);
  const active =
    selected !== null && itemIds.includes(selected) ? selected : null;
  const placement = useNavigationMenuPanelPlacement(ref, active, {
    align: panelAlign,
    alignOffset: panelAlignOffset,
    padding: collisionPadding,
  });
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  const hoverOpened = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelTimer() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  function setItem(item: string | null, hovered = false) {
    cancelTimer();
    hoverOpened.current = hovered ? item : null;
    setPendingFocus(null);
    const previous = currentItem.current;
    if (hovered && item !== null && previous !== null && item !== previous) {
      // The previous panel is about to become inert. Keep keyboard focus in the
      // navigation when a pointer switches a panel that still contains it.
      const focused = ref.current?.ownerDocument.activeElement;
      if (focused && panelOf(previous)?.contains(focused))
        triggerOf(item)?.focus();
    }
    currentItem.current = item;
    setActive(item);
    if (previous !== item) onItemChange?.(previous, item);
  }

  function closeChain() {
    setItem(null);
    if (nested) parent.closeChain();
  }

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    if (lastInitialItem.current === initialItem) return;
    lastInitialItem.current = initialItem;
    currentItem.current = initialItem;
    setActive(initialItem);
  }, [initialItem]);
  useEffect(() => {
    if (!nested || containingPanelOpen) return;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    hoverOpened.current = null;
    const previous = currentItem.current;
    currentItem.current = null;
    setActive(null);
    if (previous !== null) onItemChange?.(previous, null);
  }, [nested, containingPanelOpen, onItemChange]);

  useInteractOutside({
    ref,
    isDisabled: active === null,
    onInteractOutside: () => setItem(null),
  });

  function ownedElements(selector: string): HTMLElement[] {
    const root = ref.current;
    if (!root) return [];
    return [...root.querySelectorAll<HTMLElement>(selector)].filter(
      (element) => element.closest(ROOT) === root,
    );
  }

  function itemOf(element: Element): string | null {
    return (
      element.closest<HTMLElement>(ITEM)?.dataset.catalogNavigationItem ?? null
    );
  }

  function focusable(element: HTMLElement) {
    return (
      !element.closest('[hidden], [aria-hidden="true"], [inert]') &&
      !element.matches('[disabled], [aria-disabled="true"]')
    );
  }

  function triggerOf(item: string) {
    return ownedElements(TRIGGER).find((trigger) => itemOf(trigger) === item);
  }

  function ownPanelOf(element: Element) {
    const panel = element.closest<HTMLElement>(PANEL);
    return panel?.closest(ROOT) === ref.current ? panel : null;
  }

  function panelOf(item: string) {
    return ownedElements(PANEL).find((panel) => itemOf(panel) === item);
  }

  function panelFocusables(item: string) {
    const panel = panelOf(item);
    return [...(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter(
      (element) => element.closest(PANEL) === panel && focusable(element),
    );
  }

  useLayoutEffect(() => {
    if (pendingFocus === null || active !== pendingFocus) return;
    panelFocusables(pendingFocus)[0]?.focus();
    setPendingFocus(null);
  });

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || !(event.target instanceof HTMLElement))
      return;
    const from = event.target.closest<HTMLElement>(FOCUSABLE);
    if (!from) return;
    if (event.key === "Escape" && active !== null) {
      event.preventDefault();
      event.stopPropagation();
      triggerOf(active)?.focus();
      setItem(null);
      return;
    }
    if (from.closest(ROOT) !== ref.current) return;
    if (
      event.target.closest('input, textarea, select, [contenteditable="true"]')
    )
      return;
    const rtl =
      ref.current?.ownerDocument.defaultView?.getComputedStyle(ref.current)
        .direction === "rtl";
    const vertical = orientation === "vertical";
    const prev = vertical ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
    const next = vertical ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
    const openKey = vertical ? (rtl ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
    const key = event.key;
    const item = itemOf(from);
    const panel = ownPanelOf(from);
    if (!panel && from.matches(TRIGGER) && item && key === openKey) {
      event.preventDefault();
      if (active === item) panelFocusables(item)[0]?.focus();
      else {
        setItem(item);
        setPendingFocus(item);
      }
      return;
    }
    const links =
      panel && item
        ? panelFocusables(item)
        : ownedElements(`:is(${TRIGGER}, a[href])`).filter(
            (element) => focusable(element) && !ownPanelOf(element),
          );
    const previous = panel ? "ArrowUp" : prev;
    const following = panel ? "ArrowDown" : next;
    if (
      key !== previous &&
      key !== following &&
      key !== "Home" &&
      key !== "End"
    )
      return;
    const index = links.indexOf(from);
    if (index < 0) return;
    event.preventDefault();
    const destination =
      key === "Home"
        ? 0
        : key === "End"
          ? links.length - 1
          : index + (key === following ? 1 : -1);
    links[destination]?.focus();
  }

  return (
    <MenuContext.Provider
      value={{
        active,
        closeChain,
        toggle: (id, expanded) => {
          if (!expanded && hoverOpened.current === id) {
            hoverOpened.current = null;
            return;
          }
          setItem(expanded ? id : null);
        },
        syncRuntime: (id, expanded) => {
          if (expanded && itemIds.includes(id) && currentItem.current !== id)
            setItem(id);
          else if (!expanded && currentItem.current === id) setItem(null);
        },
      }}
    >
      <Nav
        {...props}
        style={(values) => {
          const authored = typeof style === "function" ? style(values) : style;
          return authored?.position && authored.position !== "static"
            ? authored
            : { ...authored, position: "relative" };
        }}
        ref={ref}
        render={
          nested
            ? ({
                "aria-label": _label,
                "aria-labelledby": _labelledBy,
                ref: elementRef,
                ...attributes
              }) => (
                <div {...attributes} ref={elementRef as Ref<HTMLDivElement>} />
              )
            : undefined
        }
        data-catalog-navigation-menu=""
        data-orientation={orientation}
        data-nested={nested ? "true" : undefined}
        data-open={active === null ? undefined : "true"}
        onKeyDown={onKeyDown}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setItem(null);
        }}
        onPointerOver={(event) => {
          if (
            !openOnHover ||
            event.pointerType !== "mouse" ||
            !(event.target instanceof Element)
          )
            return;
          const trigger = event.target.closest<HTMLElement>(TRIGGER);
          if (
            !trigger ||
            trigger.closest(ROOT) !== ref.current ||
            !focusable(trigger)
          ) {
            const panel = event.target.closest(PANEL);
            if (panel && ref.current?.contains(panel)) cancelTimer();
            return;
          }
          if (
            event.relatedTarget instanceof Node &&
            trigger.contains(event.relatedTarget)
          )
            return;
          const item = itemOf(trigger);
          if (!item) return;
          cancelTimer();
          if (item === active) return;
          if (active !== null) setItem(item, true);
          else timer.current = setTimeout(() => setItem(item, true), delay);
        }}
        onPointerOut={(event) => {
          if (
            !openOnHover ||
            event.pointerType !== "mouse" ||
            !(event.target instanceof Element)
          )
            return;
          const trigger = event.target.closest(TRIGGER);
          const panel = ownPanelOf(event.target);
          if (trigger?.closest(ROOT) !== ref.current && !panel) return;
          const into = event.relatedTarget;
          if (into instanceof Element) {
            if (trigger?.contains(into) || panel?.contains(into)) return;
            const nextPanel = ownPanelOf(into);
            const nextTrigger = into.closest(TRIGGER);
            if (
              (nextPanel && itemOf(nextPanel) === active) ||
              (nextTrigger && itemOf(nextTrigger) === active)
            )
              return;
          }
          cancelTimer();
          if (
            active !== null &&
            !event.currentTarget.querySelector(`${PANEL} :focus`)
          ) {
            timer.current = setTimeout(() => setItem(null), closeDelay);
          }
        }}
        onPointerLeave={(event) => {
          if (!openOnHover || event.pointerType !== "mouse") return;
          cancelTimer();
          if (
            active !== null &&
            !event.currentTarget.querySelector(`${PANEL} :focus`)
          ) {
            timer.current = setTimeout(() => setItem(null), closeDelay);
          }
        }}
        onClickCapture={(event) => {
          if (!(event.target instanceof Element)) return;
          const link = event.target.closest<HTMLAnchorElement>("a[href]");
          if (
            !link ||
            link.closest(ROOT) !== ref.current ||
            event.button !== 0 ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            event.shiftKey ||
            !focusable(link)
          )
            return;
          const override = link.dataset.catalogCloseOnSelect;
          if (override === "true" || (override !== "false" && closeOnSelect))
            closeChain();
        }}
        children={(values) => (
          <>
            <NavigationMenuViewport
              open={active !== null}
              placement={placement}
            />
            {typeof children === "function" ? children(values) : children}
          </>
        )}
      />
    </MenuContext.Provider>
  );
}

export function CatalogNavigationDisclosure({
  item,
  requestedExpanded,
  render,
}: {
  item: string;
  requestedExpanded?: boolean;
  render: (open: boolean, onChange: (next: boolean) => void) => ReactElement;
}) {
  const menu = useContext(MenuContext);
  const currentMenu = useRef(menu);
  useLayoutEffect(() => {
    currentMenu.current = menu;
  }, [menu]);
  useLayoutEffect(() => {
    if (requestedExpanded !== undefined)
      currentMenu.current?.syncRuntime(item, requestedExpanded);
  }, [item, requestedExpanded]);
  const expanded = menu?.active === item;
  return (
    <DisclosureContext.Provider value={expanded}>
      {render(expanded, (next) => menu?.toggle(item, next))}
    </DisclosureContext.Provider>
  );
}
