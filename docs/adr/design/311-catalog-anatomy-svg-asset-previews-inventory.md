# ADR-311 G0 — 팔레트 항목 전수표

> 2026-12-31 · 커밋 `c16a328e36` · `apps/builder/tests/adr311/g0Inventory.browser.test.ts` 의 출력에서 만들었다. 결론은 [상세 설계 §10](311-catalog-anatomy-svg-asset-previews-breakdown.md).

- **표본**: 팔레트가 넣는 모양 그대로 (Chart 는 종류별 표본 행, Icon 은 고정 글리프, Gantt 는 원본의 고정 날짜). overlay 를 `isOpen` 으로 열 수 있는 항목은 연 상태다.
- **구조 출처**: root type 이름이 설치본 `react-aria-components` 1.22.1 의 export 에 있으면 RAC, 없으면 composition 이다. 부품마다의 역할 이름 대응은 Phase 2 가 type 단위 표로 만든다.
- **root 폭 / 높이**: 엔진 입력에서 읽었다. 고정 = 길이, 최소 = `min-*` 길이, 부모 = 100%, 내용 = 그 밖. 숫자는 고정 · 최소에만 단다.
- **치수를 달 첫 부품**: 문서 순서에서 폭이나 높이가 고정 · 최소인 첫 노드.
- **그리기 조각**: 최종 노드 데이터의 box · text · path … 수. SVG 요소 수의 하한이다.
- **조립 ms**: 문서를 풀고 배치해 노드 데이터까지 만드는 시간 (3회 중앙값, Apple M4 Pro). SVG 출력은 아직 없으므로 하한이다.

## content — 16개

| 항목               | root type          | 구조 출처   | root 폭 / 높이 | root 여백 · 간격 | 치수를 달 첫 부품 | 반복 부품 | 노드 안 부품   | 표본 조건 | 그리기 조각 | 조립 ms (×1 / CPU 4배) |
| ------------------ | ------------------ | ----------- | -------------- | ---------------- | ----------------- | --------- | -------------- | --------- | ----------: | ---------------------: |
| Text               | Text               | RAC         | 내용 / 내용    | —                | —                 | —         | —              | —         |           2 |              1.0 / 5.5 |
| Icon               | Icon               | composition | 고정 / 고정    | —                | Icon              | —         | —              | —         |           1 |              0.5 / 2.4 |
| Separator          | Separator          | RAC         | 내용 / 고정    | —                | Separator         | —         | —              | —         |           1 |              0.3 / 1.2 |
| Badge              | Badge              | composition | 내용 / 최소    | 여백·간격        | Badge             | —         | —              | —         |           2 |              0.7 / 3.7 |
| ProgressBar        | ProgressBar        | RAC         | 최소 / 내용    | 간격             | ProgressBar       | —         | —              | —         |           8 |              1.4 / 7.3 |
| Meter              | Meter              | RAC         | 최소 / 내용    | 간격             | Meter             | —         | —              | —         |           8 |              1.2 / 5.3 |
| Skeleton           | Skeleton           | composition | 부모 / 고정    | —                | Skeleton          | —         | —              | —         |           1 |              0.3 / 0.9 |
| ImageCoordinator   | ImageCoordinator   | composition | 부모 / 고정    | —                | ImageCoordinator  | —         | —              | —         |           1 |              0.2 / 0.9 |
| Avatar             | Avatar             | composition | 고정 / 고정    | —                | Avatar            | —         | —              | —         |           2 |              0.4 / 1.7 |
| AvatarGroup        | AvatarGroup        | composition | 내용 / 내용    | 여백             | Avatar            | Avatar    | —              | 반복      |          12 |              0.9 / 3.5 |
| LabeledValue       | LabeledValue       | composition | 부모 / 내용    | —                | —                 | —         | —              | —         |           6 |              0.7 / 4.7 |
| StatusLight        | StatusLight        | composition | 내용 / 내용    | 간격             | —                 | —         | —              | —         |           3 |              0.3 / 1.9 |
| InlineAlert        | InlineAlert        | composition | 부모 / 내용    | 여백·간격        | —                 | —         | —              | —         |           6 |              1.1 / 5.7 |
| ProgressCircle     | ProgressCircle     | composition | 고정 / 고정    | —                | ProgressCircle    | —         | ProgressCircle | —         |           5 |              0.3 / 1.9 |
| Image              | Image              | composition | 부모 / 고정    | —                | Image             | —         | —              | —         |           1 |              0.3 / 1.1 |
| IllustratedMessage | IllustratedMessage | composition | 부모 / 내용    | —                | Illustration      | —         | —              | —         |           7 |              0.8 / 3.3 |

