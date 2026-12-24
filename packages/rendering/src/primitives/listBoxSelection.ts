/**
 * A standalone ListBox's selected items that touch — the ListBox rule's
 * `.react-aria-ListBoxItem[data-selected]:has(+ [data-selected])` and
 * `[data-selected] + [data-selected]`: the corners between the two are square, and the line under
 * the upper one (hidden under a selected item otherwise) is the on-accent color at this share.
 * One value for the sheet (the rule's selector reads the CSS) and the Canvas (`listbox_item`).
 */
export const LISTBOX_JOINED_SELECTION_LINE = {
  token: "{color.on-accent}",
  percent: 30,
} as const;
export const LISTBOX_JOINED_SELECTION_LINE_CSS = `color-mix(in srgb, var(--fg-on-accent) ${LISTBOX_JOINED_SELECTION_LINE.percent}%, transparent)`;
