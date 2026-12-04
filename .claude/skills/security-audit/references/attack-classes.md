# 경계별 공격 부류 · 진입점 찾기

경계 번호는 [security agent §신뢰 경계](../../../../.claude/agents/security.md) 의 1 ~ 7 입니다. 각 부류는 「무엇이 결함인가」 와 「무엇은 결함이 아닌가」 를 같이 적습니다 — 아래 「결함 아님」 에 해당하면 후보로 올리지 않습니다.

## 진입점 찾기 (전체 감사 정찰용)

```bash
# 공통 범위: 소스만, 테스트 · live 스크립트 제외
# -P (PCRE) 필수 — git grep 기본 ERE 는 \b · \s 를 해석하지 않아 0 건으로 끝난다
P=(-- apps packages ':!*.test.*' ':!**/__tests__/**' ':(exclude,glob)**/scripts/**')
git grep -nP 'addEventListener\(\s*"message"|postMessage\(' "${P[@]}"        # 6 메시지
git grep -nP 'window\.open\(|location\.(href|assign|replace)' "${P[@]}"    # 6 이동
git grep -nP 'loadAsync\(|showDirectoryPicker|FileReader|\.text\(\)' "${P[@]}"  # 1 가져오기
git grep -nP 'JSON\.parse\(|response\.json\(\)|\.json\(\)' "${P[@]}"        # 2 데이터 진입
git grep -nP '\bfetch\(' "${P[@]}"                                          # 5 endpoint · 원격 자원
git grep -nP 'indexedDB|localStorage\.|sessionStorage\.' "${P[@]}"          # 비밀 · 상태 저장
git grep -nP 'innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML|new Function\(|eval\(' "${P[@]}"  # 6 DOM 주입
git grep -nP 'Object\.assign\(|structuredClone|\[key\]\s*=' "${P[@]}"       # 3 특수 키 (잡음이 많다 — 바깥 값 키만 추린다)
```

데이터 진입 목록의 정본은 `adr313Wiring.static.test.ts` 이고, 경계 4 의 AI 도구 목록은 `apps/builder/src/services/ai/tools/` 입니다. 정찰에서 위 grep 결과가 이 목록 밖에 있으면 그것 자체가 coverage 단위입니다.

## 1. 프로젝트 가져오기 · 저장 문서

- **zip 경로 · 크기**: zip 항목 이름 (`../`, 절대 경로, 같은 이름 중복) 이 asset 키 · 파일 경로로 쓰일 때, 항목 수 · 압축 해제 크기 상한이 실제로 걸리는지 (`packages/shared/src/assets/formatV2.ts` 의 `loadAsync`). 상한 없이 큰 파일을 여는 것 자체는 자기 화면 멈춤이라 결함이 아닙니다 — 다른 사람이 보낸 파일이 빌더 사용자의 저장된 다른 프로젝트 · 비밀 값에 닿을 때만 결함입니다.
- **검증 전 사용**: 바깥 문서가 문서 검증 (`validation.ts` · `graph.ts`) 전에 store · runtime · IndexedDB 에 쓰이는 경로. 다시 연 저장 문서 (IndexedDB) 도 바깥 값으로 봅니다 — 가져온 뒤 저장된 값이기 때문입니다.
- **폴더 열기**: `showDirectoryPicker` 로 연 폴더의 파일 이름 · symlink 가 사용자가 고르지 않은 경로를 읽게 하는지 (`projectDirectoryLink.ts`).

## 2. 데이터 진입

- **우회 진입**: intake 변환기를 거치지 않는 `JSON.parse` · `response.json()` 진입. 변환기 안이라도 행 · 필드 · 깊이 상한이 걸리는지.
- **값이 실행 문맥으로**: 행 값이 수식 · 템플릿 (`{{ }}`) · CSS 값 · URL 로 다시 해석되는 경로 — 표시용 문자열로만 쓰이면 결함이 아닙니다.

## 3. 특수 키 — prototype pollution

- 바깥 값의 키가 재귀 병합 · 경로 대입 (`a.b.c = v`) · 일반 대입으로 객체에 쓰이고, **그 뒤 오염된 속성을 읽는 코드 (gadget) 가 동작 · 권한 · 렌더를 바꿀 때**만 결함입니다. `JSON.parse` 결과에 `__proto__` 키가 있다는 사실 · 얕은 복사 · gadget 없는 오염은 결함이 아닙니다.
- `__proto__` 만이 아니라 `constructor.prototype` 경로 · `Object.assign` · 전개 · `Map` 이 아닌 객체를 사전으로 쓰는 곳을 같이 봅니다. 기존 방어 (transaction 의 `__proto__` 거절 · Code 보기 `['__proto__']` 표기) 를 새 경로가 지나는지 확인합니다.
- **DOM clobbering**: 사용자 문서의 `id` · `name` 속성이 Preview · Publish DOM 에 그대로 나가 전역 · form 속성을 가리고, 그 값을 코드가 신뢰할 때. 속성이 살아남는 경로와 가려진 값을 쓰는 코드 둘 다 있어야 합니다.

## 4. op 를 만드는 경로 · AI 도구

