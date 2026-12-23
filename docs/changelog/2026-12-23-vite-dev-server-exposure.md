## [개발 서버 취약점 업데이트 · 배포판 Compare Mode · 팔레트 툴팁] - 2026-12-23

### Security

- **개발 서버가 같은 네트워크에 열려 있어 Vite 원격 코드 실행 취약점 (CVE-2026-140097 · GHSA-p4f5-76q4-ffq7) 의 영향 조건에 해당했다** — Vite 8.3.5 → 8.3.8 (`~8.3.7`) · Rolldown 1.2.16 → 1.2.19 로 올리고, dev 서버의 `host` 를 `0.0.0.0` 에서 `127.0.0.1` 로 바꿨다. Why: 버전만 올리면 접근 제한이 없는 dev 전용 `/api/proxy` 가 계속 네트워크에 열려 있다. 이제 다른 기기에서는 dev 서버에 접속할 수 없다

### Fixed

- **배포판에서 Compare Mode 의 CSS 쪽이 404 로 비어 있었다** — Why: Preview iframe 주소가 `/preview.html` 로 고정돼 배포 base (`/composition/`) 가 빠졌다. 다른 자산처럼 `BASE_URL` 아래로 연다
- **컴포넌트 팔레트 툴팁에 「common.addElement」 가 그대로 보였다** — Why: 없는 번역 키를 불렀다 (`builder.addElement` 가 맞다). 없는 키는 오류 없이 키 문자열로 나오므로, 코드에 적은 키가 두 언어에 모두 있는지 대조하는 테스트 (`translationKeys.static.test.ts`) 를 추가했다
