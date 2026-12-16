---
name: design-system
description: 디자인 시스템 한 벌 (ADR-345 — 값 · 모양을 가진 저장형) 을 외부 출처에서 만들거나 고칠 때 사용. 토큰 이름 대응 → type 단위 rule → 검증기 → Components 페이지 대조 절차.
---

# 디자인 시스템 한 벌 만들기 (ADR-345)

한 벌 = **D3 값 (토큰) 과 모양 (type 단위 rule)** 의 저장형 `{ id, name, tokens, rules }` (JSON). D1 (RAC DOM · ARIA) 과 D2 (S2 prop 이름) 는 바뀌지 않는다 — 한 벌은 같은 이름 · 어휘에 다른 값 · 모양을 넣는다. 기본 한 벌은 `spectrum2`, 첫 내장 한 벌은 shadcn/ui (Vega — `catalog/designSystem/shadcn/`) 이고 이 절차의 정본 사례다.

## 금지

- CSS · `:root` 변수 · `--catalog-token-*` 를 직접 쓰기 — 한 벌은 토큰과 rule 만 낸다. 시트는 생성기가 만든다.
- 색 역할 파생을 바꾸기 (사용자 결정 6) — accent · tone 은 테마의 것이다. 한 벌은 크기 · 반경 · 여백 · 테두리 · 그림자 · 글자 단계 같은 모양만 바꾼다. 대조 게이트도 색을 비교하지 않는다.
- D2 이름 바꾸기 · 새 prop · 새 type · 새 선택자 · 마이그레이션 코드.
- 코드가 모양을 계산하는 5 type (Gantt · EventCalendar · Timeline · StepList · Rating) 과 수동 시트가 칠하는 type 을 교체하기 — `replacementRefusal(type)` (`designSystem/replacement.ts`) 이 막는다.
- `JSON.parse(JSON.stringify(TABLE[type]))` 로 직접 복사하기 — 길이 식 getter (`ofHeight` · `em`) 가 px 로 굳어 터치 배율을 잃는다. 복사는 `authoring.ts` 의 `derive` 만 쓴다.

## 절차

1. **출처 고정.** 외부 출처는 npm 패키지가 아니면 원본 파일을 fixture 로 저장소에 둔다 (`shadcn/source/items` — registry JSON 그대로, `manifest.json` 에 URL · 받은 날). 갱신은 생성기 (`scripts/design-system/refresh-shadcn-source.mjs`) 하나만 네트워크를 읽고, 게이트는 fixture 만 읽는다. 값이 출처에서 바뀌면 대조 게이트가 먼저 실패한다.
2. **토큰 이름 대응표.** 출처의 값을 저장소 토큰 이름 (`DesignSystemTokens`) 에 옮긴다 — `radius` (`sm · md · lg · xl · full`, 컨트롤 모서리 `control-*`) · `controlHeight` (`XS ~ XL`) · `iconSize` · `spacing` · `borderWidth` · `typography` · `shadows` · `devices` (생략 = S2 터치 배율 1.25 · 글자 17). 출처가 말하지 않는 것은 기본 한 벌의 값 그대로 둔다 (`shadcn/tokens.ts` 가 기본의 복사 위에 덮는다). Tailwind → px 환산은 `shadcn/source/tailwind.ts` (`classDims`).
3. **이름 대응.** 출처의 variant · size 이름을 S2 이름으로 옮기는 표를 한 곳에 적는다 (shadcn: `size` default · xs · sm · lg → M · XS · S · L, XL 은 출처 없음). paint (variant 색) 는 옮기지 않는다.
4. **type 단위 rule.** `derive(type, (rule) => { … })` 로 기본 rule 의 복사를 만들고 출처가 바꾸는 칸만 덮는다. 길이는 `px(n)` (고정 px — 터치에서 × 1.25), 상대 길이는 `{ $length: { ofHeight | em | scaled } }`. `derive` 는 덮지 않은 상대 길이가 남으면 던진다.
5. **검증.** `hydrateDesignSystem(definition)` (= `validateDesignSystem` + 실행형) → 빌더 쪽 `designSystemOutputIssues` · `designSystemContrastIssues` · 라이브러리 (`registerBuilderDesignSystem`). 거절은 V 번호와 경로로 나온다. 본보기: `__tests__/adr345SkillSample.test.ts` (이 절차만으로 만든 3 type 한 벌).
6. **Components 페이지 · Canvas ↔ Preview 대조** (`cross-check`). 테마 패널 「Style」 에서 고르고 (`ensureBuiltInDesignSystem` 가 준비) 같은 노드의 Canvas 치수 (`__COMPOSITION_CATALOG__.canvas.boundsOf`) 와 비교 모드 Preview DOM 치수를 잰다. 되돌리기 (Undo) 에서도 같은지 본다.

