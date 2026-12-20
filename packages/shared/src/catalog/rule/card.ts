/** M preset sections line up with the image's leading edge. */
export const CARD_M_PRESET_PADDING = 16;

/** Medium card images use fixed margins from the card's padding edge. */
export const CARD_M_IMAGE_MARGINS = {
  Avatar: { top: 48, left: CARD_M_PRESET_PADDING },
  Thumbnail: { top: 28, left: CARD_M_PRESET_PADDING },
} as const;
