export { RangeSlider, SliderThumb, type RangeSliderProps } from "./RangeSlider";
export {
  SegmentedControl,
  SegmentedControlItem,
  type SegmentedControlProps,
  type SegmentedControlItemProps,
} from "./SegmentedControl";
export { LinkButton, type LinkButtonProps } from "./LinkButton";
export { LabeledValue, type LabeledValueProps } from "./LabeledValue";
/**
 * Shared Components Index
 *
 * Export all React Aria-based components for use across apps.
 */

// CSS 는 여기서 싣지 않는다 (2026-09-16). Preview · Publish 는 styles/index.css 번들 하나가 싣고,
// 빌더 문서는 사용자 컴포넌트 CSS 를 싣지 않는다 (ADR-305 — 빌더 위젯은 apps/builder/src/builder/styles/widgets/). 컴포넌트 .tsx 도 CSS 를 import 하지 않는다.
// 그전엔 배럴의 foundation.css + .tsx 의 JS import + preview 의 index.css 가 같은 문서에
// 컴포넌트 CSS 61장을 두 번 실었다 (DevTools 취소선 짝 · preview CSS 34% 초과).

// Form Components
export { ActionButton } from "./ActionButton";
export type { ActionButtonProps } from "./ActionButton";
export { ActionButtonGroup } from "./ActionButtonGroup";
export type { ActionButtonGroupProps } from "./ActionButtonGroup";
export { Button } from "./Button";
export { ToggleButton } from "./ToggleButton";
export { ToggleButtonGroup } from "./ToggleButtonGroup";
export type { ToggleButtonGroupExtendedProps } from "./ToggleButtonGroup";
export {
  useToggleButtonGroupEmphasized,
  useToggleButtonGroupIndicator,
} from "./ToggleButtonGroupContext";
export { Checkbox } from "./Checkbox";
export { CheckboxGroup } from "./CheckboxGroup";
export { Radio } from "./Radio";
export { RadioGroup } from "./RadioGroup";
export { Switch } from "./Switch";
export { Slider } from "./Slider";
export { Form } from "./Form";
export {
  Label,
  Text,
  Description,
  FieldError,
  FieldGroup,
  Input,
  DataField,
} from "./Field";
export {
  getNecessityIndicatorSuffix,
  renderNecessityIndicator,
} from "./FieldNecessityIndicator";
export type { NecessityIndicator } from "./FieldNecessityIndicator";
export { FileTrigger } from "./FileTrigger";
export { DropZone } from "./DropZone";

// Date/Time Components

// Color Components
export { ColorArea } from "./ColorArea";
export { ColorField } from "./ColorField";
export { ColorPicker } from "./ColorPicker";
export { ColorSlider } from "./ColorSlider";
export { ColorSwatch } from "./ColorSwatch";
export { ColorSwatchPicker } from "./ColorSwatchPicker";
export { ColorWheel } from "./ColorWheel";

// Collection Components
export { ListBox, ListBoxItem } from "./ListBox";
export { GridList, GridListItem } from "./GridList";
export { MenuButton, MenuItem } from "./Menu";
export { Menu, MenuTrigger, SubmenuTrigger } from "react-aria-components/Menu";
export { UnavailableMenuItemTrigger } from "./UnavailableMenuItemTrigger";
export { TagGroup, Tag } from "./TagGroup";
export { Tree, TreeItem } from "./Tree";
export { default as Table } from "./Table";
export { Tabs, Tab, TabList, TabPanel, Collection } from "./Tabs";

// Navigation Components
export { Link } from "./Link";
export { Breadcrumb } from "./Breadcrumb";
export { Breadcrumbs } from "./Breadcrumbs";
export { Pagination, PaginationContext } from "./Pagination";
export type { PaginationProps } from "./Pagination";

// Layout Components
export { Group } from "./Group";
export { Separator } from "./Separator";
export { Toolbar } from "./Toolbar";
export { Heading, Text as ContentText } from "./Content";
export { Card } from "./Card";
export { Slot } from "./Slot";
export { DisclosurePanel } from "react-aria-components/Disclosure";

// Icon Component
export { Icon } from "./Icon";

// Feedback Components
export { Badge } from "./Badge";
export { ProgressBar } from "./ProgressBar";
export { Chart } from "./Chart";
// ADR-201: 대용량 파일 업로드 compound — publish registry 와 renderFileUpload 가 같은 컴포넌트.
export { FileUpload } from "./FileUpload";
export type { FileUploadProps } from "./FileUpload";
export type { ChartProps } from "./Chart";
export { StatusLight } from "./StatusLight";
export { Avatar } from "./Avatar";
export { ProgressCircle } from "./ProgressCircle";
export { ToastProvider } from "./Toast";
export type {
  ToastOptions,
  ToastPlacement,
  ToastRenderer,
  ToastRenderInput,
  ToastVariant,
} from "./Toast";
export { useToast } from "./ToastContext";
export {
  CollectionState,
  CollectionErrorDisplay,
  CollectionLoadingState,
  CollectionEmptyState,
} from "./CollectionErrorState";

// Overlay Components
export { DialogTrigger } from "./DialogTrigger";
export { Dialog } from "./Dialog";
export { Modal } from "./Modal";
export { Popover } from "./Popover";
export { Tooltip } from "./Tooltip";
export { TooltipTrigger } from "react-aria-components/Tooltip";

export { ActionBar, ActionBarContext } from "./ActionBar";
export type { ActionBarProps } from "./ActionBar";
export { SelectBoxGroup, SelectBox } from "./SelectBoxGroup";
export type { SelectBoxGroupProps, SelectBoxProps } from "./SelectBoxGroup";
