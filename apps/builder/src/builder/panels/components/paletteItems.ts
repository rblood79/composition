// ADR-912 6 registry collapse §2-5 #1 — ComponentList 파생 SSOT
//
// 목적: ComponentList 의 7 정적 배열(contentComp/layoutComp/buttonsComp/formsComp/
// collectionsComp/dateTimeComp/overlaysComp = 61 항목)을 catalog entry.panel 파생 +
// PALETTE_ONLY overlay 로 대체. 6 registry 중 #1(Component Panel)을 단일 source 파생으로 collapse.
//
// 구조:
//   - PALETTE_ORDER: palette UI 표시 순서(category 7 + 항목) + source(catalog/overlay) 정본.
//     노출 대상 선별 + 순서를 동시에 표현(catalog 78 중 sub-part 24 는 미포함 = 비노출).
//   - catalog 항목: shared `getPanelMeta(type)` 에서 category/label/icon/layoutOnly 파생.
//   - overlay 항목: catalog 미등록 7(palette O/catalog X) — 별도 catalog 전환은 §2-5-1a(별도 축).
//   - ICON_MAP: panel.icon(string) → lucide 컴포넌트(builder 의존).
//
// 검증: __tests__/paletteItems.test.ts — getPaletteItems() == PALETTE_ORACLE(현 palette 스냅샷)
// 1:1(category/label/icon/layoutOnly/순서). 회귀 0 이 collapse #1 kill criteria.

import {
  AlertTriangle,
  Bell,
  Eye,
  PanelBottom,
  Keyboard,
  Clock2,
  Ellipsis,
  AppWindow,
  AppWindowMac,
  FileImage,
  SquareUser,
  ShoppingBag,
  Images,
  Blend,
  BarChart3,
  ChartArea,
  ChartLine,
  ChartBarDecreasing,
  ChartNoAxesGantt,
  ChartBarBig,
  ChartBarStacked,
  Grid2x2,
  Funnel,
  ChartColumnDecreasing,
  ChartColumnBig,
  Activity,
  Columns2,
  Columns3,
  Waves,
  TrendingUpDown,
  TrendingUp,
  Building2,
  ChartColumnIncreasing,
  SlidersVertical,
  GripHorizontal,
  ChartSpline,
  Grid3x3,
  ChartCandlestick,
  ChartNoAxesCombined,
  LayoutDashboard,
  CircleDotDashed,
  GitFork,
  Orbit,
  Donut,
  Bubbles,
  // reaviz 에만 있던 종류 (2026-12-01).
  ChartBar,
  BatteryMedium,
  AudioWaveform,
  Sun,
  Target,
  // 5단계 D6 — Radial Bar (reaviz `RadialBarChart`).
  Flower,
  // ADR-352 Phase 6 — 통계 · 관계 · 공간 10 종.
  Percent,
  Hexagon,
  Droplets,
  Wind,
  Network,
  Waypoints,
  MapPinned,
  MapPin,
  Route,
  Globe,
  LetterText,
  Earth,
  ChartPie,
  Radar,
  Rainbow,
  Calendar,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronsLeftRight,
  CircleDashed,
  CircleHelp,
  CircleDot,
  GitCommitVertical,
  CircleUser,
  Disc3,
  FileUp,
  CloudUpload,
  Frame,
  Fullscreen,
  Gauge,
  ScatterChart,
  Grid,
  GroupIcon,
  Hash,
  ImageIcon,
  InspectionPanel,
  Layers,
  LayoutGrid,
  Link,
  ListIcon,
  ListTree,
  Loader,
  Menu,
  MessageSquareWarning,
  MessageSquare,
  MousePointer,
  Paintbrush,
  Palette,
  PanelLeft,
  RectangleEllipsis,
  Search,
  TextSearch,
  SeparatorHorizontal,
  Settings,
  SlidersHorizontal,
  Smile,
  Square,
  SquareCheck,
  SquarePlus,
  Star,
  TableProperties,
  Tag,
  Tags,
  Text,
  ToggleLeft,
  ToggleRight,
  Upload,
  Users,
} from "lucide-react";
import {
  CHART_CREATION_VARIANTS,
  getPanelMeta,
  getReusableEntry,
  type PanelMeta,
} from "@composition/shared";

/**
 * 팔레트 category (레이블 · 설명) — 키 순서 = 표시 순서. Components 팔레트와 Navigator
 * Components 탭 (기본 원본 묶음) 이 같이 읽는다.
 */
