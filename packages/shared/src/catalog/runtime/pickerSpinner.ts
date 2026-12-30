import {
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactElement,
} from "react";
import { CATALOG_PICKER_SPINNER } from "./pickerSpinnerBox";
import { ProgressCircle } from "../../components/ProgressCircle";
// (the pickers' state contexts come with the picker family — a named import here would keep RAC's
//  Select · ComboBox, and everything they draw with, in what every document receives: ADR-353)
import { catalogDomPart } from "./domParts";

/** S2 ComboBox — a load or filter shows the field's spinner only once it has run this long. */
const COMBOBOX_SPINNER_DELAY_MS = 500;

/**
 * S2 Picker: the trigger's spinner before the chevron while `loading`, not while open (the list
 * shows its own).
 */
function PickerSpinner({
  loadingState,
}: {
  loadingState: string;
}): ReactElement | null {
  const isOpen =
    useContext(catalogDomPart("RacSelectStateContext"))?.isOpen ?? false;
  if (loadingState !== "loading" || isOpen) return null;
  return createElement(ProgressCircle, {
    isIndeterminate: true,
    size: CATALOG_PICKER_SPINNER.size,
    "aria-label": "Loading…",
  });
}

/**
 * S2 ComboBox (`showFieldSpinner`): the field's spinner before its button once a `loading` ·
 * `filtering` load has run 500ms — a new input text starts the wait again — and, filtering, only
 * while the list is open (or `menuTrigger: manual`).
 */
function ComboBoxSpinner({
  loadingState,
  manual,
}: {
  loadingState: string;
  manual: boolean;
}): ReactElement | null {
  const state = useContext(catalogDomPart("RacComboBoxStateContext"));
  const busy = loadingState === "loading" || loadingState === "filtering";
  // (The wait this render is in — the input text a busy load runs for; none when idle.)
  const wait = busy ? (state?.inputValue ?? "") : null;
  const [elapsed, setElapsed] = useState<string | null>(null);
  useEffect(() => {
    if (wait === null) return undefined;
    const timer = setTimeout(() => setElapsed(wait), COMBOBOX_SPINNER_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setElapsed(null);
    };
  }, [wait]);
  // (A new text or the load's end hides it in the same render — the elapsed wait is another's.)
  const shown = wait !== null && elapsed === wait;
  const visible =
    shown && (!!state?.isOpen || manual || loadingState === "loading");
  if (!visible) return null;
  // (The field's button lies over the input's end — the ComboBox sheet's negative margin — so the
  // spinner lies over it too, just before the button: S2's place.)
  return createElement(
    "span",
    {
      style: {
        position: "absolute",
        insetInlineEnd: CATALOG_PICKER_SPINNER.comboBoxEnd,
        top: "50%",
        transform: "translateY(-50%)",
        display: "flex",
        pointerEvents: "none",
      },
    },
    createElement(ProgressCircle, {
      isIndeterminate: true,
      size: CATALOG_PICKER_SPINNER.size,
      "aria-label": "Loading…",
    }),
  );
}

/**
 * The field spinner a bound picker's part carries (`useAsyncList.loadingState` → S2
 * `loadingState`): a Select's trigger Button, a ComboBox's control Group. `undefined` for any
 * other part or an idle picker. The Canvas draws the same one at rest (`_pickerSpinner`, `presence.ts`) for a
 * picker whose own `loadingState` is `loading`.
 */
export function catalogPickerSpinner(
  pickerType: string | undefined,
  pickerProps: Readonly<Record<string, unknown>> | undefined,
): ReactElement | undefined {
  const loadingState = pickerProps?.loadingState;
  if (typeof loadingState !== "string" || loadingState === "idle")
    return undefined;
  if (pickerType === "Select")
    return createElement(PickerSpinner, {
      key: "__picker-spinner",
      loadingState,
    });
  if (pickerType === "ComboBox")
    return createElement(ComboBoxSpinner, {
      key: "__picker-spinner",
      loadingState,
      manual: pickerProps?.menuTrigger === "manual",
    });
  return undefined;
}
