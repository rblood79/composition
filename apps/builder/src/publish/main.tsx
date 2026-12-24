/**
 * ADR-305 Decision 6 — Publish 별도 진입 (`publish/index.html`). 빌더 문서 (`index.html`) 의 route 가 아니라
 * 자기 문서라서 빌더 CSS (Tailwind · 빌더 chrome · `builder-components.css`) 를 싣지 않는다 — Publish 앱이
 * 직접 싣는 `pretendard.css` 와 `styles/index.css` (사용자 컴포넌트 시트) 만 실린다.
 *
 * 앱은 스스로 선다: 자산 해석기는 불러온 프로젝트 파일의 것 (`App.tsx` `setAssetUrlResolver`), 문구는 방문자
 * 브라우저 locale (`i18n/publishStrings.ts` — provider 없음).
 *
 * 이 진입은 Builder 빌드가 아니라 자기 빌드 (`vite.publish.config.ts`) 로 묶는다 — 앱을 정적으로 싣는다.
 * (한 빌드의 세 번째 진입이던 때는 `import()` 였다: 정적이면 이 진입의 RAC 가 `aria-runtime` 공유 그룹에
 * 들어가 Preview 첫 로드가 그 묶음을 받았다. 빌드가 갈린 지금은 그 그룹과 닿지 않고, 정적이라 진입 HTML 이
 * 앱의 CSS 를 `<link>` 로 싣고 청크를 한 단계 일찍 받는다.)
 */
import { createRoot } from "react-dom/client";
import PublishApp from "@composition/publish";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
createRoot(root).render(<PublishApp />);