export const PALETTE_CATEGORIES = {
  content: { label: "Content", description: "Display and indicators" },
  layout: { label: "Layout", description: "Containers and navigation" },
  buttons: { label: "Buttons", description: "Actions and triggers" },
  forms: { label: "Forms", description: "Inputs and controls" },
  collections: { label: "Collections", description: "Lists and data display" },
  charts: { label: "Charts", description: "Data visualization" },
  dateTime: { label: "Date & Time", description: "Date and time pickers" },
  overlays: { label: "Overlays", description: "Dialogs and popups" },
} as const;

/** 카테고리 `Section` 의 id — 본문의 Section 과 패널 머리의 전체 토글이 같이 읽는다. */
export const paletteSectionId = (categoryKey: string) => `comp-${categoryKey}`;

export interface PaletteItem {
  componentType?: string;
  initialProps?: Record<string, unknown>;
  searchLabels?: readonly string[];
  type: string;
  category: string;
  label: string;
  /** lucide 컴포넌트 — panel.icon(string) 매핑 결과. */
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  /** Layout 모드에서만 노출(Slot). */
  layoutOnly?: boolean;
  /**
   * The Library page draws its origin card, but the Components panel does not offer it on a page
   * (user 2026-11-01 — Toast is the app's one toast shape, RAC `MyToastRegion`, not a page element;
   * `toast` Do data shows in it). Swap · slot suggestions leave it out too.
   */
  libraryOnly?: boolean;
}

/**
 * panel.icon(string) → lucide 컴포넌트 매핑.
 * catalog entry.panel.icon 은 패키지 경계(shared 는 lucide 미의존)상 string 으로 저장 →
 * builder 가 lucide 컴포넌트로 해소. 미매핑 string 은 dev 에서 throw(누락 검출).
 */
export const ICON_MAP: Record<
  string,
  React.ComponentType<React.SVGProps<SVGSVGElement>>
> = {
  AlertTriangle,
  Bell,
  Eye,
  PanelBottom,
  Keyboard,
  Clock2,
  Ellipsis,
  AppWindow,
  AppWindowMac,
  FileImage,
  SquareUser,
  ShoppingBag,
  Images,
  Blend,
  BarChart3,
  ChartArea,
  ChartLine,
  ChartBarDecreasing,
  ChartNoAxesGantt,
  ChartBarBig,
  ChartBarStacked,
  Grid2x2,
  Funnel,
  ChartColumnDecreasing,
  ChartColumnBig,
  Activity,
  Columns2,
  Columns3,
  Waves,
  TrendingUpDown,
  TrendingUp,
  Building2,
  ChartColumnIncreasing,
  SlidersVertical,
  GripHorizontal,
  ChartSpline,
  Grid3x3,
  ChartCandlestick,
  ChartNoAxesCombined,
  LayoutDashboard,
  CircleDotDashed,
  GitFork,
  Orbit,
  Donut,
  Bubbles,
  // reaviz 에만 있던 종류 (2026-12-01).
  ChartBar,
  BatteryMedium,
  AudioWaveform,
  Sun,
  Target,
  // 5단계 D6 — Radial Bar (reaviz `RadialBarChart`).
  Flower,
  // ADR-352 Phase 6 — 통계 · 관계 · 공간 10 종.
  Percent,
  Hexagon,
  Droplets,
  Wind,
  Network,
  Waypoints,
  MapPinned,
  MapPin,
  Route,
  Globe,
  LetterText,
  Earth,
  ChartPie,
  Radar,
  Rainbow,
  Calendar,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronsLeftRight,
  CircleDashed,
  CircleHelp,
  CircleDot,
  GitCommitVertical,
  CircleUser,
  Disc3,
  FileUp,
  CloudUpload,
  Frame,
  Fullscreen,
  Gauge,
  ScatterChart,
  Grid,
  GroupIcon,
  Hash,
  ImageIcon,
  InspectionPanel,
  Layers,
  LayoutGrid,
  Link,
  ListIcon,
  ListTree,
  Loader,
  Menu,
  MessageSquareWarning,
  MessageSquare,
  MousePointer,
  Paintbrush,
  Palette,
  PanelLeft,
  RectangleEllipsis,
  Search,
  TextSearch,
  SeparatorHorizontal,
  Settings,
  SlidersHorizontal,
  Smile,
  Square,
  SquareCheck,
  SquarePlus,
  Star,
  TableProperties,
  Tag,
  Tags,
  Text,
  ToggleLeft,
  ToggleRight,
  Upload,
  Users,
};

