import {
  cloneElement,
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactElement,
  type ReactNode,
} from "react";
import { DEFAULT_SLOT } from "react-aria-components";
import { ButtonContext } from "react-aria-components/Button";
import { Group, type GroupProps } from "react-aria-components/Group";
import type { ProgressBarProps } from "react-aria-components/ProgressBar";
import { useFocusVisible, useLocale } from "react-aria";

import { Button, type ButtonProps } from "../../components/Button";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";

import type { carouselOptions } from "./carouselLayout";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { overScopeProps } from "./racSlotScope";
import {
  CAROUSEL_INDICATOR_SIZE,
  carouselIndicatorWidth,
  carouselPagePositions,
  carouselScrollProgress,
} from "./carouselIndicatorLayout";

const TRACK = ":scope > .react-aria-CarouselTrack";
type Options = ReturnType<typeof carouselOptions>;
type Position = { index: number; last: number };

const CarouselControls = createContext<{
  position: Position;
  ko: boolean;
  playing: boolean;
  showAutoplay: boolean;
  showIndicators: boolean;
  showProgress: boolean;
  progressValue: number;
  togglePlaying: () => void;
  selectPage: (index: number) => void;
} | null>(null);

export function CatalogCarouselProgress({
  element,
  ...rest
}: { element: ReactElement<ProgressBarProps> } & Record<string, unknown>) {
  const controls = useContext(CarouselControls);
  const props = overScopeProps(element, rest) as ProgressBarProps;
  if (!controls) return cloneElement(element, props);
  if (!controls.showProgress) return null;
  return cloneElement(element, {
    ...props,
    "aria-label":
      props["aria-label"] ??
      element.props["aria-label"] ??
      (controls.ko ? "슬라이드 진행률" : "Slide progress"),
    minValue: 0,
    maxValue: 100,
    value: controls.progressValue,
    valueLabel: undefined,
    isIndeterminate: false,
  });
}

function carouselCaption(caption: ReactNode, playing: boolean, ko: boolean) {
  return !playing && (caption === "Pause" || caption === "정지")
    ? ko
      ? "재생"
      : "Play"
    : caption;
}

export function CatalogCarouselAutoplayLabel({ text }: { text: ReactNode }) {
  const controls = useContext(CarouselControls);
  return controls ? carouselCaption(text, controls.playing, controls.ko) : text;
}

export function CatalogCarouselAutoplayButton({
  element: rendered,
  ...rest
}: { element: ReactElement } & Record<string, unknown>) {
  const element = rendered as ReactElement<ButtonProps>;
  const controls = useContext(CarouselControls);
  if (!controls) return cloneElement(element, overScopeProps(element, rest));
  if (!controls.showAutoplay) return null;
  const { ko, playing, togglePlaying } = controls;
  const props = {
    ...element.props,
    ...overScopeProps(element, rest),
  } as ButtonProps;
  const caption = element.props.children;
  return cloneElement(element, {
    ...props,
    type: "button",
    "aria-label":
      props["aria-label"] ??
      (playing
        ? ko
          ? "자동 재생 정지"
          : "Stop slide rotation"
        : ko
          ? "자동 재생 시작"
          : "Start slide rotation"),
    onPress: (event) => {
      togglePlaying();
      props.onPress?.(event);
    },
    children:
      typeof caption === "function"
        ? caption
        : carouselCaption(caption, playing, ko),
  });
}

export function CatalogCarouselPageButton({
  page,
  element: rendered,
  defaultVariant = false,
  defaultFillStyle = false,
  ...rest
}: {
  page: number;
  element: ReactElement;
  defaultVariant?: boolean;
  defaultFillStyle?: boolean;
} & Record<string, unknown>) {
  const element = rendered as ReactElement<ButtonProps>;
  const controls = useContext(CarouselControls);
  if (!controls) return cloneElement(element, overScopeProps(element, rest));
  if (!controls.showIndicators || page > controls.position.last + 1)
    return null;
  const current = controls.position.index + 1 === page;
  const props = {
    ...element.props,
    ...overScopeProps(element, rest),
  } as ButtonProps;
  return cloneElement(element, {
    ...props,
    type: "button",
    ...(defaultVariant ? { variant: current ? "accent" : "secondary" } : {}),
    ...(defaultFillStyle ? { fillStyle: current ? "fill" : "outline" } : {}),
    "aria-current": current ? "page" : undefined,
    "aria-label":
      props["aria-label"] ?? (controls.ko ? `${page}페이지` : `Page ${page}`),
    onPress: (event) => {
      controls.selectPage(page - 1);
      props.onPress?.(event);
    },
  });
}