AI 관련 원칙: prompt injection 그 자체는 결함이 아닙니다. 코드 수준의 경계 실패가 있어야 합니다 — 모델 출력이 사용자가 의도하지 않은 op 를 실행하거나, 사람 전용 op 에 닿거나, 비밀 값을 밖으로 내보낼 때.

- **간접 주입**: 가져온 문서 값 · 데이터 행 · API 응답이 모델 context 에 들어가고, 그 결과 도구 호출이 사용자 승인 없이 문서를 바꾸는 경로.
- **도구 인자 → sink**: 모델이 만든 인자가 transaction 검증 없이 store · endpoint URL · 파일 경로에 닿는 경로. 도구 schema 는 모양만 좁힙니다 — 권한 · 안전한 URL 을 보장하지 않습니다.
- **schema 와 dispatcher 불일치**: schema 가 허용하는 별칭 · 추가 필드 · 형 변환을 dispatcher 가 다르게 해석하는 곳 (`dataProposalDispatcher.ts`).
- **승인 결속**: 사용자가 본 제안과 실제 실행 인자가 달라질 수 있는지 (승인 뒤 인자 변경 · 다른 대상 · 다음 턴).
- **사람 전용 op 노출**: `HUMAN_ONLY_DATA_OPS` 가 새 도구 · 묶음 op 로 새는지.
- **반복 비용**: 한 요청이 BYOK 키로 끝없는 호출을 만드는 경로 — 상한 · 취소가 없을 때만.
- **출력 렌더**: 모델 출력 (markdown · HTML) 이 escaping 없이 DOM 에 들어가는 경로.

Code 보기 역편집 · 데이터 sink · 동기화도 같은 기준입니다: 문서 명령 → transaction 검증을 지나지 않고 store 를 바꾸면 결함 후보입니다.

## 5. endpoint 호출 · 자격 증명

- **host 변경**: 사용자 값 · 행 값 · 변수가 URL 템플릿의 host 부분을 바꿔, 비밀 header 를 붙인 요청이 다른 서버로 가는 경로 (`executeCollectionEndpoint.ts`).
- **비밀 노출**: `secretMappings` · BYOK 키 (`secretVault.ts` · `byokKeyStore.ts`) 가 문서 · export zip · 로그 · Preview 메시지 · Code 보기 출력 · URL query 에 실리는 경로. IndexedDB 에 토큰이 있다는 사실만으로는 결함이 아닙니다 — 권한이 더 낮은 읽는 쪽 (Preview iframe · Publish 런타임 · export) 이 있어야 합니다.
- **풀리지 않은 템플릿 전송**: `{{ }}` 가 남은 채 요청이 나가는 경로.
- **원격 자원**: 사용자 문서의 이미지 · 글꼴 URL 을 빌더가 `fetch` 할 때 (`imageCache.ts` · `customFonts.ts`) 자격 증명 · 내부 주소로 가는지. 브라우저 앱이라 서버 SSRF 는 해당하지 않습니다.

## 6. Preview · Publish 메시지와 렌더

- **postMessage 수신**: 민감한 동작 전에 정확한 origin allowlist 와 `event.source` 를 둘 다 확인하는지 (`CatalogPreviewFrame.tsx` · `catalogPreviewApp.ts`). 부분 문자열 · 접두사 · 앵커 없는 정규식 비교는 origin 확인이 아닙니다.
- **postMessage 송신**: 비밀 · 문서 내용을 `targetOrigin: "*"` 로 보내는 곳.
- **DOM 주입**: 문서 값이 `href` · iframe `src` · CSS `url()` · 생성 CSS · `innerHTML` 류로 DOM 에 닿는 경로. React 의 텍스트 escaping 과 `javascript:` href 차단은 실제 방어입니다 — 그 방어 밖 (`window.open(href)` · `location` 대입 · CSS 문자열) 을 봅니다.
- **이동**: 문서 값이 `window.open` · `location` 으로 가는 곳에서 scheme 제한 (`javascript:` · `data:`) 이 있는지, `noopener` 를 쓰는지 (`domView.runtime.ts` · `openCatalogPublish.ts`).
- **Publish 방문자 피해**: Publish 런타임이 다른 사람이 만든 문서를 방문자 브라우저에서 렌더할 때의 주입. 배포 header (CSP · frame-ancestors) 가 결정적이면 「확인 필요」 로 두고 그 header 를 적습니다.

## 7. 라이선스 · 업로드

- **라이선스**: 서명 검증을 건너뛰는 분기, 만료 · 시각 비교, 공개키 대신 토큰 안 값을 신뢰하는 경로 (`licenseToken.ts`).
- **업로드 (TUS)**: offset · 길이 header 변조, 크기 상한, upload URL 을 응답 값으로 바꿀 수 있는지 — 기존 `attack.corpus.test.ts` 의 입력 밖인 경로.

## 공급망 (경계 밖 — 전체 감사에서 사용자가 지정했을 때만)

- `patches/*.patch` 가 보안 동작 (escaping · origin 확인) 을 바꾸는지.
- `postinstall` (`prepare:specs` · `prepare:upload`) 이 바깥 입력을 내려받아 실행하는지.
- `.github/workflows/` 가 외부 PR 코드를 비밀 값이 있는 job 에서 실행하는지.
