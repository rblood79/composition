# Composition과 주요 빌더 5개 제품군 비교

작성·조회일: 2026-12-09 · Composition 기준: `67ddba4029` 및 조사 시점 작업 트리

> 2026-12-09 후속 정정: 초기 판독에서 구 ADR-154 allowlist를 현재 Catalog 편집 경로로 오인했다. 현재 typography·border·radius의 breakpoint override는 지원된다. 실제 제한은 좁은 관리 메뉴, 공통 Fill 레이어, 고정 breakpoint, 유동 typography 값 형식이다.

## 1. 판단 요약

**Composition의 현재 자산은 디자인 시스템과 데이터가 연결된 웹앱 편집기다. 상용 제품과의 큰 간극은 관리형 배포, 팀 운영, 방문자 인증, 콘텐츠 발행 운영에 있다.** Table·Chart·Gantt·Calendar, Collection/API 저장, 실행 UI에 연결되는 테마는 차별화 후보다. 반응형의 고정 breakpoint·Fill 레이어·유동 typography와 복잡한 업무 로직도 보완이 필요하다.

Framer·Webflow·Wix Studio와 경쟁하려면 사이트를 제작한 뒤 고객에게 넘기고 운영하는 과정이 중요하다. Figma와는 디자인 시스템·협업 경험을, Bubble과는 데이터·권한·서버 실행의 연결을 비교해야 한다. 컴포넌트 수나 렌더 엔진 기술만으로 종합 우위를 주장할 근거는 없다.

**권장 포지션은 ‘기존 API와 디자인 시스템을 연결하는 데이터 중심 웹앱 빌더’다.** 이는 현재 소스에서 도출한 전략 제안이며, 고객 수요·지불 의사까지 검증한 결론은 아니다.

## 2. 비교 대상과 조사 방법

| 제품군      | 비교 범위                                     | 대표 사용자·선정 이유                                     |
| ----------- | --------------------------------------------- | --------------------------------------------------------- |
| Composition | 현재 저장소의 Builder·Preview·Publish         | 디자인 시스템을 적용한 데이터·업무 UI 제작                |
| Framer      | 디자인 캔버스·CMS·협업·사이트 운영            | 브랜드·마케팅 사이트 제작자                               |
| Figma       | Design + Sites + Make, Dev Mode 보조 참조     | 제품 디자인·팀 라이브러리·디자인에서 실행 결과물로의 확장 |
| Webflow     | Designer·CMS·운영 도구, Cloud 별도 구분       | 정교한 반응형 사이트·콘텐츠·마케팅 운영                   |
| Wix Studio  | Studio Editor·CMS·개발자 플랫폼·비즈니스 기능 | 에이전시·고객 사이트 제작 및 인계                         |
| Bubble      | 웹 앱 편집·DB·workflow·호스팅                 | 데이터와 업무 로직을 가진 서비스 구축                     |

‘상위 5개’는 시장점유율 순위가 아닌 대표 경쟁 범위 선정이다. 커머스 전용 제품과 AI 코드 생성 전용 제품은 이번 비교에서 제외했다. Figma의 서로 다른 제품 기능이 하나의 파일·요금제에서 모두 결합된다고 가정하지 않았다.

- Composition: 현재 소스·타입·연결 경로와 ADR의 기존 검증 기록을 읽었다. 이번 조사에서 Builder를 직접 조작하거나 테스트·벤치마크를 재실행하지 않았다.
- 경쟁 제품: 공식 제품·도움말 문서를 직접 조회했다. 유료 계정에서 모든 기능을 실사용한 평가는 아니다. 공식 기능 설명은 품질·신뢰성 실증과 다르다.
- §3 분류표는 **지원 범위 분류**이며 품질 점수·시장점유율·성능 순위가 아니다. `미확인`은 `미지원`을 뜻하지 않는다.
- 진행 중인 ADR-337은 Proposed이므로 구현에 포함하지 않았다. 기존 2026-07 비교 문서의 ‘반응형 wiring 미완성’ 같은 과거 평가는 현재 코드로 대체했다.

## 3. 기능 범위