export function CatalogCarouselIndicators({
  element,
  fallback = false,
  ...rest
}: { element: ReactElement<GroupProps>; fallback?: boolean } & Record<
  string,
  unknown
>) {
  const controls = useContext(CarouselControls);
  if (!controls) return cloneElement(element, overScopeProps(element, rest));
  if (!controls.showIndicators) return null;
  const props = overScopeProps(element, rest);
  return cloneElement(
    element,
    {
      ...props,
      "aria-label":
        (typeof rest["aria-label"] === "string"
          ? rest["aria-label"]
          : undefined) ?? (controls.ko ? "캐러셀 페이지" : "Carousel pages"),
    },
    ...(fallback
      ? Array.from({ length: controls.position.last + 1 }, (_, index) => (
          <CatalogCarouselPageButton
            key={index}
            page={index + 1}
            defaultVariant
            defaultFillStyle
            element={
              <Button
                size={CAROUSEL_INDICATOR_SIZE}
                style={{ width: carouselIndicatorWidth(index + 1) }}
              >
                {index + 1}
              </Button>
            }
          />
        ))
      : []),
  );
}

function carouselPositions(track: HTMLElement, options: Options) {
  const vertical = options.orientation === "vertical";
  const rtl = !vertical && getComputedStyle(track).direction === "rtl";
  const bounds = track.getBoundingClientRect();
  const viewportStart = vertical
    ? bounds.top + track.clientTop
    : bounds.left + track.clientLeft;
  const viewportLength = vertical ? track.clientHeight : track.clientWidth;
  const length =
    (vertical ? track.scrollHeight : track.scrollWidth) - viewportLength;
  const current =
    (vertical ? track.scrollTop : track.scrollLeft) * (rtl ? -1 : 1);
  const slides = Array.from(track.children, (element) => {
    const box = element.getBoundingClientRect();
    const start = vertical
      ? box.top - viewportStart
      : rtl
        ? viewportStart + viewportLength - box.right
        : box.left - viewportStart;
    return {
      start: current + start,
      length: vertical ? box.height : box.width,
    };
  });
  const { positions, pageStarts } = carouselPagePositions(
    slides,
    viewportLength,
    length,
    options,
  );
  let nearest = 0;
  for (let index = 1; index < positions.length; index += 1) {
    if (
      Math.abs(positions[index]! - current) <
      Math.abs(positions[nearest]! - current)
    )
      nearest = index;
  }
  return {
    positions,
    pageStarts,
    nearest,
    current,
    axis: vertical ? ("top" as const) : ("left" as const),
    sign: rtl ? -1 : 1,
  };
}

type Drag = {
  pointerId: number;
  start: number;
  scroll: number;
  page: number;
  moved: boolean;
};