## layout — 22개

| 항목                | root type           | 구조 출처   | root 폭 / 높이 | root 여백 · 간격 | 치수를 달 첫 부품   | 반복 부품             | 노드 안 부품 | 표본 조건    | 그리기 조각 | 조립 ms (×1 / CPU 4배) |
| ------------------- | ------------------- | ----------- | -------------- | ---------------- | ------------------- | --------------------- | ------------ | ------------ | ----------: | ---------------------: |
| Card                | Card                | composition | 고정 / 내용    | —                | Card                | —                     | —            | —            |          13 |             2.0 / 10.3 |
| AssetCard           | Card                | composition | 고정 / 내용    | —                | Card                | —                     | —            | —            |          10 |             5.5 / 24.6 |
| UserCard            | Card                | composition | 고정 / 내용    | —                | Card                | —                     | —            | —            |          15 |              1.8 / 8.1 |
| ProductCard         | Card                | composition | 고정 / 내용    | —                | Card                | —                     | —            | —            |          14 |              2.2 / 9.5 |
| CollectionCard      | Card                | composition | 고정 / 내용    | —                | Card                | Image                 | —            | 반복         |          12 |              1.7 / 7.9 |
| frame               | frame               | composition | 내용 / 내용    | —                | —                   | —                     | —            | —            |           0 |              0.2 / 1.1 |
| Tabs                | Tabs                | RAC         | 부모 / 내용    | —                | Tab                 | Tab                   | —            | 반복         |          10 |              1.2 / 5.0 |
| Breadcrumbs         | Breadcrumbs         | RAC         | 내용 / 최소    | 간격             | Breadcrumbs         | Breadcrumb            | —            | 반복         |           8 |              1.3 / 5.2 |
| StepList            | StepList            | composition | 내용 / 내용    | —                | Step                | Step                  | Step         | 반복         |          18 |              1.2 / 5.3 |
| Stepper             | Stepper             | composition | 부모 / 내용    | 간격             | Step                | Step                  | Step         | 반복         |          22 |              1.4 / 5.5 |
| Link                | Link                | RAC         | 내용 / 내용    | —                | —                   | —                     | —            | —            |           2 |              0.4 / 1.1 |
| Nav                 | Nav                 | composition | 부모 / 내용    | 간격             | —                   | Link                  | —            | 반복         |           7 |              0.7 / 3.5 |
| NavigationMenu      | Nav                 | composition | 부모 / 내용    | 간격             | Button              | Disclosure            | —            | 반복         |          21 |             3.9 / 17.4 |
| SideNavPanel        | SideNavPanel        | composition | 고정 / 부모    | —                | SideNavPanel        | SideNavItem           | —            | 반복         |          25 |             3.8 / 16.5 |
| SideNav             | SideNav             | composition | 최소 / 부모    | 간격             | SideNav             | SideNavItem           | —            | 반복         |          22 |             3.2 / 14.4 |
| Pagination          | Pagination          | composition | 내용 / 내용    | 간격             | ActionButton        | ActionButton          | —            | 반복         |          23 |             5.7 / 24.9 |
| Menu                | MenuTrigger         | RAC         | 내용 / 내용    | —                | ActionButton        | MenuItem              | —            | overlay·반복 |          14 |              2.1 / 8.8 |
| Accordion           | Accordion           | composition | 부모 / 내용    | —                | Button              | Disclosure            | —            | 반복         |          21 |              1.9 / 8.0 |
| Carousel            | Carousel            | composition | 부모 / 내용    | 간격             | CarouselSlide       | Button, CarouselSlide | —            | 반복         |          19 |              1.9 / 8.0 |
| Disclosure          | Disclosure          | RAC         | 부모 / 내용    | —                | Button              | —                     | —            | —            |          11 |              0.9 / 4.3 |
| ResizablePanelGroup | ResizablePanelGroup | composition | 부모 / 고정    | —                | ResizablePanelGroup | ResizablePanel        | —            | 반복         |           5 |              0.4 / 1.3 |
| CardView            | CardView            | composition | 부모 / 내용    | 간격             | Image               | Card                  | —            | 반복         |          40 |             4.5 / 20.8 |