/**
 * catalog 미등록 7(palette O/catalog X) — builder 측 overlay.
 * §2-5-1a 에서 각 type 의 catalog 전환(C-shell 7 / Image escape)은 별도 축. 본 proof 는
 * ComponentList 파생 메커니즘 증명이 목적이라 palette-only 로 유지.
 * TailSwatch 는 2026-09-04 제거 — ComponentFactory creator 가 없어 추가 자체가 안 되던 dead 항목
 *   (사용자 판정 "컴포넌트에서 제공하지 않는다"). catalog rule/binding/shared 컴포넌트는 별도 정리.
 */
const PALETTE_ONLY: Record<string, Omit<PanelMeta, "placeable">> = {
  Image: { category: "content", label: "image", icon: "ImageIcon" },
  // ADR-912 R6 (2026-06-15): Card 본체 catalog cutover → PALETTE_ONLY overlay 에서 제거,
  //   catalog entry.panel(category layout, AppWindowMac) 파생으로 전환. PALETTE_ORDER source=catalog.
  // 2026-10-21 (Library 감사): AvatarGroup · CardView · ButtonGroup 도 제거 — catalog 에 등록돼 있어
  //   overlay 는 중복이었고 AvatarGroup 은 category 가 (content ↔ layout) 서로 달랐다. catalog 가 정본.
};

/**
 * palette UI 표시 순서 + source 정본. catalog 78 중 sub-part/leaf 24 는 미포함(비노출).
 * AUTO-CAPTURED: 현 ComponentList 정적 배열 순서(2026-06-11). 의도적 변경 시에만 재생성.
 */