export function CatalogCarousel({
  authoredControls,
  root,
  ownerId,
  parts,
  options,
  ...hostProps
}: ComponentPropsWithoutRef<"div"> & {
  authoredControls: { autoplay: boolean; indicators: boolean };
  root: CatalogCompositionRoot;
  ownerId: string;
  options: Options;
  parts: readonly { id: string; isTrack: boolean; element: ReactNode }[];
}) {
  const host = useRef<HTMLDivElement>(null);
  const scrollport = useRef<HTMLElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const [position, setPosition] = useState<Position>({ index: 0, last: 0 });
  const [progressValue, setProgressValue] = useState(0);
  const [playingOverride, setPlaying] = useState<boolean | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const playing = options.defaultPlaying && (playingOverride ?? !reducedMotion);
  const initialized = useRef<{
    node: HTMLElement;
    page: number;
    axis: Options["orientation"];
  } | null>(null);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(true);
  const { locale } = useLocale();
  const { isFocusVisible } = useFocusVisible();
  const ko = locale.startsWith("ko");

  const go = useCallback(
    function go(
      index: number,
      measured = scrollport.current &&
        carouselPositions(scrollport.current, options),
      behavior: ScrollBehavior = reducedMotion ? "instant" : "smooth",
    ) {
      const track = scrollport.current;
      if (!track || !measured || !measured.positions.length) return;
      const size = measured.positions.length;
      const destination = options.loop
        ? (index + size) % size
        : Math.max(0, Math.min(size - 1, index));
      track.scrollTo({
        [measured.axis]: measured.positions[destination]! * measured.sign,
        behavior,
      });
    },
    [options, reducedMotion],
  );

  const move = useCallback(
    function move(direction: -1 | 1, manual: boolean) {
      const track = scrollport.current;
      if (!track || options.disabled) return;
      if (manual) setPlaying(false);
      const measured = carouselPositions(track, options);
      const last = measured.positions.length - 1;
      if (!manual && last > 0 && measured.nearest === last) go(0, measured);
      else go(measured.nearest + direction, measured);
    },
    [go, options],
  );

  useEffect(() => {
    if (
      !options.defaultPlaying ||
      typeof IntersectionObserver === "undefined" ||
      !host.current
    )
      return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry?.isIntersecting ?? false),
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [options.defaultPlaying]);

  useEffect(() => {
    if (
      !playing ||
      hovered ||
      !visible ||
      options.disabled ||
      position.last === 0
    )
      return;
    const timer = window.setInterval(() => {
      if (!document.hidden) move(1, false);
    }, options.interval);
    return () => window.clearInterval(timer);
  }, [playing, hovered, visible, options, position.last, move]);

  useLayoutEffect(() => {
    const element = host.current!;
    let viewport: HTMLElement | null = null;
    const slideStyles = new Map<HTMLElement, [string, string]>();
    let trackStyles: [string, string, string | null] = ["", "", null];
    const vertical = options.orientation === "vertical";
    let progress = 0;
    let progressTimer: number | undefined;

    function announceProgress() {
      window.clearTimeout(progressTimer);
      if (options.showProgress) setProgressValue(Math.round(progress * 100));
    }

    const update = (settled = true) => {
      const result =
        viewport && !options.disabled && carouselPositions(viewport, options);
      if (
        settled &&
        ((options.showIndicators && authoredControls.indicators) ||
          options.showProgress) &&
        viewport
      )
        root.setCarouselPageCount(
          ownerId,
          result ? result.positions.length : 0,
          "dom",
          options.showProgress && result ? result.positions : undefined,
        );
      const next = {
        index: result ? result.nearest : 0,
        last: result ? Math.max(0, result.positions.length - 1) : 0,
      };
      setPosition((previous) =>
        previous.index === next.index && previous.last === next.last
          ? previous
          : next,
      );
      let offset = result ? result.current : 0;
      if (
        viewport &&
        result &&
        result.positions.length &&
        (initialized.current?.node !== viewport ||
          initialized.current.page !== options.defaultPage ||
          initialized.current.axis !== options.orientation)
      ) {
        initialized.current = {
          node: viewport,
          page: options.defaultPage,
          axis: options.orientation,
        };
        const destination = Math.min(options.defaultPage - 1, next.last);
        go(destination, result, "instant");
        offset = result.positions[destination]!;
      }
      progress = result ? carouselScrollProgress(result.positions, offset) : 0;
      // The fill follows the native offset without a per-frame React update.
      const cssProgress = String(progress);
      if (element.style.getPropertyValue("--carousel-progress") !== cssProgress)
        element.style.setProperty("--carousel-progress", cssProgress);
      if (settled) announceProgress();
    };

    function onScroll() {
      update(false);
      if (!options.showProgress) return;
      window.clearTimeout(progressTimer);
      progressTimer = window.setTimeout(announceProgress, 150);
    }

    const resize =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => {
            if (options.autoSlidesPerPage) updateSnap();
            update();
          });
    const slides = new MutationObserver(() => {
      observeSlides();
      update();
    });

    function restoreSlide(slide: HTMLElement, style: [string, string]) {
      slide.style.scrollSnapAlign = style[0];
      slide.style.scrollSnapStop = style[1];
    }

    function observeSlides() {
      resize?.disconnect();
      if (!viewport) return;
      resize?.observe(viewport);
      for (const [slide, style] of slideStyles) {
        if (slide.parentElement !== viewport) {
          restoreSlide(slide, style);
          slideStyles.delete(slide);
        }
      }
      [...viewport.children].forEach((slide) => {
        if (!(slide instanceof HTMLElement)) return;
        if (!slideStyles.has(slide))
          slideStyles.set(slide, [
            slide.style.scrollSnapAlign,
            slide.style.scrollSnapStop,
          ]);
        resize?.observe(slide);
      });
      updateSnap();
    }

    function updateSnap() {
      if (!viewport) return;
      const starts = carouselPositions(viewport, options).pageStarts;
      [...viewport.children].forEach((slide, index) => {
        if (!(slide instanceof HTMLElement)) return;
        const align =
          options.disabled || options.dragFree || !starts.has(index)
            ? "none"
            : options.align;
        if (slide.style.scrollSnapAlign !== align)
          slide.style.scrollSnapAlign = align;
        const stop = options.skipSnaps ? "normal" : "always";
        if (slide.style.scrollSnapStop !== stop)
          slide.style.scrollSnapStop = stop;
      });
    }

    function disconnectTrack() {
      viewport?.removeEventListener("scroll", onScroll);
      viewport?.removeEventListener("scrollend", announceProgress);
      window.clearTimeout(progressTimer);
      if (viewport) {
        viewport.style.scrollSnapType = trackStyles[0];
        viewport.style.overflow = trackStyles[1];
        if (trackStyles[2] === null) viewport.removeAttribute("tabindex");
        else viewport.setAttribute("tabindex", trackStyles[2]);
      }
      for (const [slide, style] of slideStyles) restoreSlide(slide, style);
      slideStyles.clear();
      slides.disconnect();
    }

    function syncTrack() {
      const next = element.querySelector<HTMLElement>(TRACK);
      if (viewport !== next) {
        disconnectTrack();
        viewport = next;
        scrollport.current = viewport;
        if (viewport) {
          trackStyles = [
            viewport.style.scrollSnapType,
            viewport.style.overflow,
            viewport.getAttribute("tabindex"),
          ];
          viewport.style.scrollSnapType =
            options.disabled || options.dragFree
              ? "none"
              : vertical
                ? "y mandatory"
                : "x mandatory";
          if (!options.drag && !options.disabled)
            viewport.style.overflow = "hidden";
          if (!options.disabled) viewport.tabIndex = 0;
          viewport.addEventListener("scroll", onScroll, { passive: true });
          if (options.showProgress)
            viewport.addEventListener("scrollend", announceProgress);
          slides.observe(viewport, { childList: true });
        }
      }
      observeSlides();
      update();
    }

    const structure = new MutationObserver(syncTrack);
    structure.observe(element, { childList: true });
    syncTrack();
    return () => {
      disconnectTrack();
      structure.disconnect();
      resize?.disconnect();
    };
  }, [go, options, authoredControls.indicators, root, ownerId]);

  useEffect(
    () => () => root.releaseCarouselDomMeasurement(ownerId),
    [root, ownerId],
  );

  const buttons = {
    slots: {
      [DEFAULT_SLOT]: {},
      "carousel-autoplay": {},
      previous: {
        type: "button" as const,
        isDisabled:
          options.disabled ||
          position.last === 0 ||
          (!options.loop && position.index === 0),
        style: options.disabled ? { display: "none" } : undefined,
        onPress: () => move(-1, true),
      },
      next: {
        type: "button" as const,
        isDisabled:
          options.disabled ||
          position.last === 0 ||
          (!options.loop && position.index === position.last),
        style: options.disabled ? { display: "none" } : undefined,
        onPress: () => move(1, true),
      },
    },
  };

  function pointerCoordinate(event: { clientX: number; clientY: number }) {
    return options.orientation === "vertical" ? event.clientY : event.clientX;
  }

  return (
    <div
      {...hostProps}
      ref={host}
      {...(!options.disabled && {
        role: "region",
        "aria-roledescription": ko ? "캐러셀" : "carousel",
        "aria-label": hostProps["aria-label"] ?? (ko ? "슬라이드" : "Slides"),
      })}
      data-orientation={options.orientation}
      onFocusCapture={() => {
        if (isFocusVisible) setPlaying(false);
      }}
      onWheel={(event) => {
        if (
          event.target instanceof Node &&
          scrollport.current?.contains(event.target)
        )
          setPlaying(false);
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onKeyDown={(event) => {
        if (event.target !== scrollport.current || options.disabled) return;
        const vertical = options.orientation === "vertical";
        const rtl = getComputedStyle(scrollport.current).direction === "rtl";
        const previous = vertical
          ? "ArrowUp"
          : rtl
            ? "ArrowRight"
            : "ArrowLeft";
        const next = vertical ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
        if (event.key === previous || event.key === next) {
          event.preventDefault();
          move(event.key === previous ? -1 : 1, true);
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          setPlaying(false);
          go(event.key === "Home" ? 0 : position.last);
        }
      }}
      onPointerDown={(event) => {
        const track = scrollport.current;
        if (
          !track ||
          options.disabled ||
          !options.drag ||
          event.pointerType === "touch" ||
          event.button !== 0 ||
          !(event.target instanceof Element) ||
          !track.contains(event.target) ||
          event.target.closest(
            "a,button,input,textarea,select,[contenteditable=true]",
          )
        )
          return;
        const measured = carouselPositions(track, options);
        if (!measured.positions.length) return;
        drag.current = {
          pointerId: event.pointerId,
          start: pointerCoordinate(event),
          scroll: measured.current * measured.sign,
          page: measured.nearest,
          moved: false,
        };
        track.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={(event) => {
        const track = scrollport.current;
        const gesture = drag.current;
        if (!track || !gesture || gesture.pointerId !== event.pointerId) return;
        const offset = pointerCoordinate(event) - gesture.start;
        if (!gesture.moved && Math.abs(offset) < 5) return;
        if (!gesture.moved) {
          gesture.moved = true;
          track.style.scrollSnapType = "none";
          setPlaying(false);
        }
        event.preventDefault();
        if (options.orientation === "vertical")
          track.scrollTop = gesture.scroll - offset;
        else track.scrollLeft = gesture.scroll - offset;
      }}
      onLostPointerCapture={(event) => {
        const track = scrollport.current;
        const gesture = drag.current;
        if (!track || !gesture || gesture.pointerId !== event.pointerId) return;
        drag.current = null;
        if (!gesture.moved || options.dragFree) return;
        const measured = carouselPositions(track, options);
        track.style.scrollSnapType =
          options.orientation === "vertical" ? "y mandatory" : "x mandatory";
        go(
          options.skipSnaps
            ? measured.nearest
            : Math.max(
                gesture.page - 1,
                Math.min(gesture.page + 1, measured.nearest),
              ),
          measured,
        );
      }}
    >
      <CarouselControls.Provider
        value={{
          position,
          ko,
          playing,
          showAutoplay:
            options.defaultPlaying && !options.disabled && position.last > 0,
          showIndicators:
            options.showIndicators && !options.disabled && position.last > 0,
          showProgress: options.showProgress && !options.disabled,
          progressValue,
          togglePlaying: () => setPlaying(!playing),
          selectPage: (index) => {
            setPlaying(false);
            go(index);
          },
        }}
      >
        {!authoredControls.autoplay && (
          <CatalogCarouselAutoplayButton
            element={<Button>{ko ? "정지" : "Pause"}</Button>}
          />
        )}
        {parts.map(({ id, isTrack, element }) =>
          isTrack ? (
            <Fragment key={id}>{element}</Fragment>
          ) : (
            <ButtonContext.Provider key={id} value={buttons}>
              {element}
            </ButtonContext.Provider>
          ),
        )}
        {!authoredControls.indicators && (
          <CatalogCarouselIndicators
            fallback
            element={
              <Group
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "var(--spacing-xs)",
                }}
              />
            }
          />
        )}
      </CarouselControls.Provider>
    </div>
  );
}