## buttons — 12개

| 항목              | root type         | 구조 출처   | root 폭 / 높이 | root 여백 · 간격 | 치수를 달 첫 부품    | 반복 부품            | 노드 안 부품 | 표본 조건    | 그리기 조각 | 조립 ms (×1 / CPU 4배) |
| ----------------- | ----------------- | ----------- | -------------- | ---------------- | -------------------- | -------------------- | ------------ | ------------ | ----------: | ---------------------: |
| ActionBar         | ActionBar         | composition | 부모 / 내용    | 여백·간격        | ActionButton         | ActionButton         | —            | 반복         |          10 |              1.3 / 5.7 |
| Button            | Button            | RAC         | 내용 / 최소    | 여백·간격        | Button               | —                    | —            | —            |           4 |              0.6 / 2.5 |
| LinkButton        | LinkButton        | composition | 내용 / 최소    | 여백·간격        | LinkButton           | —                    | —            | —            |           3 |              0.6 / 2.3 |
| ActionButton      | ActionButton      | composition | 최소 / 최소    | 여백·간격        | ActionButton         | —                    | —            | —            |           3 |              0.4 / 1.8 |
| ActionMenu        | MenuTrigger       | RAC         | 내용 / 내용    | —                | ActionButton         | MenuItem             | —            | overlay·반복 |          28 |             2.9 / 14.3 |
| ActionButtonGroup | ActionButtonGroup | composition | 내용 / 내용    | 간격             | ActionButton         | ActionButton         | —            | 반복         |          13 |              1.0 / 4.6 |
| ToggleButton      | ToggleButton      | RAC         | 최소 / 최소    | 여백·간격        | ToggleButton         | —                    | —            | —            |           3 |              0.3 / 1.5 |
| ToggleButtonGroup | ToggleButtonGroup | RAC         | 내용 / 내용    | 간격             | ToggleButton         | ToggleButton         | —            | 반복         |           7 |              0.6 / 2.8 |
| Toolbar           | Toolbar           | RAC         | 내용 / 내용    | 간격             | ActionButton         | ActionButton         | —            | 반복         |          14 |              1.4 / 6.2 |
| Menubar           | Toolbar           | RAC         | 내용 / 내용    | 간격             | ActionButton         | MenuTrigger          | —            | 반복         |           9 |             5.5 / 25.2 |
| ButtonGroup       | ButtonGroup       | composition | 내용 / 내용    | 간격             | Button               | Button               | —            | 반복         |           9 |              1.2 / 5.7 |
| SegmentedControl  | SegmentedControl  | composition | 내용 / 내용    | 간격             | SegmentedControlItem | SegmentedControlItem | —            | 반복         |           8 |              0.9 / 4.0 |

## forms — 29개

