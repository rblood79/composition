# Changelog

All notable changes to composition will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
엔트리는 버전이 아니라 주제 · 날짜 단위다 (SemVer 미적용 — `.claude/rules/changelog.md`).

> 이전 기록 (전부 append-only):
>
> - [CHANGELOG-2026-11-archived.md](./CHANGELOG-2026-11-archived.md) — 2026-11-01 ~ 11-30 (433 엔트리)
> - [CHANGELOG-2026-10-archived.md](./CHANGELOG-2026-10-archived.md) — 2026-10-03 ~ 10-31 (510 엔트리)
> - [CHANGELOG-2026-09-archived.md](./CHANGELOG-2026-09-archived.md) — 2026-09-01 ~ 09-30 (373 엔트리)
> - [CHANGELOG-2026-Q3-archived.md](./CHANGELOG-2026-Q3-archived.md) — 2026-07-01 ~ 08-31 (346 엔트리)
> - [CHANGELOG-2026-H1-archived.md](./CHANGELOG-2026-H1-archived.md) — 2026-02-22 ~ 06-30 (209 엔트리)
> - [CHANGELOG-2025-archived.md](./CHANGELOG-2025-archived.md) — 2025 + 2026-02-15 이전 in-progress mixed 분량 (2026-05-15 아카이빙)

## [Chart hover 히트 — 화면에 보이는 선 · 점이 맞는다 (남은 LOW 수리)] - 2026-12-01

### Fixed

- **slope · parallel: 거의 포갠 두 선 · 교차점에서 보이는 선이 맞는다** (사용자 「기록만 한 것 고쳐」):
  - **Why**: 선 판정이 굵기 사다리 (3 → 5 → 8px) 였다. 두 선이 1.5px 안이면 둘 다 3px 에 걸려 뒤 대상이 이겼다.
    - 재현: parallel line-0 위를 가리켰는데 line-5 가 맞음.
    - 교차점에서는 위에 그린 강조 선 대신 아래 선이 맞을 수 있었다.
  - 이제 선분까지의 실제 거리로 판정한다:
    - 포인터가 여러 선의 그린 굵기 (`ChartTarget.strokeWidth`) 안이면 위에 그린 선 (`z`) 이 맞는다.
    - slope 는 양 끝 점 (`dotR`) 도 그 선의 그림으로 본다 (Codex 판독 셋째). 두 항목의 끝점이 포개지면 위에 그린 점의 항목이 맞는다.
      - 전에는 아래 항목의 선이 더 가까워 그 항목이 맞았다 (item-1 ← 보이는 점 item-0).
    - 그렇지 않으면 판정 굵기 안에서 가장 가까운 선이 맞는다.
- **beeswarm: 촘촘한 묶음의 겹친 점 안을 가리키면 위에 그린 점이 맞는다**:
  - **Why**: 가장 가까운 가운데로만 골랐다. 퍼질 폭 상한에 걸린 묶음 (600 점에서 86 쌍 겹침) 에서 아래 점이 맞았다 (재현 3/3).
  - 이제 그린 반지름 (`ChartTarget.dotR`) 안인 점이 있으면 그중 나중에 그린 점이 맞는다.
- 위치:
  - `FamilySceneHost.tsx` `hitTarget` · `lineDistance`
  - `types.ts` (`strokeWidth` · `dotR` · `z`)
  - `families/{category/lines.ts,matrix/parallel.ts,distribution/spread.ts}`
- 검증:
  - `chartFamilyHover.browser.test.tsx` 51건 — 새 4건은 고치기 전 RED.
  - 원복 RED 3가지 (선 덮음 · 점 덮음 · 끝 점 덮음) 모두 실패.
  - 통과한 회귀: 차트 브라우저 995건 · rendering 1,997건 · type-check.
  - live `chart-hover-lines-live.mjs` 9/9, page error 0 — 4b 단계 = slope 교차점에서 포인터 아래 맨 위 요소가 밝아진 선.

## [Chart hover 나머지 — 선 · 점 종류 강조 · 열 안내선 · 값 라벨 범례 흐리기 (reaviz 대조)] - 2026-12-01

