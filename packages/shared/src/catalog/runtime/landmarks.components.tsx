import {
  cloneElement,
  createElement,
  type CSSProperties,
  type ReactElement,
  type Ref,
} from "react";
import { Link, useLocale } from "react-aria-components";
import { mergeRefs } from "react-aria/mergeRefs";
import { useObjectRef } from "react-aria/useObjectRef";
import { useLandmark } from "react-aria/useLandmark";
import type { CatalogLandmark } from "./landmarks";
import type { Forwarded } from "./forwarded";

/**
 * ADR-340 Decision 7 — the D1 exception for a layout's regions (`ssot-d1-exceptions.md`): a landmark
 * slot takes `useLandmark`'s `role` · name · `tabIndex` (F6 · Shift+F6 move between them), and the
 * page's first focus is a link to the main one. Nothing else here writes ARIA or moves focus.
 */
export function CatalogLandmarkElement({
  landmark,
  element,
}: {
  landmark: CatalogLandmark;
  element: ReactElement;
}): ReactElement {
  const props = element.props as { ref?: Ref<HTMLElement> };
  const ref = useObjectRef<HTMLElement>(null);
  const { landmarkProps } = useLandmark(
    {
      role: landmark.role,
      ...(landmark.label ? { "aria-label": landmark.label } : {}),
    },
    ref,
  );
  return cloneElement(element as ReactElement<Record<string, unknown>>, {
    role: landmarkProps.role,
    tabIndex: landmarkProps.tabIndex,
    ...(landmark.label ? { "aria-label": landmark.label } : {}),
    ref: props.ref ? mergeRefs(ref, props.ref) : ref,
  });
}

const SKIP_TEXT = { ko: "본문으로 건너뛰기", en: "Skip to main content" };

/** Off screen until focused (the first Tab of the page). */
const SKIP_HIDDEN: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};
const SKIP_SHOWN: CSSProperties = {
  position: "fixed",
  top: 8,
  left: 8,
  zIndex: 1000,
  padding: "8px 12px",
  borderRadius: "var(--radius-md)",
  background: "var(--bg)",
  color: "var(--fg)",
  boxShadow: "0 0 0 2px var(--focus-ring, var(--accent))",
};

export function CatalogSkipLink(): ReactElement {
  const { locale } = useLocale();
  // (A press, not a `#` href — a published page's route is the hash.)
  return createElement(
    Link,
    {
      className: "catalog-skip-link",
      // (`useLandmark`'s own "go to main" — Alt+F6; the package does not export its controller.)
      onPress: () => {
        document.body.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "F6",
            altKey: true,
            bubbles: true,
          }),
        );
      },
      style: ({ isFocused }) => (isFocused ? SKIP_SHOWN : SKIP_HIDDEN),
    } satisfies Forwarded<"Link">,
    SKIP_TEXT[locale.startsWith("ko") ? "ko" : "en"],
  );
}