| 항목              | root type         | 구조 출처   | root 폭 / 높이 | root 여백 · 간격 | 치수를 달 첫 부품 | 반복 부품             | 노드 안 부품                       | 표본 조건    | 그리기 조각 | 조립 ms (×1 / CPU 4배) |
| ----------------- | ----------------- | ----------- | -------------- | ---------------- | ----------------- | --------------------- | ---------------------------------- | ------------ | ----------: | ---------------------: |
| TextField         | TextField         | RAC         | 부모 / 내용    | 간격             | Group             | —                     | —                                  | —            |           8 |              1.2 / 6.0 |
| OtpInput          | OtpInput          | composition | 내용 / 내용    | 간격             | Input             | —                     | Input                              | —            |          12 |              0.7 / 2.4 |
| TextArea          | TextArea          | RAC         | 부모 / 내용    | 간격             | Group             | —                     | —                                  | —            |           8 |              1.1 / 5.3 |
| TokenField        | TokenField        | RAC         | 부모 / 내용    | 간격             | Group             | —                     | —                                  | —            |           8 |              1.4 / 6.6 |
| NumberField       | NumberField       | RAC         | 부모 / 내용    | 간격             | Group             | Button                | —                                  | 반복         |          13 |              1.8 / 8.1 |
| SearchField       | SearchField       | RAC         | 부모 / 내용    | 간격             | Group             | —                     | —                                  | —            |           9 |              1.5 / 5.8 |
| Autocomplete      | Autocomplete      | RAC         | 내용 / 내용    | —                | Group             | ListBoxItem           | —                                  | 반복         |          26 |             4.0 / 18.6 |
| ColorField        | ColorField        | RAC         | 부모 / 내용    | 간격             | Group             | —                     | —                                  | —            |           7 |              1.0 / 3.8 |
| ColorArea         | ColorArea         | RAC         | 고정 / 고정    | —                | ColorArea         | —                     | ColorArea, ColorThumb              | —            |           8 |              0.4 / 1.8 |
| ColorSlider       | ColorSlider       | RAC         | 고정 / 내용    | 간격             | ColorSlider       | —                     | ColorThumb, SliderTrack            | —            |          14 |              0.8 / 3.7 |
| ColorWheel        | ColorWheel        | RAC         | 고정 / 고정    | —                | ColorWheel        | —                     | ColorThumb, ColorWheelTrack        | —            |           9 |              0.4 / 1.5 |
| ColorSwatch       | ColorSwatch       | RAC         | 고정 / 고정    | —                | ColorSwatch       | —                     | —                                  | —            |           2 |              0.2 / 0.9 |
| ColorSwatchPicker | ColorSwatchPicker | RAC         | 내용 / 내용    | 간격             | ColorSwatch       | ColorSwatchPickerItem | —                                  | 반복         |          21 |              1.2 / 4.4 |
| ColorPicker       | ColorPicker       | RAC         | 내용 / 내용    | —                | ColorArea         | ColorSwatchPickerItem | ColorArea, ColorThumb, SliderTrack | 반복         |          52 |             3.0 / 13.6 |
| Checkbox          | Checkbox          | RAC         | 내용 / 내용    | 간격             | CheckboxIndicator | —                     | —                                  | —            |           6 |              0.7 / 2.5 |
| CheckboxGroup     | CheckboxGroup     | RAC         | 내용 / 내용    | 간격             | Checkbox          | Checkbox              | —                                  | 반복         |          13 |             1.9 / 10.0 |
| RadioGroup        | RadioGroup        | RAC         | 내용 / 내용    | 간격             | Radio             | Radio                 | —                                  | 반복         |          15 |              1.7 / 7.7 |
| Select            | Select            | RAC         | 부모 / 내용    | 간격             | Button            | ListBoxItem           | —                                  | overlay·반복 |          22 |             2.9 / 14.9 |
| ComboBox          | ComboBox          | RAC         | 부모 / 내용    | 간격             | Group             | ListBoxItem           | —                                  | overlay·반복 |          24 |             3.1 / 15.4 |
| Cascader          | Cascader          | composition | 부모 / 내용    | 간격             | Button            | CascaderItem          | —                                  | overlay·반복 |          31 |             6.5 / 27.6 |
| Switch            | Switch            | RAC         | 내용 / 내용    | 간격             | SwitchIndicator   | —                     | —                                  | —            |           5 |              0.7 / 3.0 |
| Slider            | Slider            | RAC         | 부모 / 내용    | 간격             | SliderOutput      | —                     | SliderTrack                        | —            |          12 |              1.2 / 4.6 |
| Rating            | Rating            | composition | 고정 / 고정    | 간격             | Rating            | —                     | Rating                             | —            |           6 |              0.2 / 1.0 |
| RangeSlider       | RangeSlider       | composition | 부모 / 내용    | 간격             | SliderOutput      | SliderThumb           | SliderTrack                        | 반복         |          13 |              1.2 / 5.2 |
| DropZone          | DropZone          | RAC         | 내용 / 내용    | 여백·간격        | Illustration      | —                     | —                                  | —            |           6 |              0.5 / 2.1 |
| FileTrigger       | FileTrigger       | RAC         | 내용 / 내용    | —                | Button            | —                     | —                                  | —            |           4 |              0.5 / 2.6 |
| FileUpload        | FileUpload        | composition | 부모 / 내용    | 간격             | Illustration      | ProgressBar           | —                                  | 반복         |          29 |              2.2 / 9.3 |
| ImageCropper      | FileUpload        | composition | 부모 / 내용    | 간격             | Button            | —                     | —                                  | —            |           6 |              0.6 / 2.7 |
| Form              | Form              | RAC         | 부모 / 내용    | 간격             | Icon              | Button, TextField     | —                                  | 반복         |          34 |             2.9 / 14.8 |