## 함정 (Phase 3 실측)

- **저장소의 행간은 S2 것이다** — `text-sm` 행간은 Tailwind 20 이 아니라 18 (`{typography.text-sm--line-height}`). 컨트롤 안 세로 여백은 숫자로 적지 말고 `paddingY: "center"` (크기의 높이 토큰과 그 크기의 행간으로 한 벌이 계산) 로 둔다. 숫자를 적으면 Canvas 상자와 DOM `min-height` 가 갈린다 (TextField 61 대 63).
- **크기 값이 rule 상수에도 있다** — Switch 의 track · thumb 는 `sizes.*.indicator` (Canvas) 와 `composition.rootSelectors` 의 상수 (Preview · Publish) 둘이다. 한쪽만 고치면 한 consumer 만 바뀐다. 모양을 고치면 두 곳을 같이 쓴다 (`shadcn/rules.ts` Switch).
- **사본 키를 저장하지 않는다 (ADR-348)** — `derive`가 사본을 뺀다. Checkbox · Radio · Switch의 라벨과 표시기 칠은 모든 variant의 paint에 같은 값으로 적는다. Button · LinkButton의 테두리 변수, 필드 버튼 모서리와 두께, 중앙 정렬용 `paddingTop` · `paddingBottom`은 실행형 표가 만든다. V7이 알려 준 사본 키는 지우고 원천을 고친다. 크기 중 하나라도 명시적 여백을 쓰면 중앙 정렬 식은 생기지 않는다.
- **크기 키 생략** — 빠진 값은 기본 크기 (`defaultSize ?? "M"`)에서 가져온다. 명시한 0은 유지된다. 상대 길이의 기준 키가 자기 크기와 기본 크기에 모두 없으면 V10이다.
- **라벨 대비** — Checkbox · Radio · Switch · StatusLight는 컨테이너 바탕에 대해 라벨 색을 검사한다. 활성 라벨은 `{color.*}` 토큰을 쓰고 대비 4.5 이상을 확보한다 (V5). 기본 rule의 `contrastFace`는 변경할 수 없다 (V6).
- **border 가 높이 안에 있는가** — 출처의 `h-5` 는 테두리 포함이다. 크기 블록의 `borderWidth` 를 켜면 세로 여백이 그만큼 준다 (Badge · Input).
- 출처 단계에 없는 크기 (shadcn 의 XL 등) 는 이웃 단계에서 한 칸 옮긴 값을 쓰고 대조 게이트의 `NOT_SOURCED` 목록에 적는다 — 목록 밖 단계가 비교도 목록도 없이 남으면 게이트가 실패한다.

## 만든 한 벌을 프로젝트에 넣기 (Phase 4)

한 벌 JSON (`{id, name, tokens, rules}`) 은 프로젝트 문서의 `designSystem` 항목으로 저장된다 — 내장 목록에 올리는 것은 저장소 코드 변경이다. 넣는 길은 둘이다: Themes 패널 「Design systems」 의 「Import JSON…」, 또는 에이전트 명령 `designSystem.import` (`{text}` = JSON 글자, 승인 뒤 실행). 둘 다 `storedDesignSystemOps.ts` 하나를 지난다 — 후보를 Builder 가 먼저 준비하고 (검증기 · 출력 · 대비 검사 · bundle · library) 통과한 것만 `createDesignSystem` 한 단계로 저장한다. 한 벌 id 는 프로젝트 안에서 유일하고 내장 id (`spectrum2` · `shadcn`) 는 쓸 수 없다 (겹치면 빈 id 로 바뀐다). 값 칸 (radius · 높이 · 아이콘 · 간격 · 테두리 · 글자 단계) 은 패널에서 고치고, rule 은 파일 · 에이전트로만 바꾼다. 테마가 그 한 벌을 가리키려면 Style 에서 고른다.

## 게이트 · 명령

- `pnpm test:design-system` (shared · builder 의 한 벌 묶음) · `pnpm codex:design-system` · `pnpm gate:g3-ratchet` (browser 시각 비교).
- 정적 대조: `adr345ShadcnSource.test.ts` (fixture · 환산기) · `adr345ShadcnSet.test.ts` (한 벌 대 출처). browser: `adr345ShadcnParity.browser.test.ts` · 프로젝트에 저장된 한 벌: `adr345StoredParity.browser.test.ts` · `adr345StoredDesignSystem.test.ts` · `adr345StoredFiles.test.ts`.
- 번들 경계: 검증기 · 생성기는 Preview · Publish 번들에 들어가지 않는다 (`design-system-bundle-gate`). 한 벌은 빌더가 등록하고 Preview 로 보낸다.
