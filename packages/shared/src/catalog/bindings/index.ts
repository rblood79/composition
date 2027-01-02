import { catalogHasSlotContract } from "../document/slotTypes";
import { RAC_SLOT_PROP } from "./accessibilityProps";
import type { PrimitiveBinding } from "../types";
import {
  PRIMITIVE_BINDINGS,
  primitiveBindingTypes,
} from "./primitiveBindingSource";
/**
 * ADR-142 — leaf RAC primitive `PrimitiveBinding` barrel + type 조회.
 * family cutover(Phase 6) 진행 시 약 35개 binding 이 여기 누적된다.
 */
export * from "./Avatar.binding";
export * from "./AvatarGroup.binding";
export * from "./Badge.binding";
export * from "./Body.binding";
export * from "./Breadcrumbs.binding";
export * from "./Breadcrumb.binding";
export * from "./Button.binding";
export * from "./ButtonGroup.binding";
export * from "./Calendar.binding";
export * from "./CalendarCell.binding";
export * from "./CalendarGrid.binding";
export * from "./CalendarHeader.binding";
export * from "./CalendarHeaderCell.binding";
export * from "./CalendarHeading.binding";
export * from "./CalendarMonth.binding";
export * from "./CalendarMonthPicker.binding";
export * from "./CalendarYearPicker.binding";
export * from "./DateInput.binding";
export * from "./DateSegment.binding";
export * from "./Checkbox.binding";
export * from "./CheckboxGroup.binding";
export * from "./Code.binding";
export * from "./ColorArea.binding";
export * from "./ColorField.binding";
export * from "./ColorPicker.binding";
export * from "./ColorSlider.binding";
export * from "./ColorSwatch.binding";
export * from "./ColorSwatchPicker.binding";
export * from "./ColorSwatchPickerItem.binding";
export * from "./SelectionIndicator.binding";
export * from "./OverlayArrow.binding";
export * from "./ColorThumb.binding";
export * from "./ColorWheel.binding";
export * from "./ColorWheelTrack.binding";
export * from "./ComboBox.binding";
export * from "./DateField.binding";
export * from "./DatePicker.binding";
export * from "./DateRangePicker.binding";
export * from "./Description.binding";
export * from "./Dialog.binding";
export * from "./DisclosurePanel.binding";
export * from "./DisclosureHeader.binding";
export * from "./Accordion.binding";
export * from "./Carousel.binding";
export * from "./DropZone.binding";
export * from "./FieldError.binding";
export * from "./FileTrigger.binding";
export * from "./ImageCropper.binding";
export * from "./Card.binding";
export * from "./CardPreview.binding";
export * from "./CardView.binding";
export * from "./Content.binding";
export * from "./Footer.binding";
export * from "./Form.binding";
export * from "./GridList.binding";
export * from "./GridListItem.binding";
export * from "./Heading.binding";
export * from "./Icon.binding";
export * from "./IllustratedMessage.binding";
export * from "./Illustration.binding";
export * from "./InlineAlert.binding";
export * from "./Kbd.binding";
export * from "./Group.binding";
export * from "./Keyboard.binding";
export * from "./SubmenuTrigger.binding";
export * from "./UnavailableMenuItemTrigger.binding";
export * from "./Autocomplete.binding";
export * from "./Label.binding";
export * from "./Link.binding";
export * from "./ListBox.binding";
export * from "./ListBoxItem.binding";
export * from "./Menu.binding";
export * from "./Meter.binding";
export * from "./MeterFill.binding";
export * from "./MeterTrack.binding";
export * from "./Modal.binding";
export * from "./Nav.binding";
export * from "./NumberField.binding";
export * from "./Pagination.binding";
export * from "./Paragraph.binding";
export * from "./Popover.binding";
export * from "./ProgressBar.binding";
export * from "./ProgressBarFill.binding";
export * from "./ProgressBarTrack.binding";
export * from "./ProgressCircle.binding";
export * from "./Radio.binding";
export * from "./RadioGroup.binding";
export * from "./RadioItems.binding";
export * from "./ContextualHelp.binding";
export * from "./FieldLabel.binding";
export * from "./CheckboxItems.binding";
export * from "./CheckboxIndicator.binding";
export * from "./CheckboxButton.binding";
export * from "./SwitchButton.binding";
export * from "./RadioButton.binding";
export * from "./RadioIndicator.binding";
export * from "./SwitchIndicator.binding";
export * from "./TreeItemContent.binding";
export * from "./RangeCalendar.binding";
export * from "./SearchField.binding";
export * from "./Select.binding";
export * from "./SelectValue.binding";
export * from "./Separator.binding";
export * from "./Header.binding";
export * from "./ListBoxSection.binding";
export * from "./MenuSection.binding";
export * from "./GridListSection.binding";
export * from "./Skeleton.binding";
export * from "./ImageCoordinator.binding";
export * from "./SkeletonCollection.binding";
export * from "./Slider.binding";
export * from "./SliderTrack.binding";
export * from "./SliderTrackBar.binding";
export * from "./SliderLabelContainer.binding";
export * from "./SliderFieldInput.binding";
export * from "./SliderFill.binding";
export * from "./StatusLight.binding";
export * from "./Switch.binding";
export * from "./Table.binding";
export * from "./Column.binding";
export * from "./Cell.binding";
export * from "./Row.binding";
export * from "./TableHeader.binding";
export * from "./TableBody.binding";
export * from "./TableFooter.binding";
export * from "./Tabs.binding";
export * from "./Tab.binding";
export * from "./TabList.binding";
export * from "./Tag.binding";
export * from "./TagGroup.binding";
export * from "./TextArea.binding";
export * from "./Text.binding";
export * from "./TextField.binding";
export * from "./Tree.binding";
export * from "./TreeItem.binding";
export * from "./SideNav.binding";
export * from "./Resizable.binding";
export * from "./FilterBar.binding";
export * from "./StepList.binding";
export * from "./EventCalendar.binding";
export * from "./Gantt.binding";
export * from "./Timeline.binding";
export * from "./Rating.binding";
export * from "./Cascader.binding";
export * from "./TimeField.binding";
export * from "./Toast.binding";
export * from "./ToggleButton.binding";
export * from "./ToggleButtonGroup.binding";
export * from "./Toolbar.binding";
export * from "./Tooltip.binding";