## collections — 10개

| 항목           | root type      | 구조 출처   | root 폭 / 높이 | root 여백 · 간격 | 치수를 달 첫 부품 | 반복 부품                       | 노드 안 부품      | 표본 조건 | 그리기 조각 | 조립 ms (×1 / CPU 4배) |
| -------------- | -------------- | ----------- | -------------- | ---------------- | ----------------- | ------------------------------- | ----------------- | --------- | ----------: | ---------------------: |
| SelectBoxGroup | SelectBoxGroup | composition | 부모 / 내용    | 간격             | SelectBox         | SelectBox                       | —                 | 반복      |           9 |              1.3 / 5.9 |
| FilterBar      | FilterBar      | composition | 내용 / 내용    | 간격             | ActionButton      | ActionButton                    | —                 | 반복      |          25 |            15.6 / 67.7 |
| Table          | Table          | RAC         | 부모 / 고정    | —                | Table             | Cell, Column                    | —                 | 반복      |          23 |             3.0 / 20.0 |
| Gantt          | Gantt          | composition | 부모 / 내용    | —                | ActionButton      | ActionButton, Cell, Column, Row | Cell, Column      | 반복·날짜 |          97 |           30.6 / 131.7 |
| ListBox        | ListBox        | RAC         | 부모 / 내용    | 여백             | ListBoxItem       | ListBoxItem                     | —                 | 반복      |          21 |              2.1 / 9.4 |
| GridList       | GridList       | RAC         | 부모 / 내용    | —                | GridListItem      | GridListItem                    | —                 | 반복      |          16 |              1.8 / 7.6 |
| Tree           | Tree           | RAC         | 부모 / 내용    | 여백             | TreeItem          | TreeItem                        | —                 | 반복      |          16 |             2.3 / 13.0 |
| TagGroup       | TagGroup       | RAC         | 부모 / 내용    | 간격             | TagList           | Tag                             | —                 | 반복      |          17 |              2.2 / 8.8 |
| EventCalendar  | EventCalendar  | composition | 고정 / 내용    | 간격             | EventCalendar     | ActionButton, ToggleButton      | EventCalendarView | 반복·날짜 |         149 |            18.7 / 72.2 |
| Timeline       | Timeline       | composition | 내용 / 내용    | —                | —                 | TimelineItem                    | —                 | 반복      |          19 |              1.9 / 5.7 |

## charts — 55개

