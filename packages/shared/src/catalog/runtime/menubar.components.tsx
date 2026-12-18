import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { getFocusableTreeWalker } from "@react-aria/focus";
import { useInteractOutside } from "react-aria/useInteractOutside";
import { useLocale } from "react-aria-components/I18nProvider";
import { PopoverContext } from "react-aria-components/Popover";
import { RootMenuTriggerStateContext } from "react-aria-components/Menu";
import { useSlottedContext } from "react-aria-components/slots";
import {
  ActionButtonGroup,
  type ActionButtonGroupProps,
} from "../../components/ActionButtonGroup";
import {
  MenuTrigger,
  type MenuTriggerProps,
} from "../../components/MenuTrigger";

type MenuState = NonNullable<
  React.ContextType<typeof RootMenuTriggerStateContext>
>;
type Member = {
  id: string;
  button: HTMLElement;
  state: MenuState;
};

interface MenubarScope {
  openId: string | null;
  orientation: "horizontal" | "vertical";
  register(member: Member): () => void;
  change(id: string, open: boolean): void;
  inside(target: Element): boolean;
}

const MenubarContext = createContext<MenubarScope | null>(null);
const MenubarMemberContext = createContext<{
  bar: MenubarScope;
  id: string;
  owner: MenuState | null;
} | null>(null);
const POPUP = "[data-catalog-menubar-popup]";
const HOVER_DELAY = 120;

function disabled(button: HTMLElement): boolean {
  return button.matches(":disabled, [aria-disabled=true]");
}