`지원`: 해당 기능의 주요 경로를 소스 또는 공식 문서에서 확인. `부분`: 중요한 범위 제한. `연동`: 코드·외부 서비스·별도 실행 환경 연결이 필요. `미확인`: 이번 근거로 판정 보류. `불가`: 공식적으로 해당 내보내기를 지원하지 않음. Composition의 ‘지원’은 코드 경로 확인이며 상용 운영 성숙도 인증이 아니다. 세부 근거는 이어지는 표와 §8에 있다. Figma는 Design·Sites·Make를 한 제품으로 묶지 않았고, Webflow는 Designer와 Cloud를 구분했다.

| 파트             | Composition | Framer | Figma  | Webflow | Wix Studio | Bubble |
| ---------------- | ----------- | ------ | ------ | ------- | ---------- | ------ |
| 시각 편집        | 지원        | 지원   | 지원   | 지원    | 지원       | 지원   |
| 반응형 스타일    | 부분        | 지원   | 지원   | 지원    | 지원       | 지원   |
| 테마·재사용      | 지원        | 지원   | 지원   | 지원    | 지원       | 지원   |
| 데이터 업무 UI   | 지원        | 연동   | 연동   | 연동    | 연동       | 지원   |
| CMS·데이터 운영  | 부분        | 지원   | 지원   | 지원    | 지원       | 지원   |
| 업무 로직        | 부분        | 연동   | 연동   | 연동    | 연동       | 지원   |
| 방문자 인증      | 미확인      | 미확인 | 미확인 | 연동    | 지원       | 지원   |
| 관리형 배포      | 미확인      | 지원   | 지원   | 지원    | 지원       | 지원   |
| SEO·운영         | 부분        | 지원   | 부분   | 지원    | 지원       | 지원   |
| 팀 공동 작업     | 미확인      | 지원   | 지원   | 지원    | 지원       | 지원   |
| AI 제작          | 지원        | 지원   | 지원   | 지원    | 지원       | 지원   |
| 완전 독립 export | 미확인      | 불가   | 미확인 | 부분    | 불가       | 불가   |

### 제작·디자인

| 파트           | Composition                                              | Framer                        | Figma                                       | Webflow                            | Wix Studio                         | Bubble                     |
| -------------- | -------------------------------------------------------- | ----------------------------- | ------------------------------------------- | ---------------------------------- | ---------------------------------- | -------------------------- |
| 시각 편집      | Skia Canvas, graph 명령·History                          | 캔버스에서 레이아웃·효과 편집 | Design 편집, Sites 웹 제작                  | CSS 중심 시각 편집                 | 사이트·반응형 편집                 | 앱 화면 시각 편집          |
| 반응형         | **3단계 고정; typography·border·radius도 override 지원** | breakpoint 기반 편집          | Sites responsive layout                     | breakpoint별 스타일 cascade        | 사용자 breakpoint·responsive units | responsive layout engine   |
| 디자인 시스템  | 역할 토큰·Light/Dark·definition/override                 | 재사용 컴포넌트·스타일        | 변수·모드·라이브러리·slots                  | variables·classes·shared libraries | design libraries·전역 스타일       | reusable elements·styles   |
| 데이터 업무 UI | Table·Chart·Gantt·Calendar 등                            | React component 확장          | Make 코드·패키지 활용                       | code component·Cloud 확장          | 앱·코드 확장                       | DB·workflow를 연결한 앱 UI |
| 접근성         | RAC 기반 동작·DOM, 일부 과거 키보드 검증                 | 접근성 도구·작성 지침         | Design과 실제 Sites/Make 결과를 구분해야 함 | Audit panel·대체 텍스트·대비 도구  | 기능·출력별 추가 검증 필요         | 기능·출력별 추가 검증 필요 |