| 항목                | root type | 구조 출처   | root 폭 / 높이 | root 여백 · 간격 | 치수를 달 첫 부품 | 반복 부품 | 노드 안 부품 | 표본 조건 | 그리기 조각 | 조립 ms (×1 / CPU 4배) |
| ------------------- | --------- | ----------- | -------------- | ---------------- | ----------------- | --------- | ------------ | --------- | ----------: | ---------------------: |
| chart-area          | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          36 |              2.2 / 3.7 |
| chart-bar           | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          40 |              0.6 / 2.6 |
| chart-line          | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          34 |              0.7 / 1.7 |
| chart-pie           | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          14 |              0.5 / 2.0 |
| chart-donut         | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          16 |              0.4 / 1.5 |
| chart-radar         | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          28 |              0.6 / 2.1 |
| chart-radial        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          20 |              0.5 / 2.3 |
| chart-scatter       | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          54 |              0.6 / 2.4 |
| chart-bubble        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          30 |              0.5 / 2.2 |
| chart-venn          | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          15 |              1.1 / 3.7 |
| chart-wordCloud     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          20 |              1.9 / 4.3 |
| chart-map           | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          17 |              1.5 / 6.6 |
| chart-gauge         | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |           7 |              0.3 / 1.6 |
| chart-bullet        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          36 |              0.4 / 1.4 |
| chart-dumbbell      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          48 |              0.5 / 2.6 |
| chart-meter         | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          15 |              0.3 / 1.5 |
| chart-lollipop      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          40 |              0.4 / 2.3 |
| chart-segmented     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          27 |              0.4 / 1.6 |
| chart-waffle        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         108 |              0.5 / 3.7 |
| chart-funnel        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          28 |              0.5 / 1.8 |
| chart-pareto        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          37 |              0.4 / 2.4 |
| chart-waterfall     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          31 |              0.4 / 2.1 |
| chart-sparkline     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |           4 |              0.4 / 2.2 |
| chart-barList       | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          20 |              0.4 / 1.4 |
| chart-radialArea    | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          56 |              0.5 / 2.6 |
| chart-radialScatter | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         127 |              0.5 / 2.2 |
| chart-radialColumn  | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          31 |              0.6 / 2.4 |
| chart-sonar         | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          83 |              0.6 / 2.0 |
| chart-marimekko     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          34 |              0.4 / 1.7 |
| chart-stream        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          34 |              0.9 / 3.0 |
| chart-bump          | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          69 |              0.7 / 2.0 |
| chart-slope         | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          31 |              0.5 / 1.7 |
| chart-skyline       | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         272 |              0.8 / 3.7 |
| chart-histogram     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          36 |              0.7 / 3.4 |
| chart-box           | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          51 |              0.6 / 2.1 |
| chart-beeswarm      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         178 |              0.8 / 3.2 |
| chart-ridgeline     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          42 |              0.9 / 3.3 |
| chart-heatmap       | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          76 |              0.6 / 2.1 |
| chart-calendar      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         201 |              1.2 / 5.3 |
| chart-candlestick   | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         137 |              0.6 / 2.7 |
| chart-parallel      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          31 |              0.4 / 2.0 |
| chart-treemap       | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          41 |              0.6 / 1.6 |
| chart-sunburst      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          19 |              0.5 / 1.9 |
| chart-sankey        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          40 |              0.6 / 3.5 |
| chart-chord         | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          20 |              0.4 / 2.0 |
| chart-ecdf          | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          26 |              0.6 / 3.3 |
| chart-hexbin        | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         123 |              1.6 / 6.0 |
| chart-density2d     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         247 |             3.5 / 10.5 |
| chart-vectorField   | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         131 |              0.9 / 3.6 |
| chart-nodeTree      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          48 |              1.2 / 3.3 |
| chart-nodeLink      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          39 |              0.7 / 3.6 |
| chart-choropleth    | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |         196 |              2.0 / 9.7 |
| chart-bubbleMap     | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          32 |              1.9 / 7.1 |
| chart-routeMap      | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          28 |              1.6 / 6.7 |
| chart-globe         | Chart     | composition | 부모 / 내용    | 여백             | —                 | —         | Chart        | Chart     |          24 |              1.2 / 4.1 |

