import type { ReactNode } from "react";
import { Meter } from "react-aria-components/Meter";
import { Slider, SliderThumb, SliderTrack } from "react-aria-components/Slider";

// (This chunk imports RAC only: a shared catalog module imported here as well as by the first load
//  is split into a chunk of its own — the star count · track come as props, ADR-320 Phase 4's lesson.)

export interface CatalogRatingControlProps {
  /** The Rating's DOM props: its attributes · class · style · name (`useRating`) · ref. */
  readonly root: Readonly<Record<string, unknown>>;
  /** The Rating's `render` (bound to its render-prop values — `useRenderProps`). */
  readonly render?: unknown;
  /** Display only — a RAC Meter (사용자 결정 7); else the input, a RAC Slider. */
  readonly readOnly: boolean;
  /** The effective value (`useRatingState`). */
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly onChangeEnd?: (value: number) => void;
  /** The star count (사용자 결정 6 — `RATING_STAR_COUNT`). */
  readonly count: number;
  /** A display-only Rating's announced value (`useRating`). */
  readonly valueLabel: string;
  readonly name?: string;
  readonly isDisabled?: true;
  /** The track box (`catalogRatingTrack`). */
  readonly track: { readonly width: number; readonly left: number };
  readonly stars: readonly ReactNode[];
}

/**
 * ADR-321 Phase 5 · ADR-335 — a Rating's running RAC parts (`components/Rating.tsx` loads this chunk
 * lazily). Input = RAC `Slider > SliderTrack (the stars) + SliderThumb`, 0 ~ 5 by whole stars — a
 * press on a star is the track press RAC rounds (`catalogRatingTrack`), arrows move a star, 0
 * clears; the thumb's range input carries `name` into the form (사용자 결정 5). Display only = RAC
 * `Meter` with the value announced as stars.
 */
export default function CatalogRatingControl(props: CatalogRatingControlProps) {
  const render = props.render as never;
  if (props.readOnly)
    return (
      <Meter
        {...props.root}
        render={render}
        minValue={0}
        maxValue={props.count}
        value={props.value}
        valueLabel={props.valueLabel}
      >
        {props.stars}
      </Meter>
    );
  return (
    <Slider
      {...props.root}
      render={render}
      value={props.value}
      onChange={props.onChange}
      onChangeEnd={props.onChangeEnd}
      minValue={0}
      maxValue={props.count}
      step={1}
      isDisabled={props.isDisabled}
    >
      <SliderTrack
        className="rating-track"
        style={{
          width: props.track.width,
          marginLeft: -props.track.left,
          paddingLeft: props.track.left,
        }}
      >
        {props.stars}
        <SliderThumb className="rating-thumb" name={props.name} />
      </SliderTrack>
    </Slider>
  );
}
