## [API 정의가 인증 방식을 저장 · 낮은 창에서 끈 경계만 배치에 반영 — contract 109] - 2026-12-23

### Breaking Changes

- **저장 형식 contract 108 → 109.** API 정의에 인증 방식 (`auth`) 칸이 생겼습니다. 이전 형식으로 저장된 프로젝트는 열리지 않습니다 (변환 없음).

### Changed

- API 편집기의 탭 줄 (Params · 헤더 · 본문 · 인증 · 응답) 이 패널 아이콘 탭 줄이 됐습니다 — 탭마다 아이콘이 있고 선택된 탭만 이름을 답니다 (Navigator · Design 과 같은 모양). 나머지 탭의 이름은 hover 설명과 접근 이름으로 남습니다.
  - **Why**: 글자 탭 다섯은 패널 최소 폭 (228) 에 들어가지 않아, 영어에서 모든 탭 글자가 말줄임됐습니다. 좁은 편집기 (360 미만) 에서는 탭 여백도 줄여, 선택된 탭의 이름 (가장 긴 「Response」) 이 잘리지 않습니다.
- 폭이 좁은 API 편집기 (360 미만) 에서 요청 바가 두 줄입니다 — Method 한 줄, 그 아래 URL 과 Send. 전에는 한 줄에 셋이 들어가 URL 칸에 `https:` 까지만 보였습니다. 넓은 폭은 전과 같이 한 줄입니다.

### Fixed

- API 편집기 인증 탭에서 정한 인증 방식이 API 정의에 저장됩니다. 편집기를 닫았다 열거나, 다른 API 를 골랐다 오거나, 새로고침해도 인증 탭은 자기가 정한 방식과 항목을 보여 줍니다. 전에는 열 때마다 요청의 헤더 · 쿼리에서 추측해, secret 참조 행이 둘 이상이면 첫 행을 인증 항목으로 보았고 그 상태에서 방식을 바꾸면 그 행이 지워졌습니다.
- 헤더 · 쿼리에 직접 넣은 secret 참조 행 (예: `X-Signature: {{secret.SIG}}`) 을 인증 탭이 API key 로 보지 않습니다. 전에는 인증 탭을 열면 그 행이 API key 로 보였고, 「없음」 이나 Bearer 를 고르면 그 행이 지워지거나 바뀌었습니다.
  - **Why**: 「아무 이름의 secret 참조 = API key」 추측은 인증 탭이 자기가 쓴 행을 다시 찾으려던 것인데, 이제 그것은 정의에 저장됩니다.
  - 저장되는 것은 방식 · 위치 · 키 이름 · secret 이름뿐입니다 (값은 전과 같이 이 기기의 vault 에만). 실제로 보내는 항목은 전과 같이 헤더 · 쿼리 행에 있습니다 — Preview · 게시물이 보내는 요청은 바뀌지 않습니다.
  - 저장된 방식은 그 항목이 요청에 쓴 그대로 있는 동안 따릅니다. 헤더 탭에서 그 행을 지우면 인증 탭은 「없음」 을 보이고 (다른 secret 참조 행을 인증 항목으로 보지 않습니다), 이름만 바꾸면 바뀐 이름의 API key 로 보입니다. Authorization 헤더가 있으면 그것을 보입니다. cURL 을 붙여 넣으면 붙여 넣은 요청에서 다시 읽습니다.
  - 인증 탭에서 한 번도 정한 적 없는 API (cURL 붙여넣기 · 가져오기로 만든 것) 는 요청에서 읽습니다 — Authorization 헤더와 잘 알려진 API key 이름 (`X-API-Key` 헤더 · `api_key` 쿼리 등) 만 인증 항목으로 봅니다.
  - 실행 취소는 헤더 · 쿼리 행과 인증 방식을 함께 되돌립니다. Code 보기의 API 파일에도 `auth` 가 보이고 고칠 수 있습니다.
- 배치보다 낮은 창에서 패널 사이 경계를 끌면, 끈 경계 양쪽 패널의 크기만 배치에 반영됩니다. 전에는 그쪽 묶음 전체가 낮은 창에 맞춘 모습 (옆 열로 넘어간 패널 · 줄어든 높이) 으로 저장돼, 창을 키워도 두 열로 남고 건드리지 않은 패널의 높이도 줄어 있었습니다.
  - 낮은 창이 만든 옆 열의 폭을 바꾸면 그 폭은 낮은 창에서만 쓰입니다 — 창을 키우면 배치대로 한 열이고, 다시 낮추면 옆 열이 끌어 둔 폭으로 섭니다 (새로고침 뒤에도).
  - 낮은 창에서 패널을 다른 자리로 끌어 옮기면, 그 패널이 빠진 쪽은 패널을 닫았을 때처럼 배치에서 그 패널만 빠집니다. 전에는 남은 패널들이 낮은 창의 모습 (두 열 · 줄어든 높이) 으로 저장됐습니다.
- 패널 레이아웃을 초기화하면 Navigator 가 기본 폭 (228) 으로 섭니다 (데이터 패널이 같은 열에 열려 있어도). 전에는 640 으로 넓게 섰습니다.
  - **Why**: 기본 배치의 열 폭을 그 열의 숨은 패널까지 포함한 가장 넓은 기본 폭으로 잡아, 작업 영역 전체 폭으로 열리는 데이터 패널이 열 폭을 키웠습니다. 이제 열 폭은 그 열에 보이는 첫 패널이 정하고 (패널을 하나씩 켤 때와 같습니다), 다른 패널의 폭은 그 패널이 혼자 열을 열 때 씁니다.
- Builder 를 낮은 창에서 처음 열어도 패널이 자기 기본 높이를 갖습니다. 전에는 처음 만든 기본 배치가 그 창 높이로 저장돼, 창을 키운 뒤 연 패널도 낮은 높이로 열렸습니다.
- 위치: `packages/shared/src/catalog/document/types.ts` · `packages/shared/src/catalog/document/validation.ts` · `packages/shared/src/schemas/dataChange.ts` · `apps/builder/src/builder/stores/utils/dataChange.ts` · `apps/builder/src/builder/panels/datatable/editors/authPreset.ts` · `apps/builder/src/builder/panels/datatable/editors/ApiEndpointEditor.tsx` · `apps/builder/src/builder/panels/datatable/editors/ApiEndpointEditor.css` · `apps/builder/src/builder/layout/panelWorkspaceRuntime.ts` · `apps/builder/src/builder/layout/panelWorkspaceLayoutV4.ts` · `apps/builder/src/builder/stores/panelLayout.ts`
