import {
  cloneElement,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactElement,
  type Ref,
} from "react";
import { mergeProps } from "react-aria/mergeProps";
import { useFocusable } from "react-aria/useFocusable";
import { useObjectRef } from "react-aria/useObjectRef";

const EDGE_TOLERANCE = 1;
const TOP = 1;
const BOTTOM = 2;

interface ScrollAreaProps extends HTMLAttributes<HTMLElement> {
  element: ReactElement<
    HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> }
  >;
  followBottom: boolean;
  showScrollEdges: boolean;
  ref?: Ref<HTMLElement>;
}

function readScrollArea(node: HTMLElement) {
  const limit = Math.max(0, node.scrollHeight - node.clientHeight);
  const top = Math.min(Math.max(0, node.scrollTop), limit);
  return { top, limit };
}

export function CatalogScrollArea({
  element,
  followBottom,
  showScrollEdges,
  ref: outerRef,
  style,
  ...props
}: ScrollAreaProps) {
  const ref = useObjectRef(outerRef);
  const { focusableProps } = useFocusable({}, ref);
  const [edges, setEdges] = useState(0);

  useLayoutEffect(() => {
    const node = ref.current;
    const view = node?.ownerDocument.defaultView;
    if (!node || !view) return;
    let frame = 0;
    let previous = readScrollArea(node);

    const update = () => {
      frame = 0;
      let current = readScrollArea(node);
      if (
        followBottom &&
        previous.limit > EDGE_TOLERANCE &&
        previous.limit - previous.top <= EDGE_TOLERANCE &&
        current.limit > previous.limit
      ) {
        node.scrollTop = current.limit;
        current = readScrollArea(node);
      }
      previous = current;
      if (showScrollEdges)
        setEdges(
          (current.top > EDGE_TOLERANCE ? TOP : 0) |
            (current.limit - current.top > EDGE_TOLERANCE ? BOTTOM : 0),
        );
    };

    const schedule = () => {
      if (!frame) frame = view.requestAnimationFrame(update);
    };
    const resize =
      typeof view.ResizeObserver === "function"
        ? new view.ResizeObserver(schedule)
        : undefined;
    const observed = new Set<Element>();
    const observeChildren = () => {
      if (!resize) return;
      const current = new Set(node.children);
      for (const child of observed)
        if (!current.has(child)) resize.unobserve(child);
      for (const child of current)
        if (!observed.has(child)) resize.observe(child);
      observed.clear();
      for (const child of current) observed.add(child);
    };
    const mutation = new view.MutationObserver((records) => {
      if (
        records.some(
          (record) => record.target === node && record.type === "childList",
        )
      )
        observeChildren();
      // Changes to our own inline edge mask are outputs of the measurement.
      if (
        records.some(
          (record) => record.target !== node || record.type !== "attributes",
        )
      )
        schedule();
    });
    const scrolled = () => {
      const current = readScrollArea(node);
      if (current.limit === previous.limit) previous = current;
      else if (current.limit > previous.limit && current.top < previous.top)
        // A scroll away from the old end takes precedence over growth in the same frame.
        previous = { ...previous, top: current.top };
      schedule();
    };

    node.addEventListener("scroll", scrolled, { passive: true });
    node.addEventListener("load", schedule, true);
    view.addEventListener("resize", schedule);
    resize?.observe(node);
    observeChildren();
    mutation.observe(node, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden"],
    });
    update();

    return () => {
      node.removeEventListener("scroll", scrolled);
      node.removeEventListener("load", schedule, true);
      view.removeEventListener("resize", schedule);
      resize?.disconnect();
      mutation.disconnect();
      if (frame) view.cancelAnimationFrame(frame);
    };
  }, [ref, followBottom, showScrollEdges]);

  const top = (edges & TOP) !== 0;
  const bottom = (edges & BOTTOM) !== 0;
  const shade: CSSProperties | undefined =
    showScrollEdges && (top || bottom)
      ? {
          maskImage: `linear-gradient(to bottom, ${top ? "transparent" : "black"} 0, black min(8px, 10%), black max(calc(100% - 8px), 90%), ${bottom ? "transparent" : "black"} 100%)`,
        }
      : undefined;
  return cloneElement(element, {
    ...mergeProps(focusableProps, props),
    ref,
    style: { ...element.props.style, ...style, ...shade },
  });
}