/**
 * component type → leaf PrimitiveBinding 조회.
 * Phase 2/4 의 `componentCatalog` 등록 전까지의 primitive lookup seed —
 * generic 렌더러가 "이 type 이 catalog primitive 인가" 를 판정하는 단일 진입점.
 */

/** A type's binding with its `slot` contract — made at the first read, the same object after. */
const slotted = new Map<string, PrimitiveBinding>();
export function getPrimitiveBinding(
  type: string,
): PrimitiveBinding | undefined {
  let found = slotted.get(type);
  if (found) return found;
  // (own rows only: `constructor` names no binding)
  if (!Object.hasOwn(PRIMITIVE_BINDINGS, type)) return undefined;
  const binding = PRIMITIVE_BINDINGS[type]!;
  found =
    catalogHasSlotContract(type) && !binding.props.accepts.slot
      ? {
          ...binding,
          props: {
            ...binding.props,
            accepts: { ...binding.props.accepts, slot: RAC_SLOT_PROP },
          },
        }
      : binding;
  slotted.set(type, found);
  return found;
}

/** lowercase type → PascalCase binding key 역인덱스 (layout 은 `element.type.toLowerCase()` 를 쓴다). */
let lowercaseKeys: ReadonlyMap<string, string> | undefined;
function bindingKeyOf(typeOrTag: string): string | undefined {
  if (Object.hasOwn(PRIMITIVE_BINDINGS, typeOrTag)) return typeOrTag;
  lowercaseKeys ??= new Map(
    primitiveBindingTypes().map((type) => [type.toLowerCase(), type]),
  );
  return lowercaseKeys.get(typeOrTag.toLowerCase());
}