/** ADR-349 D1 exception: only coordination between the bar's root menus. */
export function CatalogMenubar({
  orientation = "horizontal",
  isDisabled,
  loop = true,
  ...props
}: ActionButtonGroupProps & { loop?: boolean }) {
  const { direction, locale } = useLocale();
  const rootRef = useRef<HTMLDivElement>(null);
  const members = useRef(new Map<string, Member>());
  const lastFocused = useRef<string | null>(null);
  const active = useRef<string | null>(null);
  const hoverSession = useRef(false);
  const hoverOpened = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [openId, setOpenId] = useState<string | null>(null);

  const ordered = useCallback(
    () =>
      [...members.current.values()]
        .filter(
          ({ button }) => button.isConnected && !button.closest("[hidden]"),
        )
        .sort((left, right) =>
          left.button.compareDocumentPosition(right.button) &
          Node.DOCUMENT_POSITION_FOLLOWING
            ? -1
            : 1,
        ),
    [],
  );

  const syncTabStop = useCallback(() => {
    const entries = ordered();
    const tabbable = entries.filter(
      ({ button }) => !button.matches(":disabled"),
    );
    const remembered = tabbable.find(({ id }) => id === lastFocused.current);
    const entry = remembered ?? tabbable[0];
    for (const { id, button } of entries)
      button.tabIndex = id === entry?.id ? 0 : -1;
  }, [ordered]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    syncTabStop();
    const observer = new MutationObserver(syncTabStop);
    observer.observe(root, {
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "hidden"],
    });
    return () => observer.disconnect();
  }, [syncTabStop]);

  const register = useCallback(
    (member: Member) => {
      members.current.set(member.id, member);
      syncTabStop();
      return () => {
        if (members.current.get(member.id) !== member) return;
        members.current.delete(member.id);
        if (active.current === member.id) {
          active.current = null;
          hoverSession.current = false;
          hoverOpened.current = null;
          setOpenId(null);
        }
        syncTabStop();
      };
    },
    [syncTabStop],
  );

  const inside = useCallback((target: Element) => {
    const popup = target.closest<HTMLElement>(POPUP);
    if (popup && members.current.has(popup.dataset.catalogMenubarPopup ?? ""))
      return true;
    return rootRef.current?.contains(target) === true;
  }, []);

  const change = useCallback(
    (id: string, next: boolean) => {
      if (next) {
        if (isDisabled || active.current === id) return;
        const previous = active.current;
        active.current = id;
        hoverSession.current = true;
        if (previous) members.current.get(previous)?.state.close();
      } else {
        if (active.current !== id) return;
        active.current = null;
        hoverSession.current = false;
        hoverOpened.current = null;
      }
      setOpenId(active.current);
    },
    [isDisabled],
  );

  const cancelHover = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  useLayoutEffect(() => cancelHover, [cancelHover]);

  function focus(member: Member) {
    lastFocused.current = member.id;
    syncTabStop();
    member.button.focus({ preventScroll: true });
  }

  function open(member: Member, fromHover = false) {
    cancelHover();
    if (isDisabled || disabled(member.button)) return;
    if (active.current === member.id) return;
    focus(member);
    member.state.open("first");
    hoverOpened.current = fromHover ? member.id : null;
  }

  function close(keepHover = false) {
    cancelHover();
    const current = active.current && members.current.get(active.current);
    if (current) current.state.close();
    hoverSession.current = keepHover;
    hoverOpened.current = null;
  }

  useInteractOutside({
    ref: rootRef,
    isDisabled: openId === null,
    onInteractOutside(event) {
      if (event.target instanceof Element && !inside(event.target)) close();
    },
  });

  const memberFor = (target: EventTarget | null) =>
    target instanceof Element
      ? ordered().find(({ button }) => button.contains(target))
      : undefined;

  function moveFrom(member: Member, delta: number) {
    const all = ordered().filter(({ button }) => !button.matches(":disabled"));
    const index = all.findIndex(({ id }) => id === member.id);
    const next = index + delta;
    return loop ? all[(next + all.length) % all.length] : all[next];
  }

  function onKeyDownCapture(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.nativeEvent.isComposing
    )
      return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    // Nested Menubars own their capture handlers even if their DOM is inside this bar.
    const nearestBar = target.closest('[role="menubar"]');
    if (nearestBar && nearestBar !== rootRef.current) return;
    const trigger = memberFor(target);
    const current = active.current && members.current.get(active.current);
    const popup = target.closest<HTMLElement>(POPUP);
    const inPopup =
      !!current && popup?.dataset.catalogMenubarPopup === current.id;
    const member = trigger ?? (inPopup ? current || undefined : undefined);
    if (!member) return;
    const consume = () => {
      event.preventDefault();
      event.stopPropagation();
    };

    if (event.key === "Tab" && inPopup) {
      // Native Tab from a portal would use the end of the document as its starting point.
      const walker = getFocusableTreeWalker(member.button.ownerDocument.body, {
        tabbable: true,
        from: member.button,
        accept: (element) => !inside(element),
      });
      const next = event.shiftKey ? walker.previousNode() : walker.nextNode();
      if (next instanceof HTMLElement) {
        consume();
        next.focus();
      } else {
        focus(member);
        event.stopPropagation();
      }
      close();
      return;
    }

    if (isDisabled) {
      if (event.key !== "Tab") consume();
      return;
    }

    const rtl =
      (rootRef.current && getComputedStyle(rootRef.current).direction) ||
      direction;
    const forward = rtl === "rtl" ? "ArrowLeft" : "ArrowRight";
    const backward = rtl === "rtl" ? "ArrowRight" : "ArrowLeft";
    if (
      inPopup &&
      target.closest('[role="menu"]') !== popup.querySelector('[role="menu"]')
    )
      return;
    if (
      inPopup &&
      event.key === forward &&
      target.closest(
        '[role="menuitem"][aria-haspopup="menu"], [role="menuitemcheckbox"][aria-haspopup="menu"]',
      )
    )
      return;

    const previousKey = orientation === "vertical" ? "ArrowUp" : backward;
    const nextKey = orientation === "vertical" ? "ArrowDown" : forward;
    if (
      (!inPopup || orientation === "horizontal") &&
      (event.key === previousKey || event.key === nextKey)
    ) {
      consume();
      const next = moveFrom(member, event.key === nextKey ? 1 : -1);
      if (next && next.id !== member.id) {
        if (current && !disabled(next.button)) open(next);
        else {
          if (current) close();
          focus(next);
        }
      }
      return;
    }

    if (
      orientation === "vertical" &&
      event.key === (inPopup ? backward : forward)
    ) {
      consume();
      if (inPopup) {
        focus(member);
        close();
      } else open(member);
      return;
    }

    if (trigger && (event.key === "Home" || event.key === "End")) {
      consume();
      const list = ordered().filter(
        ({ button }) => !button.matches(":disabled"),
      );
      const item = event.key === "Home" ? list[0] : list.at(-1);
      if (item) focus(item);
      return;
    }
    if (
      trigger &&
      event.key.length === 1 &&
      event.key !== " " &&
      !event.shiftKey
    ) {
      const list = ordered().filter(
        ({ button }) => !button.matches(":disabled"),
      );
      const index = list.findIndex(({ id }) => id === trigger.id);
      const orderedMatches = [
        ...list.slice(index + 1),
        ...list.slice(0, index + 1),
      ];
      const next = orderedMatches.find(({ button }) => {
        const label =
          button.getAttribute("aria-label") || button.textContent || "";
        return label
          .trim()
          .toLocaleLowerCase(locale)
          .startsWith(event.key.toLocaleLowerCase(locale));
      });
      if (next) {
        consume();
        focus(next);
      }
    }
  }

  function onPointerOverCapture(event: PointerEvent<HTMLDivElement>) {
    if (!hoverSession.current || event.pointerType === "touch") return;
    const member = memberFor(event.target);
    if (!member || member.id === active.current) return;
    if (
      event.relatedTarget instanceof Node &&
      member.button.contains(event.relatedTarget)
    )
      return;
    cancelHover();
    timer.current = setTimeout(() => {
      if (disabled(member.button)) close(true);
      else open(member, true);
    }, HOVER_DELAY);
  }

  function onPointerOutCapture(event: PointerEvent<HTMLDivElement>) {
    const member = memberFor(event.target);
    if (
      member &&
      event.relatedTarget instanceof Node &&
      member.button.contains(event.relatedTarget)
    )
      return;
    cancelHover();
    if (
      active.current === null &&
      (!(event.relatedTarget instanceof Element) ||
        !inside(event.relatedTarget))
    )
      hoverSession.current = false;
  }

  return (
    <MenubarContext.Provider
      value={{ openId, orientation, register, change, inside }}
    >
      <ActionButtonGroup
        {...props}
        ref={rootRef}
        orientation={orientation}
        render={({
          onKeyDownCapture: _keys,
          onFocusCapture: _focus,
          onBlurCapture: _blur,
          ...domProps
        }) => (
          <div
            {...domProps}
            role="menubar"
            aria-disabled={isDisabled || undefined}
            onFocusCapture={(event) => {
              const member = memberFor(event.target);
              if (member) {
                lastFocused.current = member.id;
                syncTabStop();
              }
            }}
            onKeyDownCapture={onKeyDownCapture}
            onPointerOverCapture={onPointerOverCapture}
            onPointerOutCapture={onPointerOutCapture}
            onPointerDownCapture={(event) => {
              const member = memberFor(event.target);
              if (member && (isDisabled || hoverOpened.current === member.id)) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
            onClickCapture={(event) => {
              const member = memberFor(event.target);
              if (
                member &&
                (isDisabled ||
                  (event.detail !== 0 && hoverOpened.current === member.id))
              ) {
                hoverOpened.current = null;
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          />
        )}
      />
    </MenubarContext.Provider>
  );
}

function MemberBridge({
  bar,
  id,
  requestedOpen,
  children,
}: {
  bar: MenubarScope;
  id: string;
  requestedOpen?: boolean;
  children: React.ReactNode;
}) {
  const state = useContext(RootMenuTriggerStateContext);
  const anchor = useSlottedContext(PopoverContext)?.triggerRef;
  const { register } = bar;
  const currentState = useRef(state);
  useLayoutEffect(() => {
    currentState.current = state;
  }, [state]);
  useLayoutEffect(() => {
    const button = anchor?.current;
    if (!(button instanceof HTMLElement) || !currentState.current) return;
    const role = button.getAttribute("role");
    const tabIndex = button.getAttribute("tabindex");
    button.setAttribute("role", "menuitem");
    const unregister = register({
      id,
      button,
      get state() {
        return currentState.current!;
      },
    });
    return () => {
      unregister();
      if (role === null) button.removeAttribute("role");
      else button.setAttribute("role", role);
      if (tabIndex === null) button.removeAttribute("tabindex");
      else button.setAttribute("tabindex", tabIndex);
    };
  }, [anchor, id, register]);

  // ADR-280 page actions still write the trigger's runtime isOpen.
  useLayoutEffect(() => {
    const current = currentState.current;
    if (
      requestedOpen === undefined ||
      !current ||
      current.isOpen === requestedOpen
    )
      return;
    if (requestedOpen) current.open("first");
    else current.close();
  }, [requestedOpen]);

  return (
    <MenubarContext.Provider value={null}>
      <MenubarMemberContext.Provider value={{ bar, id, owner: state }}>
        {children}
      </MenubarMemberContext.Provider>
    </MenubarContext.Provider>
  );
}

export function CatalogMenubarMenuTrigger(props: MenuTriggerProps) {
  const bar = useContext(MenubarContext);
  return bar ? (
    <MenubarMenuTrigger {...props} bar={bar} />
  ) : (
    <MenuTrigger {...props} />
  );
}

function MenubarMenuTrigger({
  bar,
  ...props
}: MenuTriggerProps & { bar: MenubarScope }) {
  const id = useId();
  return (
    <MenuTrigger
      {...props}
      isOpen={bar.openId === id}
      defaultOpen={undefined}
      onOpenChange={(open) => {
        bar.change(id, open);
        props.onOpenChange?.(open);
      }}
    >
      <MemberBridge
        bar={bar}
        id={id}
        requestedOpen={props.isOpen ?? props.defaultOpen}
      >
        {props.children}
      </MemberBridge>
    </MenuTrigger>
  );
}

export function useCatalogMenubarPopover(trigger: string | undefined) {
  const member = useContext(MenubarMemberContext);
  const owner = useContext(RootMenuTriggerStateContext);
  if (trigger !== "MenuTrigger" || !member || member.owner !== owner) return;
  return {
    popupId: member.id,
    placement:
      member.bar.orientation === "vertical" ? ("end top" as const) : undefined,
    shouldCloseOnInteractOutside: (target: Element) =>
      !member.bar.inside(target),
  };
}
