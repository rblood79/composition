## [서버 없는 납품 묶음 완료 — ADR-356 Implemented] - 2026-12-31

### Added

- Builder 에서 만든 화면을 고객의 웹서버에 올리는 파일로 내보내는 길이 끝까지 이어졌다. 인터넷이 없는 사내망과 HTTPS 가 아닌 주소에서도 열리고, API 주소는 `config.json` 으로 바꾼다. Chromium 과 WebKit 으로 확인했다. 첫 화면은 시험 조건에서 사내망 0.4 초, Fast 4G 1.9 초 안에 나온다.