### Added

- **남은 family 차트도 가리킨 그림이 밝아진다** (사용자 「1, 2 진행」 — 11-30 의 15 종류 다음):
  - 선 mark 도 강조를 싣는다 (`LineMark.brighten`) — 막대선 · 수염 · 심지 · 연결선이 그림과 같이 밝아진다.
  - 대상:
    - dumbbell 줄 (연결선 · 두 점), candlestick 봉 (거래량 · 심지 · 몸통), box 묶음 (상자 · 수염 · 끝선 · 중앙값 · 바이올린 · 이상값)
    - beeswarm 점, ridgeline 줄 (면 · 윤곽 · 중앙값 눈금), slope 항목 (선 · 두 점), parallel 선, bump 열의 점들
    - sparkline 막대 모양, lollipop 막대선 (전에는 점만), gauge `ticks` 의 켜진 눈금 (전에는 툴팁만)
- **선 · 흐름 종류의 열을 가리키면 점선 안내선** (`ChartTarget.guide`):
  - 대상: sparkline 선 · 면 모양, stream, bump.
  - 이 종류는 범주 열을 가리켜서 밝힐 그림 하나가 없다 — stream 층은 열 전체에 걸친다.
  - Recharts 선 · 면 차트의 hover 안내선 (`CHART_MARK_LINE` — `4 4` · 1px · 둥근 끝 · 축 색) 과 같은 모양이다.
  - DOM 만 그린다 (상호작용 층). Canvas 에는 hover 가 없다.
- **범례를 가리키면 다른 색의 값 라벨도 흐려진다** (2번):
  - 대상: bar (범주색 포함) · line · area · radar · radial · scatter 값 라벨, pie 바깥 이름표 (선 · 글자) · 누적 링 라벨.
  - **Why**: Recharts 3 는 `LabelList` 를 시리즈 층 밖 z 층 (`recharts-zIndex-layer_*`) 에 그린다. 그래서 층에 단 흐리기 표시가 라벨에 닿지 않았다.
  - 고친 방법: 라벨마다 색 번호로 감싼다 (`keyedNode`).
  - pie 이름표는 scene 이 조각 색 번호를 싣는다 (`TextMark.colorKey` · `PathMark.colorKey`).
  - family 차트에는 시리즈에 속한 값 글자가 없다 (전수 확인 — marimekko · skyline 글자는 열 · 전체 기준).

### Changed

- **가리키는 영역 = 그린 모양** (11-30 판독 규칙을 새 종류에도):
  - slope · parallel: 히트 = 그린 선 (`ChartTarget.stroke` 8px · 둥근 끝 — `isPointInStroke`).
    - 전에는 선 가운데 점 둘레만 잡혔다.
    - 그래서 선 끝은 안 잡히고, 다른 선의 가운데 근처를 가리키면 그 선이 맞았다.
    - 여러 선이 맞으면 더 가는 굵기 (3 → 5 → 8px) 에서 맞은 선이 이긴다 (Codex 판독).
      - 붙은 두 선에서 한 선 위를 가리켜도, 판정 굵기가 겹친 다른 선 (뒤 대상) 이 맞았다.
  - sparkline 막대: 히트 띠 = 그 막대가 맡은 묶음 전체 (Codex 판독).
    - 점이 그림 폭 / 2 보다 많으면 묶음마다 막대 하나를 그린다.
    - 그런데 띠는 대표 점 자리 한 칸이었다. 그래서 묶음 가운데에 그린 막대의 가운데를 가리키면 아무것도 잡히지 않았다 (900 점에서 6/6).
  - beeswarm: 기준점 = 점 가운데.
    - 전에는 점 위끝이었다. 그래서 점 아래쪽을 가리키면 아래 이웃 점이 맞았다.
    - 점끼리 겹치지 않으면 점 안의 자리는 늘 그 점이 맞는다 (표본 165 점 겹침 0).
    - 남은 것 (LOW): 퍼질 폭 상한에 걸린 촘촘한 묶음은 점이 겹친다 (한 묶음 600 점에서 86 쌍). 겹친 자리에서는 가운데가 가까운 점이 맞으며, 위에 그려진 점과 다를 수 있다.
  - slope · parallel 남은 것 (LOW — 판독 둘째에 같은 부류가 다시 나와 미룸, 판독 종료 규칙):
    - 두 선의 거리가 1.5px 안이면 둘 다 가장 가는 판정 굵기 (3px) 에 걸린다. 그때는 뒤 대상이 이긴다.
      - 재현: parallel 표본에서 line-0 위를 가리켰는데 line-5 가 맞음.
      - 그런 자리는 그린 선 (1.3 ~ 2.8px) 끼리 거의 포개진 곳이다.
      - 고칠 방법: 선분까지의 실제 거리가 가장 가까운 선을 고른다.
    - 강조 선은 나중에 그린다. 그래서 그 선과 교차하는 바로 그 자리에서는 아래에 그려진 선이 맞을 수 있다.
  - ridgeline: 히트 = 줄 띠 + 그린 면.
    - 봉우리는 윗 줄 띠까지 솟는데, 전에는 그 자리를 가리키면 윗 줄이 맞았다.
