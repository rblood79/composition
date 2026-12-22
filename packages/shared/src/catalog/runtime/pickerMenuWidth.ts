import {
  PICKER_QUIET_MENU_INSET,
  PICKER_QUIET_MENU_MIN_WIDTH,
} from "../document/pickerTrigger";

/** S2 Picker/ComboBox의 메뉴 기본 폭. 사용자 저작값은 소비자에서 이 위에 적용한다. */
export function catalogPickerMenuWidth(
  type: string,
  props: Readonly<Record<string, unknown>>,
  triggerWidth: number,
  hugs?: boolean,
): { width: number | "max-content"; minWidth: number };
export function catalogPickerMenuWidth(
  type: string,
  props: Readonly<Record<string, unknown>>,
  triggerWidth: string,
  hugs?: boolean,
): { width: number | string; minWidth: number | string };
export function catalogPickerMenuWidth(
  type: string,
  props: Readonly<Record<string, unknown>>,
  triggerWidth: number | string,
  /** The field is as wide as its text (`catalogTextEntryHugs`). */
  hugs = false,
): { width: number | string; minWidth: number | string } {
  if (type === "Select" && props.isQuiet === true)
    return {
      width:
        typeof triggerWidth === "number"
          ? Math.max(0, triggerWidth - PICKER_QUIET_MENU_INSET)
          : `calc(${triggerWidth} - ${PICKER_QUIET_MENU_INSET}px)`,
      minWidth: PICKER_QUIET_MENU_MIN_WIDTH,
    };
  const requested = props.menuWidth;
  // (A Fit content ComboBox is as wide as the text in it, and a short one cut its list's options: the list is
  //  its own content then, no less than the field, 2026-12-22.)
  if (
    type === "ComboBox" &&
    hugs &&
    !(typeof requested === "number" && requested > 0)
  )
    return { width: "max-content", minWidth: triggerWidth };
  const width =
    typeof requested === "number" && requested > 0 ? requested : triggerWidth;
  return { width, minWidth: type === "Select" ? triggerWidth : width };
}
