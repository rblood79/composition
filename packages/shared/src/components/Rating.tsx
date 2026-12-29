/**
 * ADR-335 Phase 1 — Rating as a RAC-shaped component (설치본 RAC `Slider` · `Meter` 위 — breakdown §3 ·
 * §5): a public `Props` type, a `RatingContext` read with `useContextProps`, the state hook
 * `useRatingState` (its value through the one effective-value function `catalogRatingValue`, ADR-321
 * Decision 8), the behavior hook `useRating` (its name and announced value in the site's language),
 * and `useRenderProps` for the default class · render props.
 *
 * DOM: input = RAC `Slider > SliderTrack (the stars) + SliderThumb` (a range input carries `name`
 * into the form), display only (`isReadOnly`) = RAC `Meter` — both a lazy chunk
 * (`rating.components.tsx`, ADR HC4); until it loads the stars stand in a plain box. The five stars
 * are the Rating's own drawing (ADR-321 · Decision 6 — S2 Star · StarFilled), decoration: hidden
 * from the accessibility tree (the Slider · Meter says the value).
 */
import {
  createContext,
  createElement,
  useMemo,
  type ReactNode,
  type Ref,
} from "react";
import { ChunkBoundary } from "../chunk/ChunkBoundary";
import { chunkLazy } from "../chunk/chunkLazy";
import { useLocale } from "react-aria-components/I18nProvider";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import { useControlledState } from "react-stately/useControlledState";
import { tokenToCSSVar } from "@composition/rendering";
import {
  catalogRatingBox,
  catalogRatingSize,
  catalogRatingStarColor,
  catalogRatingStarFills,
  catalogRatingStarPaths,
  catalogRatingTrackStyle,
  catalogRatingValue,
  RATING_STAR_COUNT,
} from "../catalog/runtime/rating";
import { catalogLocalized } from "../catalog/runtime/localizedStrings";
import { racDomElement, type RacDomAttributes } from "./racDomElement";

export interface RatingRenderProps {
  /** The effective value (`catalogRatingValue` — whole stars, half stars when display only). */
  value: number;
  /** Display only (a RAC Meter). */
  isReadOnly: boolean;
  isDisabled: boolean;
}

