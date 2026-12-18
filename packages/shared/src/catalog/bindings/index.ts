import { catalogHasSlotContract } from "../racSlotContract";
import { RAC_SLOT_PROP } from "./accessibilityProps";
import { labeledValueBinding } from "./LabeledValue.binding";
import { actionBarBinding } from "./ActionBar.binding";
import { selectBoxGroupBinding } from "./SelectBoxGroup.binding";
import { selectBoxBinding } from "./SelectBox.binding";
import { rangeSliderBinding } from "./RangeSlider.binding";
import {
  segmentedControlBinding,
  segmentedControlItemBinding,
} from "./SegmentedControl.binding";
import { linkButtonBinding } from "./LinkButton.binding";
import {
  tokenFieldBinding,
  tokenInputBinding,
  tokenBinding,
} from "./TokenField.binding";
import {
  sheetBinding,
  sheetTriggerBinding,
  sheetOverlayBinding,
  sheetBackdropBinding,
  sheetContentBinding,
} from "./Sheet.binding";
import { previewTriggerBinding } from "./PreviewTrigger.binding";
/**
 * ADR-142 — leaf RAC primitive `PrimitiveBinding` barrel + type 조회.
 * family cutover(Phase 6) 진행 시 약 35개 binding 이 여기 누적된다.
 */
