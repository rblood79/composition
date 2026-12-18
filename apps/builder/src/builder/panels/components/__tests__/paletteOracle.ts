// AUTO-CAPTURED palette oracle — ADR-912 6 registry collapse / ComponentList 파생 proof
// 현 ComponentList 정적 배열(contentComp/layoutComp/buttonsComp/formsComp/collectionsComp/dateTimeComp/overlaysComp)이
// 노출하는 palette 항목의 1:1 보존 스냅샷. getPaletteItems() 파생 결과가 이 oracle 과 같아야 회귀 0.
// 순서 = palette UI 표시 순서(category 8 + 항목). 캡처: 2026-06-11 · 재캡처 2026-10-21 (Library 감사 —
// Meter · Menu · Section · AvatarGroup category, CardView 아이콘, overlay 3종 → catalog) ·
// 재캡처 2026-11-09 (S2 · RAC 신규 컴포넌트 11종 — bbca53c78 · 3ca03f661 · 8ac17dc12) ·
// 재캡처 2026-11-28 (Keyboard 제외 — MenuItem 원본의 shortcut 부품, 사용자 결정).
//
// ⚠️ 이 파일을 손으로 수정하지 말 것 — palette 표시가 의도적으로 바뀔 때만 재캡처.
export interface PaletteOracleItem {
  type: string;
  category: string;
  label: string;
  icon: string;
  layoutOnly?: boolean;
  libraryOnly?: boolean;
}

