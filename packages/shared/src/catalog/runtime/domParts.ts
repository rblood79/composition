/**
 * ADR-353 Phase 2 — the DOM parts: the components · hooks the core renderers (`renderNode` · `ruleDom` ·
 * the bindings every document uses) reach for inside a type-specific branch. The core does not import
 * them — a part comes with its type's DOM family (`dom/<family>.ts`) and is read here, at render time.
 *
 * A read of a part whose family is not installed throws (`CatalogDomNotInstalledError`): the branch
 * that asked for it belongs to a type the document was not expected to draw.
 *
 * The types are `import()` type queries — they name the module without importing it.
 */
import { catalogDomFamilyOfKey } from "./domFamilies";
import { catalogDomFamilyVisible, requireCatalogDom } from "./domFamilyState";

export interface CatalogDomParts {
  CatalogActionBarHost: typeof import("./actionBarHost.components").CatalogActionBarHost;
  CatalogCarouselAutoplayButton: typeof import("./carousel.components").CatalogCarouselAutoplayButton;
  CatalogCarouselAutoplayLabel: typeof import("./carousel.components").CatalogCarouselAutoplayLabel;
  CatalogCarouselIndicators: typeof import("./carousel.components").CatalogCarouselIndicators;
  CatalogCarouselPageButton: typeof import("./carousel.components").CatalogCarouselPageButton;
  CatalogCalendarError: typeof import("./calendarError.components").CatalogCalendarError;
  CatalogCascaderCount: typeof import("./cascader.components").CatalogCascaderCount;
  CatalogCascaderCrumbText: typeof import("./cascader.components").CatalogCascaderCrumbText;
  CatalogCascaderOwnLabel: typeof import("./cascader.components").CatalogCascaderOwnLabel;
  CatalogColumnMenuButton: typeof import("./tableOperationsDom").CatalogColumnMenuButton;
  CatalogImageCoordinator: typeof import("./imageCoordinator.components").CatalogImageCoordinator;
  CatalogNavLink: typeof import("./navRoute.components").CatalogNavLink;
  CatalogPreviewTriggerTarget: typeof import("./previewTriggerTarget.components").CatalogPreviewTriggerTarget;
  CatalogSelectValueRowGate: typeof import("./selectValueTemplate.components").CatalogSelectValueRowGate;
  CatalogSharedColorArea: typeof import("./sharedPicker.components").CatalogSharedColorArea;
  CatalogSharedColorSlider: typeof import("./sharedPicker.components").CatalogSharedColorSlider;
  CatalogSheetTrigger: typeof import("./sheetTrigger.components").CatalogSheetTrigger;
  CatalogSortIndicator: typeof import("./tableOperationsDom").CatalogSortIndicator;
  CatalogTokenFieldError: typeof import("./tokenField.components").CatalogTokenFieldError;
  ContextualHelpButton: typeof import("../../components/ContextualHelp").ContextualHelpButton;
  GridListLoadMoreItem: typeof import("react-aria-components/GridList").GridListLoadMoreItem;
  ListBoxLoadMoreItem: typeof import("react-aria-components/ListBox").ListBoxLoadMoreItem;
  MenuLoadMoreItem: typeof import("react-aria-components/Menu").MenuLoadMoreItem;
  OtpCodeInput: typeof import("./otpInput.components").OtpCodeInput;
  PasswordVisibilityButton: typeof import("./passwordVisibility.components").PasswordVisibilityButton;
  PasswordVisibilityInput: typeof import("./passwordVisibility.components").PasswordVisibilityInput;
  RacCalendarCell: typeof import("react-aria-components/Calendar").CalendarCell;
  RacCalendarGrid: typeof import("react-aria-components/Calendar").CalendarGrid;
  RacCalendarGridBody: typeof import("react-aria-components/Calendar").CalendarGridBody;
  RacCalendarGridHeader: typeof import("react-aria-components/Calendar").CalendarGridHeader;
  RacCell: typeof import("react-aria-components/Table").Cell;
  RacColumn: typeof import("react-aria-components/Table").Column;
  RacDateInput: typeof import("react-aria-components/DateField").DateInput;
  RacDateSegment: typeof import("react-aria-components/DateField").DateSegment;
  RacComboBoxStateContext: typeof import("react-aria-components/ComboBox").ComboBoxStateContext;
  RacFieldError: typeof import("react-aria-components/FieldError").FieldError;
  RacGridListHeader: typeof import("react-aria-components/GridList").GridListHeader;
  RacGroup: typeof import("react-aria-components/Group").Group;
  RacGroupContext: typeof import("react-aria-components/Group").GroupContext;
  RacInput: typeof import("react-aria-components/Input").Input;
  RacInputContext: typeof import("react-aria-components/Input").InputContext;
  RacMenuItem: typeof import("react-aria-components/Menu").MenuItem;
  RacRadioGroup: typeof import("react-aria-components/RadioGroup").RadioGroup;
  RacRow: typeof import("react-aria-components/Table").Row;
  RacSelectStateContext: typeof import("react-aria-components/Select").SelectStateContext;
  RacTableDragButton: typeof import("react-aria-components/Button").Button;
  RacTagList: typeof import("react-aria-components/TagGroup").TagList;
  RacTextArea: typeof import("react-aria-components/TextArea").TextArea;
  TableLoadMoreItem: typeof import("react-aria-components/Table").TableLoadMoreItem;
  TableMenuOrigins: typeof import("./tableMenuOrigin.components").TableMenuOrigins;
  ToggleIndicatorPart: typeof import("./delegatedDom.components").ToggleIndicatorPart;
  TreeLoadMoreItem: typeof import("react-aria-components/Tree").TreeLoadMoreItem;
  catalogColumnChildren: typeof import("./tableOperationsDom").catalogColumnChildren;
  catalogResizableTracks: typeof import("./tableOperationsDom").catalogResizableTracks;
  usePasswordGlyphName: typeof import("./passwordVisibility.components").usePasswordGlyphName;
}

const parts: Partial<CatalogDomParts> = {};

/** ADR-353 — adds a family's parts (`domInstall.ts` calls it; idempotent). */
export function installCatalogDomParts(
  entries: Partial<CatalogDomParts>,
): void {
  Object.assign(parts, entries);
}

/**
 * The part of that name if its family is installed — for a component that only adapts to another
 * family's presence: a Button asks "am I a Select's trigger?", and without the picker family there is
 * no Select to be inside. Never a reason to ask for the family (`catalogDomPart` is, where it draws).
 */
export function catalogDomPartIfInstalled<K extends keyof CatalogDomParts>(
  key: K,
): CatalogDomParts[K] | undefined {
  const family = catalogDomFamilyOfKey("parts", key);
  if (family && !catalogDomFamilyVisible(family)) return undefined;
  return parts[key] as CatalogDomParts[K] | undefined;
}

/** The part of that name (its family is installed), or the error that names the missing family. */
export function catalogDomPart<K extends keyof CatalogDomParts>(
  key: K,
): CatalogDomParts[K] {
  requireCatalogDom("parts", key);
  const part = parts[key];
  if (part === undefined) throw new Error(`CATALOG_DOM_PART_UNKNOWN:${key}`);
  return part as CatalogDomParts[K];
}