외부 근거: [Framer 제품](https://www.framer.com/), [개발자 기능](https://www.framer.com/developers/), [Figma 디자인 시스템](https://www.figma.com/design-systems/), [Sites](https://www.figma.com/sites/), [Make](https://www.figma.com/make/), [Webflow 디자인](https://webflow.com/feature/design), [breakpoints](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview), [접근성](https://webflow.com/accessibility), [Wix Studio 기능](https://www.wix.com/studio/features), [Bubble 기능](https://bubble.io/features).

**시각 편집:** Composition의 Canvas와 DOM이 catalog 시각 정의를 함께 소비하는 구조는 실행 결과와 설계를 연결하는 자산이다. 반면 별도 Skia·레이아웃 엔진과 브라우저 CSS 사이의 정합성을 계속 유지해야 한다. Figma 수준의 범용 벡터 편집이나 더 나은 편집 성능은 이번 근거로 확인되지 않았다. [C1·C2]

**반응형:** 현재 Catalog 문서는 `responsive.mobile.visual`에 typography·border·radius 등을 저장하며, 일반 스타일 편집도 활성 breakpoint로 쓴다. 초기 보고의 ‘typography는 전역 전용’ 평가는 잘못됐다. 실제 격차는 1280px·768px의 고정 3단계, Layout 중심의 Add override 메뉴, breakpoint 축이 없는 다중 Fill 레이어, 숫자·px·토큰 중심 font-size 형식이다. Webflow는 breakpoint별 스타일 cascade와 상속 출처 UI를 제공한다. [C3] [Webflow 스타일 패널](https://help.webflow.com/hc/en-us/articles/33961362040723-Style-panel-overview)

**테마·컴포넌트:** Accent+Tone과 선택 팔레트가 Light/Dark 역할 토큰 및 실행 컴포넌트로 이어지는 것은 Composition의 좋은 데모 소재다. 다만 전역 변수·Dark 모드 자체는 Figma 등에도 있다. 차별화할 부분은 ‘테마 변경 후 복잡한 데이터 화면까지 일관되게 작동하는가’다. 조직 라이브러리 승인·배포와는 별개다. [C4·C5] [Figma 변수·라이브러리](https://www.figma.com/design-systems/)

**접근성:** RAC 채택은 기본 동작 품질을 확보하는 기반이다. 페이지 구조, 레이블, 사용자 지정 색상, 확장 컴포넌트, Builder 조작 접근성까지 자동 보장하지 않는다. 어느 제품에도 이 조사만으로 WCAG 전체 적합 판정을 내리지 않는다. Composition의 기존 검증도 대상 상태와 Preview/Publish 경로에 한정한다. [C5]

### 데이터·로직·AI

| 파트        | Composition                                                 | Framer                        | Figma                                 | Webflow                    | Wix Studio                  | Bubble                         |
| ----------- | ----------------------------------------------------------- | ----------------------------- | ------------------------------------- | -------------------------- | --------------------------- | ------------------------------ |
| CMS·데이터  | Collection/API·필터·정렬·paging·변경 저장; 발행 운영은 별도 | CMS·동적 콘텐츠               | Sites CMS; Make는 Payload CMS 별도    | CMS·headless API           | CMS·dynamic pages·Data API  | 내장 DB·API·privacy rules      |
| 업무 로직   | When→Do 순차 실행, 변수·API·Collection 액션                 | 코드·API 확장 경로            | Make 코드 기반                        | Cloud의 custom logic·API   | JS frontend/backend·앱      | 시각 workflow·서버 실행        |
| 방문자 인증 | Builder 라이선스와 별개; 통합 회원 제품 미확인              | 외부/코드 설계 범위 확인 필요 | Sites 접근 제한과 앱 회원 인증을 구분 | Cloud에서 custom auth 구현 | Members Area·역할별 접근    | 내장 사용자 계정·privacy rules |
| AI 제작     | 설정형 provider·agent loop·planner                          | 캔버스·CMS agent              | Make·디자인 문맥·코드 편집            | agentic 제작·콘텐츠·운영   | responsive·코드·콘텐츠 보조 | 앱 생성·AI Agent, Beta 표시    |

외부 근거: [Framer CMS](https://www.framer.com/cms/), [Framer API](https://www.framer.com/developers/), [Sites CMS](https://help.figma.com/hc/en-us/articles/35995403973783-Guide-to-Figma-Sites-CMS), [Figma Make](https://www.figma.com/make/), [Webflow 플랫폼](https://webflow.com/platform), [Webflow Cloud](https://webflow.com/feature/cloud), [Wix CMS](https://www.wix.com/studio/cms), [Wix 개발자 플랫폼](https://www.wix.com/studio/developers), [Wix 회원](https://support.wix.com/en/article/studio-editor-using-the-members-area), [Bubble 개요](https://manual.bubble.io/what-is-bubble.md), [Bubble 기능](https://bubble.io/features).

**데이터:** Composition은 단순 mock 바인딩 단계가 아니다. Publish의 API 조회와 변경 저장 코드가 있다. 하지만 외부 API를 호출하는 frontend와 DB·권한·서버 workflow까지 운영하는 플랫폼은 범위가 다르다. CMS의 콘텐츠 승인·예약 발행·편집자 권한도 별도 확인이 필요하다. [C6·C7]

**로직:** 현재 interaction rule은 순차 액션을 제공하지만 조건부 실행·debounce·throttle·template을 포함하지 않는다고 스키마가 명시한다. Bubble의 backend workflow와 동급이라고 평가할 수 없다. 복잡한 로직을 외부 backend에 맡길 제품이라면 그 연결·오류 처리·재시도·권한 경계를 우선 완성하는 것이 합리적이다. [C8] [Bubble 기능](https://bubble.io/features)

**인증·보안:** Builder 라이선스, API 자격증명, 배포 사이트 방문자 인증은 서로 다른 문제다. Composition의 secret 분리와 auth preset은 존재하지만 그것만으로 방문자별 데이터 권한이나 server secret proxy가 제공되는 것은 아니다. 외부 API 서비스가 담당할 책임과 빌더가 보장할 경계를 제품 문서에 명확히 해야 한다. [C9]

**AI:** Composition에도 OpenAI-compatible endpoint와 agent 실행 경로가 있다. ‘AI 없음’은 잘못된 평가다. 로컬·사내 gateway를 선택할 수 있다는 점은 차별화 후보지만 완전한 오프라인 제품이라는 뜻은 아니다. 경쟁 제품도 AI를 캔버스·CMS에 통합하고 있으므로 생성 기능 유무보다 결과 수정 가능성·실패 복구·성공률로 비교해야 한다. Make의 로컬 codebase 실행은 조회한 페이지에서 Coming soon으로 표시되어 현재 제공 기능으로 계산하지 않았다. [C10] [Framer](https://www.framer.com/), [Figma Make](https://www.figma.com/make/)

### 배포·운영·팀 작업

| 파트      | Composition                                     | Framer                      | Figma                                   | Webflow                            | Wix Studio                      | Bubble                                |
| --------- | ----------------------------------------------- | --------------------------- | --------------------------------------- | ---------------------------------- | ------------------------------- | ------------------------------------- |
| 실행·배포 | JSON Blob→별도 Publish runtime, hash route      | 관리형 호스팅·도메인        | Sites 웹 게시·도메인                    | 사이트 호스팅·Cloud                | Wix 호스팅                      | 앱 호스팅·도메인                      |
| SEO·분석  | 기본 head·manifest; SSR/SSG·sitemap 운영 미확인 | SEO·analytics·localization  | Sites 메타·검색 설정·GA 연결            | SEO·Analyze·Optimize·Localization  | SEO·SSR·비즈니스 운영           | 메타·sitemap·robots·redirect 설정     |
| 공동 작업 | 로컬 autosave·충돌 감지; multiplayer 미확인     | 댓글·branch·review·staging  | 공유 디자인 시스템·협업 기반            | 권한·승인·게시 workflow            | 동시 편집·역할·다중 사이트 관리 | 협업·버전·branch 기능, plan 차등      |
| 이식성    | JSON·JSX code view; 완전 독립 앱 export 미검증  | standalone HTML export 불가 | 제품별 구분 필요, 전체 이식성 판정 보류 | 정적 코드 export 가능, CMS 등 제외 | 전체 사이트 외부 hosting 불가   | 데이터 반출 가능, 앱 코드 export 불가 |

외부 근거: [Framer 협업](https://www.framer.com/collaborate/), [localization](https://www.framer.com/academy/lessons/localization), [hosting/export](https://www.framer.com/help/articles/can-i-export-my-website-to-html-and-self-host-it/), [Sites 설정](https://help.figma.com/hc/en-us/articles/31242875661591-Edit-website-settings), [Webflow 플랫폼](https://webflow.com/platform), [code export](https://help.webflow.com/hc/en-us/articles/33961386739347-How-do-I-export-my-Webflow-site-code), [Wix 기능](https://www.wix.com/studio/features), [Wix export 제약](https://support.wix.com/en/article/exporting-or-embedding-your-wix-site-elsewhere), [Bubble 설정](https://manual.bubble.io/core-resources/bubbles-interface/settings-tab), [Bubble 소유권](https://manual.bubble.io/account-and-marketplace/application-and-data-ownership).

**Publish:** Composition에는 실제 실행 runtime이 있다. 그러나 현재 버튼의 경로는 프로젝트 Blob을 `/publish/`에서 여는 것이다. 고객이 관리형 서비스에 배포하고 도메인을 연결하며 이전 릴리스로 복구하는 흐름까지 확인된 것은 아니다. 사이트 빌더로 판매하려면 가장 먼저 닫아야 할 간극이다. [C11]

**SEO·다국어:** title·description·lang·favicon·manifest는 구현되어 있으므로 ‘SEO 없음’도 부정확하다. hash routing과 클라이언트 head 갱신만으로 검색 크롤러용 초기 HTML·경로별 메타·sitemap·redirect 운영을 충족한다고 볼 수는 없다. 페이지 언어 지정은 locale별 콘텐츠 번역·URL 운영과 다르다. [C12]

**협업:** undo/redo와 autosave 충돌 감지는 동시 공동편집·댓글·검토·발행 승인의 대체 기능이 아니다. 개인·폐쇄망 단독 제작을 먼저 공략하면 우선순위를 낮출 수 있지만 팀 제품을 표방하려면 핵심 격차다. [C1·C13]

**코드 소유·이식성:** Composition의 저장소를 직접 수정할 수 있다는 사실과 최종 사용자가 독립 실행 프로젝트를 내려받는 기능은 다르다. code view를 완전한 React export로 설명하면 안 된다. Webflow도 정적 코드 export에 CMS·회원·커머스·폼 동작 등이 포함되지 않는다. 이식성을 차별화하려면 ‘새 머신에서 다운로드 결과만으로 빌드·실행·API 연결’까지 검증해야 한다. [C14] [Webflow export 제한](https://help.webflow.com/hc/en-us/articles/33961386739347-How-do-I-export-my-Webflow-site-code)

## 4. 성능: 확인된 수치만 비교

아래 수치는 **2026-11-26 ADR-319의 과거 내부 A/B 측정**이다. 경쟁 제품 성능값이나 현재 HEAD 재측정값이 아니다. 긴 텍스트가 서로 다른 1,000개 항목의 크기 조절을 production·headed Chrome·교대 3쌍에서 측정한 p95 범위다. 4x는 CPU throttling 조건이다.

| 조건                   | 개선 전 p95   | 개선 후 p95     | 해석                                                               |
| ---------------------- | ------------- | --------------- | ------------------------------------------------------------------ |
| CPU 1x                 | 60.1–75.1ms   | 17.1–21.1ms     | 크게 개선했으나 60Hz 한 프레임 16.7ms보다 높고 첫 측정 LoAF가 남음 |
| CPU 4x                 | 300–321ms     | 81–84ms         | 개선했으나 절대 성능 기준 미달                                     |
| 경쟁 제품 동일 fixture | 측정하지 않음 | 측정하지 않음   | 우열 판정 불가                                                     |
| Gantt 5,000행          | 미측정 기록   | 이번에도 미측정 | 대규모 성능 일반화 불가                                            |

근거: [ADR-319](../../../adr/completed/319-canvas-resize-preview-paint-reuse-rewrap-batching.md), [ADR-335](../../../adr/completed/335-composition-components-rac-anatomy.md). 60Hz 선은 호환성 최소 예산 참고이며 모든 디스플레이의 목표 상한이 아니다.

**공정한 후속 벤치마크:** 동일 콘텐츠·브라우저·장비·viewport에서 (1) 30페이지 사이트 열기, (2) 1,000개 텍스트 크기 변경, (3) 모바일 전환, (4) 데이터 1,000행 조회·편집 저장, (5) 게시 결과 로딩을 각각 측정한다. p50/p95/p99, 실패율, 메모리, 작업 완료 시간을 분리한다. 지원하지 않는 시나리오는 0점 대신 N/A로 두며, Builder 편집 성능과 방문자 웹 성능을 섞지 않는다.

## 5. 경쟁 제품별 판단과 가져올 패턴

| 상대       | 현재 제공 범위에서 배울 점                   | Composition의 대응 방향                                      | 피해야 할 주장                                           |
| ---------- | -------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------- |
| Framer     | 캔버스→CMS→검토→게시의 연결                  | 업무 UI도 같은 짧은 흐름으로 완성                            | ‘디자인 툴이라 데이터·API·AI가 없다’                     |
| Figma      | 변수·라이브러리·디자인 문맥을 팀 작업에 연결 | 실행 컴포넌트와 실제 데이터의 일관성을 증명                  | ‘Figma는 웹사이트를 게시할 수 없다’                      |
| Webflow    | 반응형 스타일·CMS·SEO·사이트 운영            | breakpoint·Fill·유동 typography를 확장하고 배포 계약 완성    | ‘정적 사이트만 만들 수 있다’ — Cloud는 별도 앱 실행 범위 |
| Wix Studio | 고객 사이트 제작·회원·비즈니스 운영·인계     | 외부 시스템과 연결되는 업무 앱 인계 경험                     | ‘코드 확장이 없다’ — developer platform 존재             |
| Bubble     | DB·권한·backend workflow·배포 연결           | 기존 API 기반 frontend에 집중하거나 backend 제품 범위를 명시 | ‘Collection 바인딩이 있으므로 동급 backend다’            |

위 방향은 §3의 제공 기능을 토대로 한 분석자의 해석이다. 학습 난이도·고객 만족도·실제 작업 속도는 사용자 실험 없이 우열을 정하지 않았다.

## 6. 과금·총비용 비교 시 고려할 점

| 제품        | 비용 비교에서 먼저 고정할 조건                                                    |
| ----------- | --------------------------------------------------------------------------------- |
| Composition | 현재 상용 가격 비교 근거 부족. 개발·검증·호스팅·외부 API·모델 사용·운영 인력 포함 |
| Framer      | 사이트 규모, 편집 인원, CMS·locale·운영 기능의 필요 범위                          |
| Figma       | Design·Sites·Make 사용 범위, 좌석·AI 사용·사이트 운영 조건을 구분                 |
| Webflow     | Workspace와 Site를 구분. export·CMS·Localization·Cloud 요구를 별도 확인           |
| Wix Studio  | 사이트별 plan, CMS·저장 공간·협업 인원·결제 필요 여부                             |
| Bubble      | 프로젝트 plan, workload units와 초과 사용, 유료 plugin                            |

현재 금액·할인·지역 통화·Enterprise 계약을 정규화하지 않았으므로 최저가 순위는 제시하지 않는다. Wix의 사이트별 요금과 Bubble의 workload 과금은 비용 증가 방식이 다르다. [Wix plans](https://support.wix.com/en/article/wix-studio-upgrading-sites), [Bubble pricing 구조](https://manual.bubble.io/account-and-marketplace/account-and-billing/pricing-plans). Webflow export에는 유료 Workspace 조건이 있다. [Webflow export](https://help.webflow.com/hc/en-us/articles/33961386739347-How-do-I-export-my-Webflow-site-code)

## 7. Composition 권장 우선순위

이는 구현 승인이나 새 ADR이 아닌 제품 전략 제안이다. 기간·인력 추정은 하지 않았다.

| 우선순위               | 과제                                                | 사용자에게 생기는 가치         | 완료를 입증할 흐름                                       |
| ---------------------- | --------------------------------------------------- | ------------------------------ | -------------------------------------------------------- |
| P0                     | 게시 산출물·호스팅 책임·배포/복구 계약              | 만든 결과를 고객이 실제로 사용 | 새 환경에 배포→URL 직접 접근→새로고침→이전 버전 복구     |
| P0                     | 방문자 인증·서버 secret·API 권한 경계               | 데이터 앱을 안전하게 운영      | 서로 다른 두 사용자로 조회/저장·권한 거부·세션 만료 검증 |
| P0                     | 반응형 관리 UI·breakpoint·Fill·유동 typography 보완 | 모바일에서 별도 디자인 완성    | 375/768/1280px에서 제목·그리드·폼 조정과 Canvas/DOM 확인 |
| P1                     | 대표 업무 앱 end-to-end 템플릿                      | 강점을 즉시 경험               | 목록→검색→상세→수정→저장 실패/재시도→게시 결과 재조회    |
| P1                     | 조건부 동작 또는 외부 로직 연결 계약                | 실제 업무 흐름 완성            | 유효성·권한·저장 결과에 따라 분기하고 오류 복구          |
| P1, 팀 고객이면 P0     | 공유·검토·권한·버전                                 | 여러 명이 안전하게 제작·인계   | 편집자/검토자 분리→충돌 처리→승인 게시→복구              |
| P1, 마케팅 고객이면 P0 | clean URL·초기 HTML·SEO·다국어                      | 검색과 콘텐츠 운영             | 페이지별 메타·크롤러 결과·sitemap·locale URL 검증        |
| P2                     | 독립 export·plugin 계약                             | 이식성·확장성 증명             | 다운로드 결과를 새 머신에서 빌드·실행, 문서 왕복 확인    |

제품 검증용 첫 시나리오는 **‘사내 API에 연결한 고객/작업 관리 앱’**을 권한다. Table·Chart·Calendar·Gantt·테마가 함께 드러나며, 랜딩 페이지 경쟁보다 현재 자산을 더 직접적으로 평가할 수 있다. 다만 API 보안·배포·인계가 완성되지 않으면 컴포넌트의 풍부함이 구매 이유로 이어지기 어렵다.

## 8. Composition 근거 색인

경로는 저장소 기준이며 라인은 조사 시점 기준이다. 코드를 읽은 근거와 과거 실행 기록을 구분했다.

| ID  | 확인 대상·근거                                                                                                                                                                                                                                     | 종류                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| C1  | `apps/builder/src/builder/catalogRuntime/workspace.ts:184,1087`, `history.ts:97,140`; `packages/shared/src/catalog/document/graph.ts:65`                                                                                                           | 문서·명령·History 소스       |
| C2  | `apps/builder/src/builder/workspace/canvas/skia/initCanvasKit.ts:34`; `packages/shared/src/catalog/runtime/layoutEngine.ts:7`; `packages/engine/src/lib.rs:44`                                                                                     | Canvas·레이아웃 소스         |
| C3  | `packages/shared/src/catalog/document/types.ts:1170`; `packages/shared/src/catalog/commands/setFields.ts:97`; `apps/builder/src/builder/panels/styles/catalog/catalogStylesHost.ts:813`; `packages/shared/src/catalog/resolution/resolver.ts:3837` | 현재 Catalog 반응형 경로     |
| C4  | `packages/shared/src/theme/appliedThemePalette.ts:1`; `packages/shared/src/catalog/runtime/paletteRoles.ts:37,86`; `apps/builder/src/builder/panels/themes/suggestedPalettes.ts:77`                                                                | 팔레트·역할 매핑             |
| C5  | `packages/shared/src/catalog/generated/componentRulesTable.ts:4019,14161,14452`; `packages/shared/src/components/StepList.tsx:8`; `docs/adr/completed/335-composition-components-rac-anatomy.md:250`                                               | 컴포넌트 소스·과거 live 기록 |
| C6  | `apps/publish/src/catalogSession.ts:21`; `packages/shared/src/collections/executeCollectionEndpoint.ts:21,41,94`                                                                                                                                   | Publish 데이터·API           |
| C7  | `packages/shared/src/collections/save/sendSave.ts:19,82`                                                                                                                                                                                           | 저장·실패 처리               |
| C8  | `packages/shared/src/interactions/interactionRule.types.ts:9,18`                                                                                                                                                                                   | 액션과 명시적 제약           |
| C9  | `apps/builder/src/auth/license/localAuth.ts:1`; `apps/builder/src/builder/panels/datatable/editors/authPreset.ts:1,34`; `packages/shared/src/catalog/runtime/catalogData.ts:96`                                                                    | 인증·secret 경계             |
| C10 | `apps/builder/src/services/ai/providers/OpenAICompatibleProvider.ts:1`; `apps/builder/src/services/ai/createAgentRunner.ts:114`                                                                                                                    | AI 설정·실행                 |
| C11 | `apps/builder/src/builder/main/openCatalogPublish.ts:12`; `apps/publish/src/App.tsx:90`                                                                                                                                                            | 게시 진입·hash routing       |
| C12 | `packages/shared/src/catalog/runtime/documentHead.ts:85,110,159`                                                                                                                                                                                   | 기본 메타·manifest           |
| C13 | `apps/builder/src/builder/catalogRuntime/autosave.ts:1,111`                                                                                                                                                                                        | autosave 충돌 처리           |
| C14 | `packages/shared/src/codeView/generate.ts:230,693`; `packages/shared/src/codeView/files/tree.ts:81`; `packages/shared/src/codeView/files/definitions.ts:111`                                                                                       | 코드 표현·파일 구조          |

‘미확인’ 항목은 저장소 전체 부재의 증명이 아니다. 경쟁 제품의 지원 범위도 plan·지역·beta 상태에 따라 달라질 수 있다. 실제 도입·판매 판단에는 동일 과제의 제작·배포·권한 실험을 추가해야 한다.

## 9. 앞선 비교에서 남긴 검토 항목

### 이벤트와 데이터 흐름

2025-11-26 조사에서는 이벤트를 일으키는 요소, 실행 조건, 실행 순서, 대상 범위를 구분했다. 아래는 당시의 비교 기준이다. 제품별 현재 요금제나 지원 여부는 이 기록으로 판정하지 않는다.

| 당시 비교한 제품     | 구별한 동작                                                 | 같은 과제를 비교할 때 확인할 점                                             |
| -------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------- |
| Webflow              | 트리거, 애니메이션 시간축, 대상 범위                        | 반복 요소 하나를 눌렀을 때 해당 항목의 자손만 움직이는가                    |
| Retool · ToolJet     | 이벤트 처리기, 조건부 쿼리, 응답 변환                       | 조건이 거짓일 때 요청을 생략하는가. 실패한 요청 뒤에 다음 동작을 실행하는가 |
| Bubble               | 화면 작업, 예약 작업, 데이터 변경 트리거                    | 브라우저를 닫아도 계속돼야 할 작업은 어디에서 실행하는가                    |
| Framer               | 요청 인자, 응답 경로, 캐시, 로딩·오류 상태                  | 인자가 바뀌면 이전 응답과 새 결과를 어떻게 구분하는가                       |
| Plasmic · Builder.io | 하위 요소에 제공하는 데이터, 편집 가능한 상태와 개발자 함수 | 반복 항목과 전역 상태의 이름이 같을 때 어떤 값을 읽고 어느 범위에 쓰는가    |

Composition에서는 [ADR-280](../../../adr/completed/280-interactions-rac-surface-registry-controlled-runtime.md)의 이벤트·상태 등록, [ADR-287](../../../adr/completed/287-interactions-do-from-reference-api.md)의 대상별 동작과 [ADR-284](../../../adr/completed/284-data-view-filter-sort-group-query.md)의 보기·순차 실행을 기준으로 대조한다. 당시 제안한 임의 스크립트 실행이나 병렬 실행이 지원된다는 뜻은 아니다. 데이터 쪽 사례는 [데이터 패널의 외부 출처 기록](../DATA_PANEL_EXTERNAL_SOURCES_2026-09.md)에서 이어진다.

### 팀 작업과 배포

2026-07-16 조사에서 남긴 검토 항목을 §7의 파일럿 시나리오에 적용하면 다음과 같다. 7월의 반응형 편집 미연결 평가는 이 문서 첫머리의 12월 9일 정정으로 대체한다.

- **조직과 역할** — 같은 사이트를 관리자·디자이너·콘텐츠 편집자·검토자·조회자로 열고, 읽기·편집·승인·게시 권한을 각각 확인한다. 사이트 방문자의 데이터 접근 권한은 따로 검증한다.
- **충돌과 복구** — 동일한 버전을 두 탭에서 편집하고 두 번째 저장에서 충돌을 감지하는지, 작업 손실 없이 변경 내용을 복구할 수 있는지 확인한다.
- **검토와 배포** — 테스트 환경과 운영 환경을 분리하고, 검토한 버전 그대로 게시한 뒤 직전 릴리스로 되돌린다. 각 단계의 승인자와 배포 이력을 확인한다.
- **인계와 운영** — 배포 결과물에 프로젝트의 비밀값이 없는지, 환경별 데이터 연결과 방문자 권한이 맞는지 확인한다. 페이지별 메타데이터, 검색 노출 설정, 언어별 URL도 배포한 페이지에서 검증한다.

이 목록은 검증할 과제다. 로컬 Publish 화면에서 동작한 것만으로 팀 승인·관리형 배포·복구가 가능하다고 판정하지 않는다.