## dateTime — 6개

| 항목            | root type       | 구조 출처 | root 폭 / 높이 | root 여백 · 간격 | 치수를 달 첫 부품 | 반복 부품         | 노드 안 부품            | 표본 조건         | 그리기 조각 | 조립 ms (×1 / CPU 4배) |
| --------------- | --------------- | --------- | -------------- | ---------------- | ----------------- | ----------------- | ----------------------- | ----------------- | ----------: | ---------------------: |
| Calendar        | Calendar        | RAC       | 내용 / 내용    | 간격             | Button            | Button            | CalendarGrid            | 반복·날짜         |          49 |              1.4 / 6.7 |
| DatePicker      | DatePicker      | RAC       | 부모 / 내용    | 간격             | Group             | Button            | CalendarGrid, DateInput | overlay·반복·날짜 |          66 |             3.7 / 16.3 |
| DateRangePicker | DateRangePicker | RAC       | 부모 / 내용    | 간격             | Group             | Button, DateInput | CalendarGrid, DateInput | overlay·반복·날짜 |          74 |             4.5 / 22.4 |
| DateField       | DateField       | RAC       | 부모 / 내용    | 간격             | Group             | —                 | DateInput               | —                 |          12 |              1.2 / 5.5 |
| TimeField       | TimeField       | RAC       | 부모 / 내용    | 간격             | Group             | —                 | DateInput               | —                 |          10 |              1.0 / 4.7 |
| RangeCalendar   | RangeCalendar   | RAC       | 내용 / 내용    | 간격             | Button            | Button            | CalendarGrid            | 반복·날짜         |          49 |              1.1 / 5.7 |

## overlays — 10개

| 항목             | root type      | 구조 출처   | root 폭 / 높이 | root 여백 · 간격 | 치수를 달 첫 부품 | 반복 부품 | 노드 안 부품 | 표본 조건    | 그리기 조각 | 조립 ms (×1 / CPU 4배) |
| ---------------- | -------------- | ----------- | -------------- | ---------------- | ----------------- | --------- | ------------ | ------------ | ----------: | ---------------------: |
| Dialog           | DialogTrigger  | RAC         | 내용 / 내용    | —                | Button            | —         | —            | overlay      |          16 |              1.2 / 6.7 |
| Command          | DialogTrigger  | RAC         | 내용 / 내용    | —                | Button            | MenuItem  | —            | overlay·반복 |          23 |              1.9 / 8.1 |
| AlertDialog      | DialogTrigger  | RAC         | 내용 / 내용    | —                | Button            | Button    | —            | overlay·반복 |          22 |              1.4 / 7.5 |
| CustomDialog     | DialogTrigger  | RAC         | 내용 / 내용    | —                | Button            | —         | —            | overlay      |          12 |              0.8 / 3.2 |
| FullscreenDialog | DialogTrigger  | RAC         | 내용 / 내용    | —                | Button            | Button    | —            | overlay·반복 |          24 |              1.4 / 6.0 |
| Sheet            | SheetTrigger   | RAC         | 내용 / 내용    | —                | Button            | —         | —            | overlay      |          18 |              1.1 / 4.2 |
| Popover          | DialogTrigger  | RAC         | 내용 / 내용    | —                | Button            | —         | —            | overlay      |           9 |              0.8 / 3.7 |
| PreviewTrigger   | PreviewTrigger | RAC         | 내용 / 내용    | —                | Button            | —         | —            | overlay      |           9 |              0.8 / 3.6 |
| ContextualHelp   | ContextualHelp | composition | 내용 / 내용    | —                | ActionButton      | —         | —            | overlay      |          11 |              1.0 / 4.3 |
| Tooltip          | TooltipTrigger | RAC         | 내용 / 내용    | —                | Button            | —         | —            | overlay      |           7 |              0.7 / 2.5 |
