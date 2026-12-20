/**
 * Medium card images use fixed top margins from the card's padding edge; their start margin is the
 * sections' padding (`catalogCardPresetSpacing` — the Card rule's `presetSpacing`, else its spacing).
 */
export const CARD_M_IMAGE_MARGINS = {
  Avatar: { top: 48 },
  Thumbnail: { top: 28 },
} as const;