- **제외 — funnel 「Area」 모양은 툴팁만 뜬다**:
  - 면이 하나라 단계 하나만 밝힐 수 없다.
  - 겹쳐 그린 단계 사본은 gradient 를 두 번 칠한다.
- 위치:
  - `packages/rendering/src/chart/types.ts` (`LineMark.brighten` · `ChartTarget.stroke` · `guide` · `colorKey`)
  - `families/{category/lines.ts,category/bars.ts,distribution/spread.ts,matrix/price.ts,matrix/parallel.ts,kpi.ts,shapes.ts}`
  - `marks/{pie.ts,pieLabels.ts}`
  - `packages/shared/src/components/chart/{svgDecorations.tsx,FamilySceneHost.tsx,chartInteraction.tsx,RechartsChart.tsx}`
- 검증:
  - `chartFamilyHover.browser.test.tsx` 47건:
    - 26 종류 · 모양 sweep.
    - 열 안내선 4건.
    - 밝아진 선이 포인터 아래 맨 위 요소인지 3건.
    - slope · parallel 선 ¼ 자리, beeswarm 점 아래쪽, ridgeline 솟은 봉우리.
    - Codex 판독 3건 — 고치기 전 RED:
      - slope · parallel: 붙은 선 위를 가리켰는데 다른 선이 맞음 (item-0 → item-2, line-0 → line-5).
      - 묶은 sparkline 막대 가운데: 6/6 빗나감.
  - `chartLegendFocus.browser.test.tsx` 29건: 값 라벨 9 경우 + pie 이름표 선.
  - 원복 RED 5가지가 모두 실패했다: 선 히트 · beeswarm 기준점 · ridgeline 면 히트 · 선 강조 표시 · 안내선. 값 라벨 10건은 고치기 전 RED.
  - 통과한 회귀:
    - rendering 1,997건
    - 차트 브라우저 991건 (chart + chart-a11y)
      - `chartHoverDesign` 「막대 차트 둘」 이 전체 실행에서만 실패했다 (2회 중 2회 — 지난 엔트리의 한 번 실패와 같은 테스트).
      - 원인: 키보드로 첫 차트를 가리키는 검사인데, 앞 파일이 남긴 포인터가 둘째 차트 위에 있으면 Recharts 가 그 차트를 밝힌다.
      - 테스트가 포인터를 차트 밖으로 옮기고 시작하게 했다. 그 뒤 전체 실행 2/2 통과.
    - `chartParity` 183건
    - type-check
  - live `chart-hover-lines-live.mjs` (Publish 창) — 8/8, page error 0:
    - dumbbell 연결선 → 강조 3 · 포인터 아래 `line`
    - candlestick 봉 → 심지 · 몸통
    - slope 선 ¼ 자리 → 그 항목 강조 3
    - stream 열 → 안내선 `4 4` · 1 · round, 벗어나면 없음
    - ridgeline 윗 줄로 솟은 봉우리 → `ridge-1`
    - bar 범례 둘째 항목 → 다른 시리즈 라벨 8개 0.3 · 자기 4개 1