const PALETTE_ORDER: ReadonlyArray<{
  type: string;
  source: "catalog" | "overlay";
  libraryOnly?: true;
}> = [
  { type: "Text", source: "catalog" },
  { type: "Icon", source: "catalog" },
  // (Keyboard: 2026-11-28 사용자 결정 — 팔레트 밖. MenuItem 원본의 shortcut 부품이고 속성 「단축키」 가 켠다.)
  { type: "Separator", source: "catalog" },
  { type: "Badge", source: "catalog" },
  { type: "ProgressBar", source: "catalog" },
  // 2026-10-21: Meter 는 값 표시 — ProgressBar 옆 (content). forms 의 Slider 뒤에 있었다.
  { type: "Meter", source: "catalog" },
  { type: "Skeleton", source: "catalog" },
  // S2 체크리스트 부록 D.2 (2026-11-24): S2 ImageCoordinator — beside Skeleton (both element-less contexts).
  { type: "ImageCoordinator", source: "catalog" },
  { type: "Avatar", source: "catalog" },
  { type: "AvatarGroup", source: "catalog" },
  { type: "LabeledValue", source: "catalog" },
  { type: "StatusLight", source: "catalog" },
  { type: "ActionBar", source: "catalog" },
  { type: "SelectBoxGroup", source: "catalog" },
  { type: "InlineAlert", source: "catalog" },
  // 295 후속 C9 (사용자 「Toast 컴포넌트가 컴포넌트 패널에 없다」): S2 Toast 한 장 — InlineAlert 뒤 (content).
  // 2026-11-01 (user — RAC · S2 have no Toast element on a page, only the app's toast shape):
  // the Library card only; the panel does not insert it.
  { type: "Toast", source: "catalog", libraryOnly: true },
  { type: "ProgressCircle", source: "catalog" },
  { type: "Image", source: "overlay" },
  { type: "IllustratedMessage", source: "catalog" },
  { type: "Card", source: "catalog" },
  // S2 체크리스트 §9.3 (6-7): S2 AssetCard · UserCard · ProductCard · CollectionCardPreview.
  { type: "AssetCard", source: "catalog" },
  { type: "UserCard", source: "catalog" },
  { type: "ProductCard", source: "catalog" },
  { type: "CollectionCard", source: "catalog" },
  { type: "frame", source: "catalog" },
  { type: "Tabs", source: "catalog" },
  { type: "Breadcrumbs", source: "catalog" },
  // ADR-321: Spectrum StepList — layout, after Tabs · Breadcrumbs (its Steps are placed inside it only).
  { type: "StepList", source: "catalog" },
  // ADR-321 Phase 3 (결정 2): the StepList with a panel per step.
  { type: "Stepper", source: "catalog" },
  { type: "Link", source: "catalog" },
  { type: "Nav", source: "catalog" },
  { type: "NavigationMenu", source: "catalog" },
  // ADR-300 Phase 4 (사용자 결정 3 (b), 2026-11-03): S2 SideNavPanel · SideNav — the navigation group,
  //   after Nav (S2 lets a SideNav stand alone outside the panel).
  { type: "SideNavPanel", source: "catalog" },
  { type: "SideNav", source: "catalog" },
  // 2026-08-21 결손 보강 — 아래 3종도 TextArea 와 같은 형태였다: catalog panel meta +
  //   factory creator + rendererMap 전용 렌더러를 모두 갖췄는데 본 배열에만 없어 꺼낼 수
  //   없었다(코드 어디에도 제외 사유 없음). creator↔팔레트 전수 대조로 적발.
  // Pagination: 페이지 이동 UI — Breadcrumbs/Link/Nav 내비게이션 묶음 뒤.
  { type: "Pagination", source: "catalog" },
  // 2026-10-21: Menu 는 Navigation 묶음 (layout) — buttons 의 ButtonGroup 뒤에 있었다.
  { type: "Menu", source: "catalog" },
  { type: "Accordion", source: "catalog" },
  { type: "Carousel", source: "catalog" },
  { type: "Disclosure", source: "catalog" },
  // ADR-318: Resizable 분할창 — layout, after the Accordion · Disclosure group (its Panels · Handles
  //   are placed inside it only — Phase 1 places it for the G1 Canvas ↔ Preview check).
  { type: "ResizablePanelGroup", source: "catalog" },
  { type: "CardView", source: "catalog" },
  { type: "Slot", source: "catalog" },
  { type: "Button", source: "catalog" },
  { type: "LinkButton", source: "catalog" },
  { type: "ActionButton", source: "catalog" },
  // S2 체크리스트 §9.3: S2 ActionMenu — the ActionButton's 「more actions」 menu.
  { type: "ActionMenu", source: "catalog" },
  { type: "ActionButtonGroup", source: "catalog" },
  { type: "ToggleButton", source: "catalog" },
  { type: "ToggleButtonGroup", source: "catalog" },
  { type: "Toolbar", source: "catalog" },
  { type: "Menubar", source: "catalog" },
  { type: "ButtonGroup", source: "catalog" },
  { type: "TextField", source: "catalog" },
  { type: "OtpInput", source: "catalog" },
  // TextArea 추가 (2026-08-21). catalog panel meta(forms/"text area"/RectangleEllipsis)와
  //   factory creator(ComponentFactory.createTextArea)는 처음부터 있었는데 본 배열에만 빠져 있어
  //   **팔레트에서 꺼낼 수가 없었다** — 2026-06-11 AUTO-CAPTURE 당시 구 정적 배열에 없던 것이
  //   그대로 굳은 결손이지 의도적 비노출이 아니다(sub-part/leaf 미포함 규칙과 무관: TextArea 는
  //   placeable top-level field). TextField 바로 뒤 = field 패밀리 자연 순서.
  { type: "TextArea", source: "catalog" },
  { type: "TokenField", source: "catalog" },
  { type: "NumberField", source: "catalog" },
  { type: "SearchField", source: "catalog" },
  // ADR-256 Phase 6g: RAC Autocomplete (SearchField + ListBox) — after its text field.
  { type: "Autocomplete", source: "catalog" },
  // ColorField: field 패밀리 형제(TextField/TextArea/NumberField/SearchField) 뒤.
  { type: "ColorField", source: "catalog" },
  // ADR-258 Phase 3 (사용자 결정 3): the Color controls after ColorField — each origin is the
  //   reference tree (thumb · track nodes).
  { type: "ColorArea", source: "catalog" },
  { type: "ColorSlider", source: "catalog" },
  { type: "ColorWheel", source: "catalog" },
  // ADR-295 후속 C3 (사용자 「컴포넌트 패널에 없다」): S2 ColorSwatch · ColorSwatchPicker — the Color
  //   family after its controls (the picker's origin is the reference tree: items × ColorSwatch).
  { type: "ColorSwatch", source: "catalog" },
  { type: "ColorSwatchPicker", source: "catalog" },
  { type: "ColorPicker", source: "catalog" },
  { type: "Checkbox", source: "catalog" },
  { type: "CheckboxGroup", source: "catalog" },
  { type: "RadioGroup", source: "catalog" },
  { type: "Select", source: "catalog" },
  { type: "ComboBox", source: "catalog" },
  // ADR-322 Phase 1: Cascader — beside ComboBox (Select's closed field + a hierarchy).
  { type: "Cascader", source: "catalog" },
  { type: "Switch", source: "catalog" },
  { type: "Slider", source: "catalog" },
  // ADR-321 Phase 4: Spectrum Rating — beside Slider.
  { type: "Rating", source: "catalog" },
  { type: "RangeSlider", source: "catalog" },
  { type: "SegmentedControl", source: "catalog" },
  { type: "DropZone", source: "catalog" },
  { type: "FileTrigger", source: "catalog" },
  // ADR-201 (2026-09-17): 대용량 파일 업로드 compound — DropZone/FileTrigger 뒤.
  { type: "FileUpload", source: "catalog" },
  { type: "ImageCropper", source: "catalog" },
  { type: "Form", source: "catalog" },
  // ADR-320: the filter bar — before the lists it filters (「필터 바 추가」 puts it before its list).
  { type: "FilterBar", source: "catalog" },
  { type: "Table", source: "catalog" },
  // ADR-334: Gantt is its own type (it was a Table creation variant).
  { type: "Gantt", source: "catalog" },
  { type: "ListBox", source: "catalog" },
  { type: "GridList", source: "catalog" },
  { type: "Tree", source: "catalog" },
  { type: "TagGroup", source: "catalog" },
  // ADR-323 Phase 2: Timeline — an ordered history strip (its items are placed inside it only).
  { type: "EventCalendar", source: "catalog" },
  { type: "Timeline", source: "catalog" },
  // ADR-194 (2026-09-08): 차트. catalog 등록 컴포넌트라 source="catalog".
  // (ADR-277, 2026-10-21: 「table view」 overlay 항목은 「table」 로 통합 — 표는 하나.)
  { type: "Chart", source: "catalog" },
  { type: "Calendar", source: "catalog" },
  { type: "DatePicker", source: "catalog" },
  { type: "DateRangePicker", source: "catalog" },
  { type: "DateField", source: "catalog" },
  { type: "TimeField", source: "catalog" },
  { type: "RangeCalendar", source: "catalog" },
  { type: "Dialog", source: "catalog" },
  { type: "Command", source: "catalog" },
  // S2 체크리스트 §9.3: S2 AlertDialog — the Dialog for confirmations · errors.
  { type: "AlertDialog", source: "catalog" },
  // S2 체크리스트 §9.3: S2 CustomDialog · FullscreenDialog.
  { type: "CustomDialog", source: "catalog" },
  { type: "FullscreenDialog", source: "catalog" },
  { type: "Sheet", source: "catalog" },
  { type: "Popover", source: "catalog" },
  { type: "PreviewTrigger", source: "catalog" },
  // ADR-259 Phase 3 (사용자 결정 2): S2 ContextualHelp — the overlay group, after Popover.
  { type: "ContextualHelp", source: "catalog" },
  { type: "Tooltip", source: "catalog" },
];