export interface RatingProps
  extends
    Omit<RenderProps<RatingRenderProps, "div">, "children">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "onChange" | "defaultValue"> {
  /** The value (controlled). */
  value?: number;
  /** The start value (uncontrolled). @default 0 */
  defaultValue?: number;
  /** A star pressed · an arrow key — the new value (whole stars). */
  onChange?: (value: number) => void;
  /** The press · drag ended. */
  onChangeEnd?: (value: number) => void;
  /** Display only: a RAC Meter, the value in half stars. */
  isReadOnly?: boolean;
  isDisabled?: boolean;
  /** The stars in the accent color. */
  isEmphasized?: boolean;
  /** The star size. @default "M" */
  size?: "S" | "M";
  /** The name the Rating is announced by (no visible label — design-data `rating`). */
  label?: string;
  /** The form value's name (the Slider's range input). */
  name?: string;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

export const RatingContext =
  createContext<ContextValue<RatingProps, HTMLDivElement>>(null);

export interface RatingState {
  /** The effective value the stars · the Slider · the Meter show. */
  readonly value: number;
  readonly isReadOnly: boolean;
  readonly isDisabled: boolean;
  /** A new value (rounded to a whole star — RAC Slider's step). */
  setValue(value: number): void;
}

/** The Rating's value — controlled (`value` · `onChange`) or its own from `defaultValue`. */
export function useRatingState(
  props: Pick<
    RatingProps,
    "value" | "defaultValue" | "onChange" | "isReadOnly" | "isDisabled"
  >,
): RatingState {
  const isReadOnly = props.isReadOnly === true;
  const [raw, setRaw] = useControlledState<number>(
    props.value as number,
    props.defaultValue ?? 0,
    props.onChange,
  );
  return {
    value: catalogRatingValue(raw, isReadOnly),
    isReadOnly,
    isDisabled: props.isDisabled === true,
    setValue: (next) => setRaw(catalogRatingValue(next, false)),
  };
}

/** The name a Rating without one reads as (RAC needs one — no visible label). */
const RATING_NAME: Readonly<Record<string, string>> = {
  en: "Rating",
  ko: "별점",
};
/** A display-only Rating's announced value — the stars, not a percentage (ADR-321 F12). */
const RATING_VALUE_LABEL: Readonly<
  Record<string, (value: string, count: number) => string>
> = {
  en: (value, count) => `${value} of ${count} stars`,
  ko: (value, count) => `${count}점 만점에 ${value}점`,
};

// (One formatter per locale — a Rating draws again on every value change.)
const numberFormats = new Map<string, Intl.NumberFormat>();
const numberFormatOf = (locale: string) => {
  let format = numberFormats.get(locale);
  if (!format)
    numberFormats.set(locale, (format = new Intl.NumberFormat(locale)));
  return format;
};

/**
 * The Rating's accessible name (its `label`, an authored name, else the site language's default)
 * and the display-only value said as stars, in the locale's digits (3.5 · 3,5).
 */
export function useRating(
  props: Pick<RatingProps, "label" | "aria-label" | "aria-labelledby">,
  state: RatingState,
): { ratingProps: { "aria-label"?: string }; valueLabel: string } {
  const { locale } = useLocale();
  const name =
    props.label ||
    props["aria-label"] ||
    (props["aria-labelledby"]
      ? undefined
      : catalogLocalized(RATING_NAME, locale));
  const valueLabel = catalogLocalized(RATING_VALUE_LABEL, locale)(
    numberFormatOf(locale).format(state.value),
    RATING_STAR_COUNT,
  );
  return { ratingProps: name ? { "aria-label": name } : {}, valueLabel };
}

// (The running RAC Slider · Meter — a lazy chunk, as before the move: ADR HC4.)
const RatingControl = chunkLazy(
  () => import("../catalog/runtime/rating.components"),
);

/** The five stars — outline and fill, `data-fill` picks one (the rule's sheet). */
function ratingStars(
  value: number,
  size: "S" | "M",
  color: string,
): ReactNode[] {
  const { star } = catalogRatingBox(size);
  const paths = catalogRatingStarPaths();
  const svg = (d: string, className: string) =>
    createElement(
      "svg",
      {
        viewBox: "0 0 20 20",
        width: star,
        height: star,
        fill: "currentColor",
        fillRule: "evenodd",
        className,
      },
      createElement("path", { d }),
    );
  return catalogRatingStarFills(value).map((fill, index) =>
    createElement(
      "span",
      {
        key: index,
        className: "rating-star",
        "data-fill": fill,
        // (Decoration — the Slider · Meter announces the value.)
        "aria-hidden": "true",
        style: { width: star, height: star, color },
      },
      svg(paths.outline, "rating-star-outline"),
      svg(paths.filled, "rating-star-filled"),
    ),
  );
}

export function Rating(input: RatingProps): ReactNode {
  const [props, ref] = useContextProps(input, input.ref ?? null, RatingContext);
  const state = useRatingState(props);
  const { ratingProps, valueLabel } = useRating(props, state);
  const {
    value: _value,
    defaultValue: _defaultValue,
    onChange: _onChange,
    onChangeEnd,
    isReadOnly: _isReadOnly,
    isDisabled: _isDisabled,
    isEmphasized,
    size: sizeProp,
    label: _label,
    name,
    className,
    style,
    render,
    ref: _ref,
    ...rest
  } = props;
  const size = catalogRatingSize(sizeProp);
  const renderProps = useRenderProps({
    className,
    style,
    defaultClassName: "react-aria-Rating",
    values: {
      value: state.value,
      isReadOnly: state.isReadOnly,
      isDisabled: state.isDisabled,
    },
    render,
  });
  const color = tokenToCSSVar(
    catalogRatingStarColor({
      emphasized: isEmphasized === true,
      disabled: state.isDisabled,
    }),
  );
  const stars = useMemo(
    () => ratingStars(state.value, size, color),
    [state.value, size, color],
  );
  const dataSize = rest["data-size"] ?? sizeProp;
  const root = {
    ...rest,
    // (The size the rule's size blocks read — a placed Rating's chrome value first; an unset one
    //  (`undefined` · absent) does not hide the `size` prop.)
    ...(dataSize ? { "data-size": dataSize } : {}),
    className: renderProps.className,
    style: renderProps.style,
  };
  // (RAC Slider · Meter pass their root only `data-*` · labelling · a few global attributes
  //  (`filterDOMProps`); the rest of the declared HTML attributes reach it through `render` — but
  //  `id`, which RAC keeps for the thumb's label link.)
  const { id: _id, ...attributes } = rest;
  const renderRoot = (domProps: Record<string, unknown>) =>
    racDomElement("div", { ...attributes, ...domProps }, renderProps.render);
  return createElement(
    ChunkBoundary,
    {
      // (Until the chunk loads — and if it cannot: the stars in a plain box.)
      failed: "fallback",
      fallback: racDomElement(
        "div",
        { ...root, ref, children: stars },
        renderProps.render,
      ),
    },
    createElement(RatingControl, {
      root: { ...root, ...ratingProps, ref },
      render: renderRoot,
      readOnly: state.isReadOnly,
      value: state.value,
      onChange: state.setValue,
      onChangeEnd,
      count: RATING_STAR_COUNT,
      valueLabel,
      name,
      isDisabled: state.isDisabled || undefined,
      // (A style's own gap — the track inherits it, the press areas follow.)
      track: catalogRatingTrackStyle(
        size,
        renderProps.style?.columnGap ?? renderProps.style?.gap,
      ),
      stars,
    }),
  );
}