/**
 * ADR-923 r22m1 — **prop 부재 기본값의 단일 원천**. `toRacProps` 는 `props` 에 키가 없으면
 * `accepts[key].default` 를 채워 컴포넌트에 넘긴다 (`outputs/toRacProps.ts`). 그러므로 같은
 * canonical 입력에서 Preview 가 실제로 쓰는 값은 이 default 이며, layout(Skia) 이 자기 리터럴
 * fallback 을 따로 들고 있으면 prop 없는 요소에서만 두 표면이 갈린다 — round 21 이 Table 에
 * `heightMode`/`height` 다리를 놓으면서 layout 의 기존 300 fallback 을 정렬하지 않아
 * DOM 402 / layout 302 로 발산했다 (factory 는 항상 `height: 400` 을 기록해 생성 경로에서는
 * 가려졌고, canonical/import 입력만 prop 부재를 표현한다).
 *
 * Pascal("Table") · lowercase("table") 둘 다 받는다.
 */
export function resolveBindingPropDefault(
  typeOrTag: string,
  key: string,
): unknown {
  const bindingKey = bindingKeyOf(typeOrTag);
  if (bindingKey === undefined) return undefined;
  return PRIMITIVE_BINDINGS[bindingKey]?.props.accepts[key]?.default;
}

/**
 * ADR-923 r23m1 sweep → r24m1 정정 — collection 의 `selectionMode` 기본값 **단일 원천**.
 * Preview 는 dispatch 에 따라 도달 경로가 둘이다: generic cutover 타입은 `toRacProps` 가 이
 * binding default 를 채우고, delegating 렌더러 타입(GridList·ListBox·Tree·TagGroup)은
 * `toRacProps` 를 거치지 않으므로 렌더러가 **이 helper 를 직접 호출**해 같은 값을 읽는다.
 * layout·scene·Skia 의 판정 기본값도 같은 helper 를 쓴다. binding 이 선언하지 않은 타입만
 * 호출자의 컴포넌트 기본값(`fallback`)을 쓴다.
 *
 * 이력: r23 까지 GridList/ListBox binding 은 `single` 이었는데 렌더러는 리터럴 `|| "none"` 이라
 * 그 값은 어느 표면에도 없었고 Inspector 만 그것을 "현재값" 으로 보였다 — r24m1 에서 두
 * binding 을 실제 렌더 값 `none` 으로 정정하고 렌더러가 이 helper 를 읽게 했다.
 */
export function resolveBindingSelectionMode(
  type: string,
  fallback: "none" | "single" | "multiple",
): "none" | "single" | "multiple" {
  const value = resolveBindingPropDefault(type, "selectionMode");
  return value === "none" || value === "single" || value === "multiple"
    ? value
    : fallback;
}

/**
 * ADR-923 r24m1 — 같은 축의 `selectionStyle`. 체크박스 가시성 판정은 `selectionMode` 와
 * `selectionStyle`(→ RAC `selectionBehavior`) 의 AND 인데, mode 만 binding 으로 옮기고
 * style 은 소비처 리터럴 `fallback`("toggle"/"replace") 로 남겨 두면 **원천이 다시 둘**이
 * 된다. 현재 값은 우연히 정합이라(GridList `checkbox`↔toggle · Tree `highlight`↔replace)
 * 시각 차이가 없지만, binding 쪽 default 만 바꾸면 Preview 는 따라가고 layout·scene·Skia 는
 * 리터럴에 묶여 갈린다 — 실제로 `checkbox → highlight` mutation 이 round 23 게이트를
 * 그대로 통과했다.
 *
 * 소비처는 `selectionStyle: props.selectionStyle ?? resolveBindingSelectionStyle(type)` 로
 * 넘긴다. binding 이 선언하지 않은 타입에서만 기존 `fallback` 이 최후 폴백으로 남는다.
 */
export function resolveBindingSelectionStyle(
  type: string,
): "checkbox" | "highlight" | undefined {
  const value = resolveBindingPropDefault(type, "selectionStyle");
  return value === "checkbox" || value === "highlight" ? value : undefined;
}