function resolveIcon(
  iconName: string,
): React.ComponentType<React.SVGProps<SVGSVGElement>> {
  const Icon = ICON_MAP[iconName];
  if (!Icon) {
    throw new Error(
      `[paletteItems] 미매핑 lucide icon: "${iconName}". ICON_MAP 에 추가 필요.`,
    );
  }
  return Icon;
}

/**
 * ComponentList palette 항목 파생. 6 registry collapse #1 의 단일 source.
 * - catalog 항목: getPanelMeta(type) 파생 (category/label/icon/layoutOnly).
 * - overlay 항목: PALETTE_ONLY 명시 메타.
 * 순서 = PALETTE_ORDER(palette UI 표시 순서).
 */
export function getPaletteItems(): PaletteItem[] {
  return PALETTE_ORDER.flatMap(({ type, source, libraryOnly }) => {
    const meta =
      source === "catalog"
        ? // ADR-148 Phase 1: 동명 primitive/reusable 공존 type(Toolbar/Form)은 placeable
          //   단일성에 따라 reusable entry 가 palette 정본 — reusable 우선, 그 외 primitive.
          (getReusableEntry(type)?.panel ?? getPanelMeta(type))
        : { ...PALETTE_ONLY[type], placeable: true as const };
    if (!meta) {
      throw new Error(
        `[paletteItems] PALETTE_ORDER type "${type}" 의 panel 메타 없음 (catalog 미등록).`,
      );
    }
    const variants =
      type === "Chart" ? CHART_CREATION_VARIANTS : meta.creationVariants;
    if (variants) {
      return variants.map((variant): PaletteItem => ({
        type: variant.paletteId,
        componentType: type,
        category: meta.category,
        label: variant.label,
        icon: resolveIcon(variant.icon),
        searchLabels: variant.searchLabels,
        initialProps: variant.initialProps,
      }));
    }
    const item: PaletteItem = {
      type,
      category: meta.category,
      label: meta.label,
      icon: resolveIcon(meta.icon),
    };
    if (meta.layoutOnly) item.layoutOnly = true;
    if (libraryOnly) item.libraryOnly = true;
    return item;
  });
}