import type { PrimitiveBinding } from "../types";
import { avatarBinding } from "./Avatar.binding";
import { avatarGroupBinding } from "./AvatarGroup.binding";
import { badgeBinding } from "./Badge.binding";
import { bodyBinding } from "./Body.binding";
import { breadcrumbsBinding } from "./Breadcrumbs.binding";
import { breadcrumbBinding } from "./Breadcrumb.binding";
import { actionButtonBinding } from "./ActionButton.binding";
import { actionButtonGroupBinding } from "./ActionButtonGroup.binding";
import { buttonBinding } from "./Button.binding";
import { buttonGroupBinding } from "./ButtonGroup.binding";
import { calendarBinding } from "./Calendar.binding";
import { calendarCellBinding } from "./CalendarCell.binding";
import { calendarGridBinding } from "./CalendarGrid.binding";
import { calendarHeaderBinding } from "./CalendarHeader.binding";
import { calendarHeaderCellBinding } from "./CalendarHeaderCell.binding";
import { calendarHeadingBinding } from "./CalendarHeading.binding";
import { calendarMonthBinding } from "./CalendarMonth.binding";
import { calendarMonthPickerBinding } from "./CalendarMonthPicker.binding";
import { calendarYearPickerBinding } from "./CalendarYearPicker.binding";
import { chartBinding } from "./Chart.binding";
import { checkboxBinding } from "./Checkbox.binding";
import { dateInputBinding } from "./DateInput.binding";
import { dateSegmentBinding } from "./DateSegment.binding";
import { checkboxGroupBinding } from "./CheckboxGroup.binding";
import { codeBinding } from "./Code.binding";
import { colorAreaBinding } from "./ColorArea.binding";
import { colorFieldBinding } from "./ColorField.binding";
import { colorPickerBinding } from "./ColorPicker.binding";
import { colorSliderBinding } from "./ColorSlider.binding";
import { colorSwatchBinding } from "./ColorSwatch.binding";
import { colorSwatchPickerBinding } from "./ColorSwatchPicker.binding";
import { colorSwatchPickerItemBinding } from "./ColorSwatchPickerItem.binding";
import { selectionIndicatorBinding } from "./SelectionIndicator.binding";
import { overlayArrowBinding } from "./OverlayArrow.binding";
import { colorThumbBinding } from "./ColorThumb.binding";
import { colorWheelBinding } from "./ColorWheel.binding";
import { colorWheelTrackBinding } from "./ColorWheelTrack.binding";
import { comboBoxBinding } from "./ComboBox.binding";
import { dateFieldBinding } from "./DateField.binding";
import { datePickerBinding } from "./DatePicker.binding";
import { dateRangePickerBinding } from "./DateRangePicker.binding";
import { descriptionBinding } from "./Description.binding";
import { dialogTriggerBinding } from "./DialogTrigger.binding";
import { contextualHelpBinding } from "./ContextualHelp.binding";
import { fieldLabelBinding } from "./FieldLabel.binding";
import { tooltipTriggerBinding } from "./TooltipTrigger.binding";
import { menuTriggerBinding } from "./MenuTrigger.binding";
import { dialogBinding } from "./Dialog.binding";
import { disclosureBinding } from "./Disclosure.binding";
import { disclosurePanelBinding } from "./DisclosurePanel.binding";
import { disclosureHeaderBinding } from "./DisclosureHeader.binding";
import {
  carouselBinding,
  carouselSlideBinding,
  carouselTrackBinding,
} from "./Carousel.binding";
import { accordionBinding } from "./Accordion.binding";
import { dropZoneBinding } from "./DropZone.binding";
import { fieldBinding } from "./Field.binding";
import { fieldErrorBinding } from "./FieldError.binding";
import { fileTriggerBinding } from "./FileTrigger.binding";
import { imageCropperBinding } from "./ImageCropper.binding";
import { fileUploadBinding } from "./FileUpload.binding";
import { cardBinding } from "./Card.binding";
import { cardPreviewBinding } from "./CardPreview.binding";
import { cardViewBinding } from "./CardView.binding";
import { contentBinding } from "./Content.binding";
import { footerBinding } from "./Footer.binding";
import { formBinding } from "./Form.binding";
import { gridListBinding } from "./GridList.binding";
import { gridListItemBinding } from "./GridListItem.binding";
import { headingBinding } from "./Heading.binding";
import { iconBinding } from "./Icon.binding";
import { illustratedMessageBinding } from "./IllustratedMessage.binding";
import { illustrationBinding } from "./Illustration.binding";
import { inlineAlertBinding } from "./InlineAlert.binding";
import { inputBinding } from "./Input.binding";
import { kbdBinding } from "./Kbd.binding";
import { groupBinding } from "./Group.binding";
import { keyboardBinding } from "./Keyboard.binding";
import { submenuTriggerBinding } from "./SubmenuTrigger.binding";
import { unavailableMenuItemTriggerBinding } from "./UnavailableMenuItemTrigger.binding";
import { autocompleteBinding } from "./Autocomplete.binding";
import { labelBinding } from "./Label.binding";
import { linkBinding } from "./Link.binding";
import { listBoxBinding } from "./ListBox.binding";
import { listBoxItemBinding } from "./ListBoxItem.binding";
import { menuBinding } from "./Menu.binding";
import { meterBinding } from "./Meter.binding";
import { meterFillBinding } from "./MeterFill.binding";
import { meterTrackBinding } from "./MeterTrack.binding";
import { meterValueBinding } from "./MeterValue.binding";
import { modalBinding } from "./Modal.binding";
import { navBinding } from "./Nav.binding";
import { numberFieldBinding } from "./NumberField.binding";
import { paginationBinding } from "./Pagination.binding";
import { paragraphBinding } from "./Paragraph.binding";
import { popoverBinding } from "./Popover.binding";
import { progressBarBinding } from "./ProgressBar.binding";
import { progressBarFillBinding } from "./ProgressBarFill.binding";
import { progressBarTrackBinding } from "./ProgressBarTrack.binding";
import { progressBarValueBinding } from "./ProgressBarValue.binding";
import { progressCircleBinding } from "./ProgressCircle.binding";
import { radioBinding } from "./Radio.binding";
import { radioGroupBinding } from "./RadioGroup.binding";
import { radioItemsBinding } from "./RadioItems.binding";
import { checkboxItemsBinding } from "./CheckboxItems.binding";
import { checkboxIndicatorBinding } from "./CheckboxIndicator.binding";
import { checkboxButtonBinding } from "./CheckboxButton.binding";
import { switchButtonBinding } from "./SwitchButton.binding";
import { radioButtonBinding } from "./RadioButton.binding";
import { radioIndicatorBinding } from "./RadioIndicator.binding";
import { switchIndicatorBinding } from "./SwitchIndicator.binding";
import { treeItemContentBinding } from "./TreeItemContent.binding";
import { rangeCalendarBinding } from "./RangeCalendar.binding";
import { searchFieldBinding } from "./SearchField.binding";
import { selectBinding } from "./Select.binding";
import { selectValueBinding } from "./SelectValue.binding";
import { separatorBinding } from "./Separator.binding";
import { headerBinding } from "./Header.binding";
import { listBoxSectionBinding } from "./ListBoxSection.binding";
import { menuSectionBinding } from "./MenuSection.binding";
import { gridListSectionBinding } from "./GridListSection.binding";
import { skeletonBinding } from "./Skeleton.binding";
import { imageCoordinatorBinding } from "./ImageCoordinator.binding";
import { skeletonCollectionBinding } from "./SkeletonCollection.binding";
import { sliderBinding } from "./Slider.binding";
import { sliderOutputBinding } from "./SliderOutput.binding";
import { sliderFillBinding } from "./SliderFill.binding";
import { sliderThumbBinding } from "./SliderThumb.binding";
import { sliderTrackBinding } from "./SliderTrack.binding";
import { sliderTrackBarBinding } from "./SliderTrackBar.binding";
import { sliderLabelContainerBinding } from "./SliderLabelContainer.binding";
import { sliderFieldInputBinding } from "./SliderFieldInput.binding";
import { statusLightBinding } from "./StatusLight.binding";
import { switchBinding } from "./Switch.binding";
import { tableBinding } from "./Table.binding";
// ADR-912 catalog cutover (Table 자식 트리 Skia 대칭, 2026-06-25):
//   Table 가족의 자식 노드 5종. Canvas 는 rule box+text. DOM 은 RAC Table 안에서 INTERNAL_RENDERERS
//   (RAC 부품). PALETTE 비노출. (ADR-277, 2026-10-21: 둘째 표 type 은 Table 로 통합했다.)
import { columnBinding } from "./Column.binding";
import { cellBinding } from "./Cell.binding";
import { rowBinding } from "./Row.binding";
import { tableHeaderBinding } from "./TableHeader.binding";
import { tableBodyBinding } from "./TableBody.binding";
import { tableFooterBinding } from "./TableFooter.binding";
import { tabsBinding } from "./Tabs.binding";
import { tabBinding } from "./Tab.binding";
import { tabListBinding } from "./TabList.binding";
import { tagBinding } from "./Tag.binding";
import { tagListBinding } from "./TagList.binding";
import { tagGroupBinding } from "./TagGroup.binding";
import { textAreaBinding } from "./TextArea.binding";
import { textBinding } from "./Text.binding";
import { textFieldBinding } from "./TextField.binding";
import { otpInputBinding } from "./OtpInput.binding";
import { timeFieldBinding } from "./TimeField.binding";
import { toastBinding } from "./Toast.binding";
import { toggleButtonBinding } from "./ToggleButton.binding";
import { toggleButtonGroupBinding } from "./ToggleButtonGroup.binding";
import { toolbarBinding } from "./Toolbar.binding";
import { tooltipBinding } from "./Tooltip.binding";
import { treeBinding } from "./Tree.binding";
import { treeItemBinding } from "./TreeItem.binding";
import {
  sideNavBinding,
  sideNavHeaderBinding,
  sideNavItemBinding,
  sideNavItemContentBinding,
  sideNavItemLinkBinding,
  sideNavPanelBinding,
  sideNavSectionBinding,
} from "./SideNav.binding";
import {
  resizableHandleBinding,
  resizablePanelBinding,
  resizablePanelGroupBinding,
} from "./Resizable.binding";
import { filterBarBinding, filterChipBinding } from "./FilterBar.binding";
import {
  stepBinding,
  stepListBinding,
  stepperBinding,
} from "./StepList.binding";
import {
  eventCalendarBinding,
  eventCalendarViewBinding,
  eventCalendarEventBinding,
} from "./EventCalendar.binding";
import { ganttBinding } from "./Gantt.binding";
import { timelineBinding, timelineItemBinding } from "./Timeline.binding";
import { ratingBinding } from "./Rating.binding";
import {
  cascaderBinding,
  cascaderItemBinding,
  cascaderListBinding,
} from "./Cascader.binding";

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
const PRIMITIVE_BINDINGS: Readonly<Record<string, PrimitiveBinding>> = {
  PreviewTrigger: previewTriggerBinding,
  TokenField: tokenFieldBinding,
  TokenInput: tokenInputBinding,
  Token: tokenBinding,
  Sheet: sheetBinding,
  SheetTrigger: sheetTriggerBinding,
  SheetOverlay: sheetOverlayBinding,
  SheetBackdrop: sheetBackdropBinding,
  SheetContent: sheetContentBinding,
  // family ① primitives/actions
  Badge: badgeBinding,
  Breadcrumbs: breadcrumbsBinding,
  // ADR-912 projection 3 cutover (2026-06-15): Breadcrumb projection sub-part (Pattern B —
  //   canonical element 부재, projection 전용 SceneNode). internal source, Skia=breadcrumb_crumb
  //   (replace, label+separator). DOM=부모 Breadcrumbs self-compose(독립 노드 0). DELEGATING 불요.
  Breadcrumb: breadcrumbBinding,
  Button: buttonBinding,
  LinkButton: linkButtonBinding,
  LabeledValue: labeledValueBinding,
  ActionButton: actionButtonBinding,
  ActionButtonGroup: actionButtonGroupBinding,
  Icon: iconBinding,
  IllustratedMessage: illustratedMessageBinding,
  Illustration: illustrationBinding,
  Link: linkBinding,
  Separator: separatorBinding,
  // ADR-238 Phase 2 — 목록 section 층 (RAC section + Header).
  Header: headerBinding,
  ListBoxSection: listBoxSectionBinding,
  MenuSection: menuSectionBinding,
  GridListSection: gridListSectionBinding,
  // ADR-912 위험군 해소(선행-3/4): TEXT_LEAF 순수 텍스트 leaf (internal source, DOM generic, Skia box+text)
  Text: textBinding,
  Heading: headingBinding,
  Paragraph: paragraphBinding,
  // ADR-912 위험군 해소: TEXT_LEAF box형 mono (fontFamily generic 보강 후 등록)
  Code: codeBinding,
  Kbd: kbdBinding,
  // ADR-256 Phase 5g: a keyboard shortcut (RAC Keyboard — a MenuItem's shortcut).
  Keyboard: keyboardBinding,
  // ADR-256 Phase 6a: RAC Group (a field's control box, a column header's group).
  Group: groupBinding,
  // ADR-256 Phase 5g: a menu item that opens a submenu (RAC SubmenuTrigger).
  SubmenuTrigger: submenuTriggerBinding,
  // S2 체크리스트 §9.3: an unavailable menu item opening a help popover (S2 UnavailableMenuItemTrigger).
  UnavailableMenuItemTrigger: unavailableMenuItemTriggerBinding,
  // ADR-256 Phase 6g: a text field filtering the collection beside it (RAC Autocomplete).
  Autocomplete: autocompleteBinding,
  // ADR-912 위험군 해소(선행-6): field/form 라벨 leaf (부모 의존 4단계 변형은 dispatch 직교)
  Label: labelBinding,
  // ADR-912 위험군 해소(선행-6): compound 보조 설명 leaf (TEXT_LEAF 동형, 부모 변형 0, weight 400)
  Description: descriptionBinding,
  // ADR-256 Phase 8c: RAC DisclosurePanel (the reference `Disclosure > Heading + DisclosurePanel`).
  DisclosurePanel: disclosurePanelBinding,
  // 2026-11-18: S2 DisclosureHeader (the title Heading's row).
  DisclosureHeader: disclosureHeaderBinding,
  ToggleButton: toggleButtonBinding,
  ToggleButtonGroup: toggleButtonGroupBinding,
  Toolbar: toolbarBinding,
  // ADR-912 단계 5 선행-1: button-like RAC leaf (box+text generic)
  FileTrigger: fileTriggerBinding,
  // ADR-201 Phase 3 (2026-09-17): 대용량 파일 업로드 compound. internal source (RAC 에 없음),
  //   renderer "fileupload". 자식 DropZone/FileTrigger/frame(Text+ProgressBar) 는 origin template 의 자식 노드다.
  FileUpload: fileUploadBinding,
  ImageCropper: imageCropperBinding,
  // ADR-314: S2 Skeleton — an element-less loading context; its content draws the loading look.
  Skeleton: skeletonBinding,
  // S2 체크리스트 부록 D.2 (2026-11-24): S2 ImageCoordinator — an element-less context revealing its
  //   Images together.
  ImageCoordinator: imageCoordinatorBinding,
  // ADR-314 Phase 4: S2 SkeletonCollection — a CardView's loading placeholder items (Card template).
  SkeletonCollection: skeletonCollectionBinding,
  // ADR-912 진로 1번: 상태 표시 dot+label internal leaf (status_light escape, replace)
  StatusLight: statusLightBinding,
  // ADR-912 진로 1번: 사용자 아바타 circle+image internal leaf (avatar escape, replace — image 미generic)
  Avatar: avatarBinding,
  // ADR-912 R7 G1-a/b: container shell catalog cutover (internal/div, generic box shell + 자식
  //   Avatar/Card/Table self-draw). spec.render.shapes Skia fallback 제거 → buildCatalogShapes.
  AvatarGroup: avatarGroupBinding,
  // ADR-912 container shell 3 (2026-06-04): box형 시맨틱 컨테이너 leaf (internal source, generic
  //   box 시각). spec.render.shapes Skia fallback 제거. SHELL_ONLY(Body) 또는 자식 무관
  //   bg(Nav) → buildCatalogShapes box 만으로 spec parity. List 는 샘플 text 때문에 별도 보류.
  body: bodyBinding,
  Nav: navBinding,
  // ADR-912 R7 G1-c (2026-06-15): 페이지네이션 컨테이너 (internal source, generic box shell). origin
  //   template 의 자식 Button×5 노드 → 런타임 항상 _hasChildren=true → standalone 버튼군 dead, 컨테이너
  //   box(flex row)만 live (AvatarGroup/CardView 동형). staticSelectors 7개는 generate-css
  //   TEXT_LEAF_META.composition 으로 전달(Link rootSelectors 선례). variant/size accepts.
  Pagination: paginationBinding,
  // ADR-912 R7 G1-c (2026-06-15): 버튼 묶음 컨테이너 (internal source, 투명 generic shell). origin
  //   template 의 자식 Button×2(Cancel/Save) 노드 → 런타임 항상 _hasChildren=true → standalone box 분기
  //   dead, 자식 Button self-draw (AvatarGroup/Pagination 동형). variant default 전부 transparent →
  //   투명 box shell. layout(flex/gap)은 origin template 의 layout · visual. size/orientation/align/isDisabled accepts.
  ButtonGroup: buttonGroupBinding,
  // ADR-912 internal 4 slice (2026-06-04): 인라인 알림 box leaf (internal source, generic box+border
  //   시각, staticAttrs role="alert"). render.shapes shell-only → buildCatalogShapes box+border parity.
  InlineAlert: inlineAlertBinding,
  // ADR-912 §2-5 collapse proof (2026-06-10): Disclosure 컨테이너 (internal source, renderer=
  //   "disclosure"). Canvas 는 빈 shell (variant 없음, hasVisibleBg=false). DOM=delegatedDom
  //   `disclosure` 위임(DELEGATING_INTERNAL_RENDERERS — RAC Disclosure 안에 자식 노드, 펼침 상태).
  Disclosure: disclosureBinding,
  // S2와 같은 Accordion 이름을 사용한다. DOM은 RAC DisclosureGroup에 위임하고,
  // Canvas와 생성 CSS는 COMPONENT_RULES_TABLE.Accordion을 소비한다.
  Accordion: accordionBinding,
  Carousel: carouselBinding,
  CarouselTrack: carouselTrackBinding,
  CarouselSlide: carouselSlideBinding,
  // family ② fields
  TextField: textFieldBinding,
  OtpInput: otpInputBinding,
  // ADR-912 단계 5 선행-1: multi-line field RAC leaf (box+text generic, _hasChildren shell)
  TextArea: textAreaBinding,
  NumberField: numberFieldBinding,
  SearchField: searchFieldBinding,
  DateField: dateFieldBinding,
  TimeField: timeFieldBinding,
  ColorField: colorFieldBinding,
  // ADR-912 Color cutover: leaf 5종은 box-only, container 2종은 origin template 의 자식 노드를 그리는
  //   shell-only container 로 catalog 등록. ColorPicker/ColorSwatchPicker DOM 은 delegatedDom 위임.
  ColorPicker: colorPickerBinding,
  ColorSwatch: colorSwatchBinding,
  ColorArea: colorAreaBinding,
  ColorWheel: colorWheelBinding,
  ColorSlider: colorSliderBinding,
  // ADR-258 Phase 2: the Color controls' parts are RAC's — the handle (ColorArea · ColorSlider's
  //   SliderTrack · ColorWheel) and the wheel's ring.
  ColorThumb: colorThumbBinding,
  ColorWheelTrack: colorWheelTrackBinding,
  ColorSwatchPicker: colorSwatchPickerBinding,
  // ADR-256 Phase 5b: the picker's item (RAC ColorSwatchPickerItem — the ColorSwatch inside).
  ColorSwatchPickerItem: colorSwatchPickerItemBinding,
  // ADR-256 Phase 5e: the selected item's mark (RAC SelectionIndicator — a Tab's bar).
  SelectionIndicator: selectionIndicatorBinding,
  // ADR-256 Phase 8a: a Popover's · Tooltip's arrow (RAC OverlayArrow — placed from the trigger).
  OverlayArrow: overlayArrowBinding,
  Form: formBinding,
  // ADR-912 childSpec→catalog cutover (2026-06-15): Form 필드 그룹 슬롯 컨테이너 sub-part
  //   (두 번째 childSpec 제거). internal/div shell, layout 은 origin template 의 layout · visual.
  // ADR-912 R6 (2026-06-15): Card 본체 S2 재설계 catalog cutover. variant=primary/secondary/
  //   tertiary/quiet(구 cardType/isQuiet 흡수). internal/div shell + variant 별 배경/테두리.
  Card: cardBinding,
  // ADR-912 childSpec→catalog cutover (2026-06-15): Card 4 자식 슬롯 컨테이너 sub-part 일괄
  //   (FormField 동형 — Card.spec.childSpecs 제거). internal/div shell, layout 은 origin
  //   template 의 layout · visual.
  CardPreview: cardPreviewBinding,
  // ADR-256 Phase 10 (2026-10-11): S2 `Content` · `Footer` — the Card's sections (were CardContent ·
  //   CardFooter; CardHeader removed) and the InlineAlert's body. Shared types; the owner arranges them.
  Content: contentBinding,
  Footer: footerBinding,
  // ADR-912 R7 G1-b (2026-06-15): Card 그리드/워터폴 컬렉션 컨테이너 (AvatarGroup 동형 — 빈 셸,
  //   자식 Card self-draw). internal/div shell, layout(flex/wrap/gap)은 origin template 의 layout · visual.
  CardView: cardViewBinding,
  // ADR-194 (2026-09-08): 데이터 시각화 leaf. internal source(RAC 에 chart primitive 없음) +
  //   skiaPrimitive "chart_scene". 기하는 packages/rendering/src/chart 의 computeChartScene 단일
  //   source 이고 DOM(Chart.tsx SVG)/Skia 는 좌표를 복사만 한다.
  Chart: chartBinding,
  // ADR-912 위험군 해소(선행-6): field/form validation 에러 메시지 leaf (TEXT_LEAF 동형, 부모 데이터
  //   의존 0, weight 400 negative 색, measure 는 부모 height 분기로 catalog 직교)
  FieldError: fieldErrorBinding,
  // ADR-912 위험군 해소(선행-6): field 입력 영역 자식 leaf (rac source — RAC <Input> 이 부모 TextField
  //   controller slot 소비, generic box+text 시각). createInput 단독 factory 없음(자식 sub-part 전용).
  Input: inputBinding,
  // ADR-912 6 registry collapse T1 (2026-06-11): 데이터 매핑 internal leaf (Canvas 시각 0).
  //   palette 미노출(데이터 매핑, PALETTE_ORDER 비포함). DOM=delegatedDom `field` 위임
  //   (`DataField`). Canvas 는 빈 노드. escape 불필요(특수 shape 0).
  Field: fieldBinding,
  // family ③ selection
  Checkbox: checkboxBinding,
  CheckboxGroup: checkboxGroupBinding,
  // ADR-251: 그룹의 항목 묶음 (TagList 동형 — 그룹 DOM 이 self-compose, 자기 rule 없음).
  CheckboxItems: checkboxItemsBinding,
  Radio: radioBinding,
  RadioGroup: radioGroupBinding,
  RadioItems: radioItemsBinding,
  // ADR-259 Phase 3: a field's label row (Label + ContextualHelp — S2 FieldLabel).
  FieldLabel: fieldLabelBinding,
  Switch: switchBinding,
  // 2026-10-04: toggle 의 indicator 상자 노드 (부모 DOM 이 흡수, 자기 rule 없음 — 값은 부모 rule).
  CheckboxIndicator: checkboxIndicatorBinding,
  // ADR-256 Phase 3: Checkbox 의 누르는 자리 (RAC CheckboxButton — 행 배치는 Checkbox rule).
  CheckboxButton: checkboxButtonBinding,
  // ADR-256 Phase 3: Switch 의 누르는 자리 (RAC SwitchButton — 행 배치는 Switch rule).
  SwitchButton: switchButtonBinding,
  // ADR-256 Phase 3: Radio 의 누르는 자리 (RAC RadioButton — 행 배치는 Radio rule).
  RadioButton: radioButtonBinding,
  RadioIndicator: radioIndicatorBinding,
  SwitchIndicator: switchIndicatorBinding,
  // ADR-256 Phase 5h: a TreeItem's row content (RAC TreeItemContent — no element of its own).
  TreeItemContent: treeItemContentBinding,
  ActionBar: actionBarBinding,
  SelectBoxGroup: selectBoxGroupBinding,
  SelectBox: selectBoxBinding,
  Slider: sliderBinding,
  RangeSlider: rangeSliderBinding,
  SegmentedControl: segmentedControlBinding,
  SegmentedControlItem: segmentedControlItemBinding,
  // ADR-256 Phase 7c: a Slider's parts are RAC's — SliderTrack (the S2 row) > SliderTrackBar (S2
  //   `upperTrack`, 2026-11-18) > SliderFill · SliderThumb.
  SliderTrack: sliderTrackBinding,
  SliderTrackBar: sliderTrackBarBinding,
  // (S2 `labelContainer` · field input `div` — the Slider's two rows, 2026-11-18.)
  SliderLabelContainer: sliderLabelContainerBinding,
  SliderFieldInput: sliderFieldInputBinding,
  SliderFill: sliderFillBinding,
  SliderThumb: sliderThumbBinding,
  // ADR-256 Phase 7: a ProgressBar's · Meter's track (`div.bar`) and fill (`div.fill`) nodes.
  ProgressBarTrack: progressBarTrackBinding,
  // ADR-256 Phase 7a: the fill in a ProgressBar's track (its width `{percentage}%`).
  ProgressBarFill: progressBarFillBinding,
  MeterTrack: meterTrackBinding,
  // ADR-256 Phase 7b: the fill in a Meter's track (its width `{percentage}%`).
  MeterFill: meterFillBinding,
  // 값 글자 leaf (ADR-256 Phase 7 — ProgressBar · Meter 는 `{valueText}`, SliderOutput 은 RAC 의 값 글자).
  //   binding 필수 — 누락 시 resolveEditContract value 선택 크래시(entry.binding.props.accepts).
  MeterValue: meterValueBinding,
  ProgressBarValue: progressBarValueBinding,
  SliderOutput: sliderOutputBinding,
  // ADR-912 진로 1번: 원형 진행률 internal leaf (value_fill_arc escape, replace — arc 미generic).
  //   leaf(children:[]) + value/size props → DOM=INTERNAL_RENDERERS["progresscircle"](SVG ring).
  ProgressCircle: progressCircleBinding,
  // ProgressBar · Meter — ADR-256 Phase 7a · 7b: 노드 트리 (RAC ProgressBar · Meter 가 자식 노드를 그린다).
  ProgressBar: progressBarBinding,
  Meter: meterBinding,
  // family ④ collections (internal source — composition wrapper + useCollectionData)
  ListBox: listBoxBinding,
  ListBoxItem: listBoxItemBinding,
  Menu: menuBinding,
  Select: selectBinding,
  // ADR-912 R1 Select family rebuild (2026-06-12): field-trigger 공용 sub-part 3종.
  //   ComboBoxWrapper/Input/Trigger + Search* synthetic 7 alias 를 factory retype 으로 합류 →
  //   BUILDER_ALIAS_MAP 해체. DOM=부모 RAC self-compose(독립 노드 0), Skia=generic box/text +
  //   icon_font escape (MeterValue 동형 비대칭).
  SelectValue: selectValueBinding,
  ComboBox: comboBoxBinding,
  Tabs: tabsBinding,
  // ADR-912 projection 3 cutover (2026-06-15): Tab/TabList projection sub-part (TableCell/TableRow
  //   Pattern B 동형 — canonical element 부재, projection 전용 SceneNode). internal source,
  //   Skia=generic box+text + tab_indicator(append) / tablist_divider(append). DOM=부모 Tabs
  //   self-compose(독립 노드 0). DELEGATING 불요.
  Tab: tabBinding,
  TabList: tabListBinding,
  Tag: tagBinding,
  TagList: tagListBinding,
  TagGroup: tagGroupBinding,
  GridList: gridListBinding,
  GridListItem: gridListItemBinding,
  // family ⑤ Tree·Table (internal source — composition wrapper + useCollectionData, 재귀/2D)
  Tree: treeBinding,
  TreeItem: treeItemBinding,
  // ADR-300: S2 SideNav · SideNavPanel on RAC NavigationTree (`SideNav.binding.ts`).
  SideNavPanel: sideNavPanelBinding,
  SideNav: sideNavBinding,
  SideNavItem: sideNavItemBinding,
  SideNavItemContent: sideNavItemContentBinding,
  SideNavItemLink: sideNavItemLinkBinding,
  SideNavSection: sideNavSectionBinding,
  SideNavHeader: sideNavHeaderBinding,
  // ADR-318: Resizable 분할창 (`Resizable.binding.ts`).
  ResizablePanelGroup: resizablePanelGroupBinding,
  ResizablePanel: resizablePanelBinding,
  ResizableHandle: resizableHandleBinding,
  // ADR-320: FilterBar · FilterChip (`FilterBar.binding.ts`).
  FilterBar: filterBarBinding,
  FilterChip: filterChipBinding,
  // ADR-323 Phase 2: Timeline · TimelineItem (`Timeline.binding.ts`).
  EventCalendar: eventCalendarBinding,
  Gantt: ganttBinding,
  EventCalendarEvent: eventCalendarEventBinding,
  EventCalendarView: eventCalendarViewBinding,
  Timeline: timelineBinding,
  TimelineItem: timelineItemBinding,
  // ADR-321: StepList · Step (`StepList.binding.ts`).
  StepList: stepListBinding,
  Stepper: stepperBinding,
  Step: stepBinding,
  // ADR-321 Phase 4: Rating (`Rating.binding.ts`).
  Rating: ratingBinding,
  // ADR-322 Phase 1: Cascader · CascaderItem (`Cascader.binding.ts`).
  Cascader: cascaderBinding,
  CascaderItem: cascaderItemBinding,
  // ADR-326 §4.1: the level list box the items sit in.
  CascaderList: cascaderListBinding,
  Table: tableBinding,
  // ADR-912 catalog cutover (Table 자식 트리 Skia 대칭, 2026-06-25): Table 가족의 자식 노드
  //   5종(Column/Cell=text leaf, TableHeader/TableBody/Row=container shell). Canvas 는 rule box+text.
  //   DOM 은 RAC Table 안에서 INTERNAL_RENDERERS (RAC 부품). PALETTE_ORDER 미포함(단독 배치 불가).
  //   (ADR-277, 2026-10-21: S2 이름의 둘째 표 type 은 Table 로 통합 — 그 binding 은 삭제.)
  TableHeader: tableHeaderBinding,
  TableBody: tableBodyBinding,
  // (ADR-315 Phase 5 증분 5c — 합계 행의 바닥글.)
  TableFooter: tableFooterBinding,
  Column: columnBinding,
  Row: rowBinding,
  Cell: cellBinding,
  // family ⑥ overlays (internal source — composition wrapper, portal/overlay, skiaLegacy)
  Dialog: dialogBinding,
  DialogTrigger: dialogTriggerBinding,
  // ADR-255: the Tooltip origin's root (trigger + Tooltip).
  TooltipTrigger: tooltipTriggerBinding,
  // ADR-259 Phase 3: S2 ContextualHelp (RAC DialogTrigger — a quiet Button + its Popover).
  ContextualHelp: contextualHelpBinding,
  MenuTrigger: menuTriggerBinding,
  Modal: modalBinding,
  Popover: popoverBinding,
  Tooltip: tooltipBinding,
  // ADR-912 R7 G1-c: Toast box-shell catalog cutover (좌측 accent bar = toast_accent_bar escape).
  Toast: toastBinding,
  DropZone: dropZoneBinding,
  // family ⑦ date/color (internal source — composition wrapper, 날짜 grid/portal + color shells).
  Calendar: calendarBinding,
  // ADR-256 Phase 9: a calendar month block's `header` (its nav Buttons and CalendarHeading are nodes).
  CalendarHeader: calendarHeaderBinding,
  // ADR-256 Phase 9: RAC CalendarGrid at its month block's offset (its child = the cell template).
  CalendarGrid: calendarGridBinding,
  // ADR-256 Phase 9: a Calendar's month block (repeat template), its RAC heading and RAC cell
  //   (repeat template — the reference starter's `div.month > header + CalendarGrid > CalendarCell`).
  CalendarMonth: calendarMonthBinding,
  CalendarHeading: calendarHeadingBinding,
  CalendarCell: calendarCellBinding,
  // (Decision 13: the weekday cell and the date segment templates RAC draws per day · segment.)
  CalendarHeaderCell: calendarHeaderCellBinding,
  DateSegment: dateSegmentBinding,
  // ADR-256 Phase 9: RAC's month · year pickers (no element — their Select is the header's item).
  CalendarMonthPicker: calendarMonthPickerBinding,
  CalendarYearPicker: calendarYearPickerBinding,
  // ADR-912 deletion-risk(date): DateInput leaf (datefield_segments replace — input box + border +
  //   세그먼트 placeholder text + picker icon). DOM 은 date field 안에서 RAC DateInput
  //   (`domBinding.tsx` `fieldDateInputBinding`, ADR-253).
  DateInput: dateInputBinding,
  RangeCalendar: rangeCalendarBinding,
  DatePicker: datePickerBinding,
  DateRangePicker: dateRangePickerBinding,
};

const SLOTTED_BINDINGS: Readonly<Record<string, PrimitiveBinding>> =
  Object.fromEntries(
    Object.entries(PRIMITIVE_BINDINGS).map(([type, binding]) => [
      type,
      catalogHasSlotContract(type) && !binding.props.accepts.slot
        ? {
            ...binding,
            props: {
              ...binding.props,
              accepts: {
                ...binding.props.accepts,
                slot: RAC_SLOT_PROP,
              },
            },
          }
        : binding,
    ]),
  );

export function getPrimitiveBinding(
  type: string,
): PrimitiveBinding | undefined {
  return SLOTTED_BINDINGS[type];
}

/** lowercase type → PascalCase binding key 역인덱스 (layout 은 `element.type.toLowerCase()` 를 쓴다). */
const LOWERCASE_BINDING_KEY: ReadonlyMap<string, string> = (() => {
  const m = new Map<string, string>();
  for (const k of Object.keys(PRIMITIVE_BINDINGS)) m.set(k.toLowerCase(), k);
  return m;
})();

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
  const bindingKey =
    PRIMITIVE_BINDINGS[typeOrTag] !== undefined
      ? typeOrTag
      : LOWERCASE_BINDING_KEY.get(typeOrTag.toLowerCase());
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
