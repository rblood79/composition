import {
  cloneElement,
  createContext,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { mergeProps } from "react-aria/mergeProps";
import { DismissButton, Overlay } from "react-aria/Overlay";
import { useOverlay } from "react-aria/useOverlay";
import { useOverlayPosition } from "react-aria/useOverlayPosition";
import { tokenFieldPositionToDOMRange } from "react-aria/useTokenField";
import { Autocomplete, useFilter } from "react-aria-components/Autocomplete";
import { useLocale } from "react-aria-components/I18nProvider";
import { Menu, MenuItem } from "react-aria-components/Menu";
import { Text } from "react-aria-components/Text";
import type { TokenFieldProps } from "react-aria-components/TokenField";
import type { TokenFieldValue } from "react-stately/useTokenFieldState";
import { useComponentStrings } from "../../i18n/componentStrings";

export const CatalogTokenSuggestionInputContext = createContext<
  ((input: HTMLDivElement | null) => void) | null
>(null);

interface EditableCaret {
  readonly index: number;
  readonly offset: number;
  readonly text: string;
}

function readEditableCaret(input: HTMLDivElement): EditableCaret | null {
  const selection = input.ownerDocument.getSelection();
  const node = selection?.anchorNode;
  if (
    !selection?.isCollapsed ||
    !node ||
    node.parentNode !== input ||
    node.nodeType !== Node.TEXT_NODE
  )
    return null;
  return {
    index: Array.prototype.indexOf.call(input.childNodes, node) as number,
    offset: selection.anchorOffset,
    text: node.nodeValue ?? "",
  };
}

function sameCaret(a: EditableCaret | null, b: EditableCaret | null): boolean {
  return (
    a === b ||
    Boolean(
      a &&
      b &&
      a.index === b.index &&
      a.offset === b.offset &&
      a.text === b.text,
    )
  );
}

function triggerRange(field: TokenFieldValue, caret: EditableCaret) {
  const segment = field.segments[caret.index];
  if (segment?.type !== "text" || segment.text !== caret.text) return;
  const before = segment.text.slice(0, caret.offset);
  const match = /(?:^|[\s\u200B])([@#])([^\s\u200B@#]*)$/u.exec(before);
  if (!match) return;
  const mark = match[1] as "@" | "#";
  const query = match[2]!;
  const after = segment.text.slice(caret.offset);
  const tail = /^[^\s\u200B@#]*/u.exec(after)![0];
  return {
    caret,
    mark,
    query,
    start: { index: caret.index, offset: caret.offset - query.length - 1 },
    end: { index: caret.index, offset: caret.offset + tail.length },
    needsSpace: !/^[\s\u200B]/u.test(after.slice(tail.length)),
  };
}

function selectionMatches(input: HTMLDivElement, caret: EditableCaret) {
  if (!sameCaret(readEditableCaret(input), caret)) return false;
  const expected = tokenFieldPositionToDOMRange(input, caret);
  const selection = input.ownerDocument.getSelection()!;
  return (
    expected.startContainer === selection.anchorNode &&
    expected.startOffset === selection.anchorOffset
  );
}

export function CatalogTokenSuggestions({
  field,
  onChange,
  mentions,
  tags,
  children,
}: {
  field: TokenFieldValue;
  onChange: (next: TokenFieldValue) => void;
  mentions?: readonly string[];
  tags?: readonly string[];
  children: ReactElement<TokenFieldProps>;
}) {
  const t = useComponentStrings();
  const { direction } = useLocale();
  const { startsWith } = useFilter({ sensitivity: "base" });
  const inputRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [input, setInput] = useState<HTMLDivElement | null>(null);
  const registerInput = useCallback((node: HTMLDivElement | null) => {
    inputRef.current = node;
    setInput(node);
  }, []);
  const [focused, setFocused] = useState(false);
  const [composing, setComposing] = useState(false);
  const isComposing = useRef(false);
  const [caret, setCaret] = useState<EditableCaret | null>(null);
  const [dismissed, setDismissed] = useState<{
    field: TokenFieldValue;
    caret: EditableCaret | null;
  }>();
  const updateCaret = useCallback(() => {
    if (!input || isComposing.current) return;
    const next = readEditableCaret(input);
    setCaret((previous) => (sameCaret(previous, next) ? previous : next));
  }, [input]);
  useLayoutEffect(() => {
    if (!input) return;
    // Autocomplete dispatches synthetic focus events for its virtual cursor.
    // The contenteditable itself remains the browser's focused element.
    const focus = (event: FocusEvent) => {
      if (!event.isTrusted) return;
      setFocused(true);
      updateCaret();
    };
    const blur = (event: FocusEvent) => {
      if (event.isTrusted) setFocused(false);
    };
    const start = () => {
      isComposing.current = true;
      setComposing(true);
    };
    const end = () => {
      isComposing.current = false;
      setComposing(false);
      updateCaret();
    };
    input.ownerDocument.addEventListener("selectionchange", updateCaret);
    input.addEventListener("focus", focus);
    input.addEventListener("blur", blur);
    input.addEventListener("compositionstart", start, true);
    input.addEventListener("compositionend", end, true);
    setFocused(input.ownerDocument.activeElement === input);
    return () => {
      input.ownerDocument.removeEventListener("selectionchange", updateCaret);
      input.removeEventListener("focus", focus);
      input.removeEventListener("blur", blur);
      input.removeEventListener("compositionstart", start, true);
      input.removeEventListener("compositionend", end, true);
      isComposing.current = false;
    };
  }, [input, updateCaret]);
  // RAC may suppress its own selectionchange after a programmatic caret move.
  // Compare the browser selection with the field value before showing candidates.
  useLayoutEffect(updateCaret, [field, updateCaret]);

  const wasDismissed =
    dismissed?.field === field && sameCaret(dismissed.caret, caret);
  const range =
    focused && !composing && caret && !wasDismissed
      ? triggerRange(field, caret)
      : undefined;
  const suggestions = new Set<string>();
  if (range) {
    const choices = range.mark === "@" ? mentions : tags;
    for (const choice of choices ?? []) {
      const label = choice.trim().replace(/^[@#]/u, "");
      if (label && !/[\s\u200B@#]/u.test(label)) suggestions.add(label);
    }
  }
  const mark = range?.mark ?? "";
  const filter = (label: string, query: string) =>
    startsWith(label.slice(1), query);
  const hasMatches = [...suggestions].some((label) =>
    filter(mark + label, range?.query ?? ""),
  );
  const dismiss = () => setDismissed({ field, caret });
  // The trigger keeps DOM focus while RAC moves virtual focus through the menu.
  // Positioning stays separate from dismissal: RAC may scroll to reveal the caret.
  const { overlayProps } = useOverlay(
    {
      isOpen: hasMatches,
      isKeyboardDismissDisabled: !hasMatches,
      onClose: dismiss,
    },
    menuRef,
  );
  const { overlayProps: positionProps, placement } = useOverlayPosition({
    targetRef: inputRef,
    overlayRef: menuRef,
    isOpen: hasMatches,
    placement: "bottom start",
    offset: 8,
  });

  return (
    <CatalogTokenSuggestionInputContext.Provider value={registerInput}>
      <Autocomplete inputValue={range?.query ?? ""} filter={filter}>
        {cloneElement(
          children,
          mergeProps(children.props, { onKeyDown: overlayProps.onKeyDown }),
        )}
        {hasMatches && (
          <Overlay>
            <div
              {...mergeProps(positionProps, overlayProps)}
              ref={menuRef}
              className="react-aria-Popover"
              data-size="M"
              data-placement={placement}
              dir={direction}
            >
              <Menu
                aria-label={t("tokenSuggestions")}
                onClose={dismiss}
                onAction={(key) => {
                  if (
                    !range ||
                    !input ||
                    isComposing.current ||
                    !suggestions.has(String(key)) ||
                    !filter(mark + key, range.query)
                  )
                    return;
                  if (!selectionMatches(input, range.caret)) return;
                  onChange(
                    field.replaceRangeWithSegments(range.start, range.end, [
                      { type: "token", text: range.mark + key },
                      ...(range.needsSpace
                        ? [{ type: "text" as const, text: " " }]
                        : []),
                    ]),
                  );
                }}
              >
                {[...suggestions].map((label) => (
                  <MenuItem key={label} id={label} textValue={mark + label}>
                    <Text slot="label">{mark + label}</Text>
                  </MenuItem>
                ))}
              </Menu>
              <DismissButton onDismiss={dismiss} />
            </div>
          </Overlay>
        )}
      </Autocomplete>
    </CatalogTokenSuggestionInputContext.Provider>
  );
}
