/** Card section padding and selection checkbox inset, in px. */
export const CARD_DENSITY_SPACING: Readonly<
  Record<string, Readonly<Record<string, number>>>
> = {
  compact: { XS: 6, S: 8, M: 12, L: 16, XL: 20 },
  spacious: { XS: 12, S: 16, M: 20, L: 24, XL: 28 },
};

/** M preset sections line up with the image's leading edge. */
export const CARD_M_PRESET_PADDING = 16;

/** Medium card images use fixed margins from the card's padding edge. */
export const CARD_M_IMAGE_MARGINS = {
  Avatar: { top: 48, left: CARD_M_PRESET_PADDING },
  Thumbnail: { top: 28, left: CARD_M_PRESET_PADDING },
} as const;