export const PALETTE_ORACLE: readonly PaletteOracleItem[] = [
  {
    type: "Text",
    category: "content",
    label: "text",
    icon: "Text",
  },
  {
    type: "Icon",
    category: "content",
    label: "icon",
    icon: "Smile",
  },
  {
    type: "Separator",
    category: "content",
    label: "separator",
    icon: "SeparatorHorizontal",
  },
  {
    type: "Badge",
    category: "content",
    label: "badge",
    icon: "Star",
  },
  {
    type: "ProgressBar",
    category: "content",
    label: "progress bar",
    icon: "BarChart3",
  },
  {
    type: "Meter",
    category: "content",
    label: "meter",
    icon: "Gauge",
  },
  {
    type: "Skeleton",
    category: "content",
    label: "skeleton",
    icon: "Loader",
  },
  // S2 체크리스트 부록 D.2 (2026-11-24): S2 ImageCoordinator — beside Skeleton.
  {
    type: "ImageCoordinator",
    category: "content",
    label: "image coordinator",
    icon: "Images",
  },
  {
    type: "Avatar",
    category: "content",
    label: "avatar",
    icon: "CircleUser",
  },
  {
    type: "AvatarGroup",
    category: "content",
    label: "avatar group",
    icon: "Users",
  },
  {
    type: "LabeledValue",
    category: "content",
    label: "labeled value",
    icon: "Text",
  },
  {
    type: "StatusLight",
    category: "content",
    label: "status light",
    icon: "CircleDot",
  },
  {
    type: "ActionBar",
    category: "buttons",
    label: "action bar",
    icon: "PanelBottom",
  },
  {
    type: "SelectBoxGroup",
    category: "collections",
    label: "select box group",
    icon: "LayoutGrid",
  },
  {
    type: "InlineAlert",
    category: "content",
    label: "inline alert",
    icon: "AlertTriangle",
  },
  // 295 후속 C9 (사용자 「Toast 컴포넌트가 컴포넌트 패널에 없다」): S2 Toast — InlineAlert 뒤.
  // 2026-11-01: the Library card only (the app's toast shape) — the panel does not insert it.
  {
    type: "Toast",
    category: "content",
    label: "toast",
    icon: "Bell",
    libraryOnly: true,
  },
  {
    type: "ProgressCircle",
    category: "content",
    label: "progress circle",
    icon: "CircleDashed",
  },
  {
    type: "Image",
    category: "content",
    label: "image",
    icon: "ImageIcon",
  },
  {
    type: "IllustratedMessage",
    category: "content",
    label: "illustrated message",
    icon: "ImageIcon",
  },
  {
    type: "Card",
    category: "layout",
    label: "card",
    icon: "AppWindowMac",
  },
  // S2 체크리스트 §9.3 (2026-11-24): S2 AssetCard · UserCard · ProductCard · CollectionCardPreview.
  {
    type: "AssetCard",
    category: "layout",
    label: "asset card",
    icon: "FileImage",
  },
  {
    type: "UserCard",
    category: "layout",
    label: "user card",
    icon: "SquareUser",
  },
  {
    type: "ProductCard",
    category: "layout",
    label: "product card",
    icon: "ShoppingBag",
  },
  {
    type: "CollectionCard",
    category: "layout",
    label: "collection card",
    icon: "Images",
  },
  {
    type: "frame",
    category: "layout",
    label: "frame",
    icon: "GroupIcon",
  },
  {
    type: "Tabs",
    category: "layout",
    label: "tabs",
    icon: "AppWindow",
  },
  {
    type: "Breadcrumbs",
    category: "layout",
    label: "breadcrumbs",
    icon: "ChevronRight",
  },
  // ADR-321: Spectrum StepList (its Steps are placed inside it only).
  {
    type: "StepList",
    category: "layout",
    label: "step list",
    icon: "ListIcon",
  },
  // ADR-321 Phase 3: the StepList with a panel per step.
  {
    type: "Stepper",
    category: "layout",
    label: "stepper",
    icon: "ListIcon",
  },
  {
    type: "Link",
    category: "layout",
    label: "link",
    icon: "Link",
  },
  {
    type: "Nav",
    category: "layout",
    label: "navigation",
    icon: "Menu",
  },
  {
    type: "NavigationMenu",
    category: "layout",
    label: "navigation menu",
    icon: "Menu",
  },
  {
    type: "SideNavPanel",
    category: "layout",
    label: "side nav panel",
    icon: "PanelLeft",
  },
  {
    type: "SideNav",
    category: "layout",
    label: "side nav",
    icon: "ListTree",
  },
  {
    type: "Pagination",
    category: "layout",
    label: "pagination",
    icon: "ChevronsLeftRight",
  },
  {
    type: "Menu",
    category: "layout",
    label: "menu",
    icon: "Menu",
  },
  {
    type: "Accordion",
    category: "layout",
    label: "accordion",
    icon: "ChevronDown",
  },
  {
    type: "Carousel",
    category: "layout",
    label: "carousel",
    icon: "Images",
  },
  {
    type: "Disclosure",
    category: "layout",
    label: "disclosure",
    icon: "ChevronDown",
  },
  // ADR-318: the Resizable split view's Group (its Panels · Handles are placed inside it only).
  {
    type: "ResizablePanelGroup",
    category: "layout",
    label: "resizable panels",
    icon: "Columns2",
  },
  {
    type: "CardView",
    category: "layout",
    label: "card view",
    icon: "Grid",
  },
  {
    type: "Slot",
    category: "layout",
    label: "slot",
    icon: "Layers",
    layoutOnly: true,
  },
  {
    type: "Button",
    category: "buttons",
    label: "button",
    icon: "MousePointer",
  },
  {
    type: "LinkButton",
    category: "buttons",
    label: "link button",
    icon: "Link",
  },
  {
    type: "ActionButton",
    category: "buttons",
    label: "action button",
    icon: "MousePointer",
  },
  // S2 체크리스트 §9.3 (2026-11-23): S2 ActionMenu.
  {
    type: "ActionMenu",
    category: "buttons",
    label: "action menu",
    icon: "Ellipsis",
  },
  {
    type: "ActionButtonGroup",
    category: "buttons",
    label: "action button group",
    icon: "GroupIcon",
  },
  {
    type: "ToggleButton",
    category: "buttons",
    label: "toggle button",
    icon: "ToggleLeft",
  },
  {
    type: "ToggleButtonGroup",
    category: "buttons",
    label: "toggle button group",
    icon: "GroupIcon",
  },
  {
    type: "Toolbar",
    category: "buttons",
    label: "toolbar",
    icon: "Settings",
  },
  {
    type: "Menubar",
    category: "buttons",
    label: "menubar",
    icon: "Settings",
  },
  {
    type: "ButtonGroup",
    category: "buttons",
    label: "button group",
    icon: "GroupIcon",
  },
  {
    type: "TextField",
    category: "forms",
    label: "text field",
    icon: "RectangleEllipsis",
  },
  {
    type: "PasswordInput",
    category: "forms",
    label: "password input",
    icon: "Eye",
  },
  {
    type: "OtpInput",
    category: "forms",
    label: "OTP input",
    icon: "Hash",
  },
  {
    type: "TextArea",
    category: "forms",
    label: "text area",
    icon: "RectangleEllipsis",
  },
  {
    type: "TokenField",
    category: "forms",
    label: "token field",
    icon: "Tags",
  },
  {
    type: "NumberField",
    category: "forms",
    label: "number field",
    icon: "Hash",
  },
  {
    type: "SearchField",
    category: "forms",
    label: "search field",
    icon: "Search",
  },
  {
    type: "Autocomplete",
    category: "forms",
    label: "autocomplete",
    icon: "TextSearch",
  },
  {
    type: "ColorField",
    category: "forms",
    label: "color field",
    icon: "Palette",
  },
  {
    type: "ColorArea",
    category: "forms",
    label: "color area",
    icon: "Blend",
  },
  {
    type: "ColorSlider",
    category: "forms",
    label: "color slider",
    icon: "Rainbow",
  },
  {
    type: "ColorWheel",
    category: "forms",
    label: "color wheel",
    icon: "Disc3",
  },
  {
    type: "ColorSwatch",
    category: "forms",
    label: "color swatch",
    icon: "Palette",
  },
  {
    type: "ColorSwatchPicker",
    category: "forms",
    label: "color swatch picker",
    icon: "LayoutGrid",
  },
  {
    type: "ColorPicker",
    category: "forms",
    label: "color picker",
    icon: "Palette",
  },
  {
    type: "Checkbox",
    category: "forms",
    label: "checkbox",
    icon: "SquareCheck",
  },
  {
    type: "CheckboxGroup",
    category: "forms",
    label: "checkbox group",
    icon: "GroupIcon",
  },
  {
    type: "RadioGroup",
    category: "forms",
    label: "radio group",
    icon: "GroupIcon",
  },
  {
    type: "Select",
    category: "forms",
    label: "select",
    icon: "ChevronDown",
  },
  {
    type: "ComboBox",
    category: "forms",
    label: "combo box",
    icon: "ChevronDown",
  },
  {
    type: "Cascader",
    category: "forms",
    label: "cascader",
    icon: "ChevronDown",
  },
  {
    type: "Switch",
    category: "forms",
    label: "switch",
    icon: "ToggleRight",
  },
  {
    type: "Slider",
    category: "forms",
    label: "slider",
    icon: "SlidersHorizontal",
  },
  {
    type: "Rating",
    category: "forms",
    label: "rating",
    icon: "Star",
  },
  {
    type: "RangeSlider",
    category: "forms",
    label: "range slider",
    icon: "SlidersHorizontal",
  },
  {
    type: "SegmentedControl",
    category: "buttons",
    label: "segmented control",
    icon: "GroupIcon",
  },
  {
    type: "DropZone",
    category: "forms",
    label: "drop zone",
    icon: "Upload",
  },
  {
    type: "FileTrigger",
    category: "forms",
    label: "file trigger",
    icon: "FileUp",
  },
  {
    type: "FileUpload",
    category: "forms",
    label: "file upload",
    icon: "CloudUpload",
  },
  {
    type: "ImageCropper",
    category: "forms",
    label: "image cropper",
    icon: "ImageIcon",
  },
  {
    type: "Form",
    category: "forms",
    label: "form",
    icon: "GroupIcon",
  },
  {
    type: "FilterBar",
    category: "collections",
    label: "filter bar",
    icon: "Funnel",
  },
  {
    type: "Table",
    category: "collections",
    label: "table",
    icon: "TableProperties",
  },
  {
    type: "Gantt",
    category: "collections",
    label: "Gantt",
    icon: "ChartNoAxesGantt",
  },
  {
    type: "ListBox",
    category: "collections",
    label: "list box",
    icon: "ListIcon",
  },
  {
    type: "GridList",
    category: "collections",
    label: "grid list",
    icon: "Grid",
  },
  {
    type: "Tree",
    category: "collections",
    label: "tree",
    icon: "ListTree",
  },
  {
    type: "TagGroup",
    category: "collections",
    label: "tag group",
    icon: "Tag",
  },
  {
    type: "EventCalendar",
    category: "collections",
    label: "event calendar",
    icon: "CalendarDays",
  },
  // ADR-323 Phase 2: Timeline (its items are placed inside it only).
  {
    type: "Timeline",
    category: "collections",
    label: "timeline",
    icon: "GitCommitVertical",
  },
  {
    type: "chart-area",
    category: "charts",
    label: "Area Chart",
    icon: "ChartArea",
  },
  {
    type: "chart-bar",
    category: "charts",
    label: "Bar Chart",
    icon: "BarChart3",
  },
  {
    type: "chart-line",
    category: "charts",
    label: "Line Chart",
    icon: "ChartLine",
  },
  {
    type: "chart-pie",
    category: "charts",
    label: "Pie Chart",
    icon: "ChartPie",
  },
  {
    type: "chart-donut",
    category: "charts",
    label: "Donut Chart",
    icon: "Donut",
  },
  {
    type: "chart-radar",
    category: "charts",
    label: "Radar Chart",
    icon: "Radar",
  },
  {
    type: "chart-radial",
    category: "charts",
    label: "Radial Chart",
    icon: "Gauge",
  },
  {
    type: "chart-scatter",
    category: "charts",
    label: "Scatter Chart",
    icon: "ScatterChart",
  },
  {
    type: "chart-bubble",
    category: "charts",
    label: "Bubble Chart",
    icon: "Bubbles",
  },
  // reaviz 에만 있던 종류 (2026-12-01) — network family.
  {
    type: "chart-venn",
    category: "charts",
    label: "Venn Diagram",
    icon: "Blend",
  },
  {
    type: "chart-wordCloud",
    category: "charts",
    label: "Word Cloud",
    icon: "LetterText",
  },
  // reaviz 에만 있던 종류 (2026-12-01) — geo family (나라 경계 데이터 chunk).
  {
    type: "chart-map",
    category: "charts",
    label: "Map",
    icon: "Earth",
  },
  // ADR-306 Phase 2 — kpi family.
  {
    type: "chart-gauge",
    category: "charts",
    label: "Gauge",
    icon: "Gauge",
  },
  {
    type: "chart-bullet",
    category: "charts",
    label: "Bullet Chart",
    icon: "ChartBarDecreasing",
  },
  {
    type: "chart-dumbbell",
    category: "charts",
    label: "Dumbbell Chart",
    icon: "ChartNoAxesGantt",
  },
  // reaviz 에만 있던 종류 (2026-12-01) — kpi family.
  {
    type: "chart-meter",
    category: "charts",
    label: "Meter",
    icon: "BatteryMedium",
  },
  // ADR-306 Phase 3 — category family.
  {
    type: "chart-lollipop",
    category: "charts",
    label: "Lollipop Chart",
    icon: "ChartBarBig",
  },
  {
    type: "chart-segmented",
    category: "charts",
    label: "Segmented Bar",
    icon: "ChartBarStacked",
  },
  {
    type: "chart-waffle",
    category: "charts",
    label: "Waffle Chart",
    icon: "Grid2x2",
  },
  {
    type: "chart-funnel",
    category: "charts",
    label: "Funnel Chart",
    icon: "Funnel",
  },
  {
    type: "chart-pareto",
    category: "charts",
    label: "Pareto Chart",
    icon: "ChartColumnDecreasing",
  },
  {
    type: "chart-waterfall",
    category: "charts",
    label: "Waterfall Chart",
    icon: "ChartColumnBig",
  },
  {
    type: "chart-sparkline",
    category: "charts",
    label: "Sparkline",
    icon: "Activity",
  },
  // reaviz 에만 있던 종류 (2026-12-01) — category family.
  {
    type: "chart-barList",
    category: "charts",
    label: "Bar List",
    icon: "ChartBar",
  },
  {
    type: "chart-radialArea",
    category: "charts",
    label: "Radial Area Chart",
    icon: "Sun",
  },
  {
    type: "chart-radialScatter",
    category: "charts",
    label: "Radial Scatter Plot",
    icon: "Target",
  },
  {
    type: "chart-radialColumn",
    category: "charts",
    label: "Radial Bar Chart",
    icon: "Flower",
  },
  {
    type: "chart-sonar",
    category: "charts",
    label: "Sonar Chart",
    icon: "AudioWaveform",
  },
  {
    type: "chart-marimekko",
    category: "charts",
    label: "Marimekko Chart",
    icon: "Columns3",
  },
  {
    type: "chart-stream",
    category: "charts",
    label: "Streamgraph",
    icon: "Waves",
  },
  {
    type: "chart-bump",
    category: "charts",
    label: "Bump Chart",
    icon: "TrendingUpDown",
  },
  {
    type: "chart-slope",
    category: "charts",
    label: "Slope Chart",
    icon: "TrendingUp",
  },
  {
    type: "chart-skyline",
    category: "charts",
    label: "Skyline",
    icon: "Building2",
  },
  {
    type: "chart-histogram",
    category: "charts",
    label: "Histogram",
    icon: "ChartColumnIncreasing",
  },
  {
    type: "chart-box",
    category: "charts",
    label: "Box Plot",
    icon: "SlidersVertical",
  },
  {
    type: "chart-beeswarm",
    category: "charts",
    label: "Beeswarm",
    icon: "GripHorizontal",
  },
  {
    type: "chart-ridgeline",
    category: "charts",
    label: "Ridgeline",
    icon: "ChartSpline",
  },
  {
    type: "chart-heatmap",
    category: "charts",
    label: "Heatmap",
    icon: "Grid3x3",
  },
  {
    type: "chart-calendar",
    category: "charts",
    label: "Calendar Heatmap",
    icon: "CalendarDays",
  },
  {
    type: "chart-candlestick",
    category: "charts",
    label: "Candlestick",
    icon: "ChartCandlestick",
  },
  {
    type: "chart-parallel",
    category: "charts",
    label: "Parallel Coordinates",
    icon: "ChartNoAxesCombined",
  },
  // ADR-306 Phase 5 — network family.
  {
    type: "chart-treemap",
    category: "charts",
    label: "Treemap",
    icon: "LayoutDashboard",
  },
  {
    type: "chart-sunburst",
    category: "charts",
    label: "Sunburst",
    icon: "CircleDotDashed",
  },
  {
    type: "chart-sankey",
    category: "charts",
    label: "Sankey Diagram",
    icon: "GitFork",
  },
  {
    type: "chart-chord",
    category: "charts",
    label: "Chord Diagram",
    icon: "Orbit",
  },
  {
    type: "Calendar",
    category: "dateTime",
    label: "calendar",
    icon: "Calendar",
  },
  {
    type: "DatePicker",
    category: "dateTime",
    label: "date picker",
    icon: "CalendarCheck",
  },
  {
    type: "DateRangePicker",
    category: "dateTime",
    label: "date range picker",
    icon: "CalendarDays",
  },
  {
    type: "DateField",
    category: "dateTime",
    label: "date field",
    icon: "CalendarCheck",
  },
  {
    type: "TimeField",
    category: "dateTime",
    label: "time field",
    icon: "Clock2",
  },
  {
    type: "RangeCalendar",
    category: "dateTime",
    label: "range calendar",
    icon: "CalendarDays",
  },
  {
    type: "Dialog",
    category: "overlays",
    label: "dialog",
    icon: "AppWindowMac",
  },
  {
    type: "Command",
    category: "overlays",
    label: "command",
    icon: "Search",
  },
  // S2 체크리스트 §9.3 (2026-11-23): S2 AlertDialog.
  {
    type: "AlertDialog",
    category: "overlays",
    label: "alert dialog",
    icon: "MessageSquareWarning",
  },
  // S2 체크리스트 §9.3 (2026-11-23): S2 CustomDialog · FullscreenDialog.
  {
    type: "CustomDialog",
    category: "overlays",
    label: "custom dialog",
    icon: "AppWindow",
  },
  {
    type: "FullscreenDialog",
    category: "overlays",
    label: "fullscreen dialog",
    icon: "Fullscreen",
  },
  {
    type: "Sheet",
    category: "overlays",
    label: "sheet",
    icon: "PanelBottom",
  },
  {
    type: "Popover",
    category: "overlays",
    label: "popover",
    icon: "AppWindowMac",
  },
  {
    type: "PreviewTrigger",
    category: "overlays",
    label: "preview trigger",
    icon: "Eye",
  },
  {
    type: "ContextualHelp",
    category: "overlays",
    label: "contextual help",
    icon: "CircleHelp",
  },
  {
    type: "Tooltip",
    category: "overlays",
    label: "tooltip",
    icon: "MessageSquare",
  },
];
