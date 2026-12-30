## [게시 화면이 자기 폴더만으로 열리고 HTTPS 가 아닌 주소에서도 열림 — ADR-356 Phase 2] - 2026-12-31

### Changed

- 배포물의 `publish/` 폴더에 게시 화면의 파일이 모두 들어간다. 이 폴더만 웹서버의 어느 경로에 올려도 열린다. 전에는 Builder 의 `assets/` 와 섞여 있었고 `/composition/` 아래에서만 열렸다. Builder 의 게시 버튼이 여는 주소는 그대로다.
- `https` 도 `localhost` 도 아닌 주소 (예: 사내망의 `http://10.0.0.5/`) 에서 게시 화면이 열린다. 전에는 「프로젝트를 불러올 수 없습니다」 가 떴다.
- 주소에 `?project=` 가 없을 때 찾는 프로젝트가 서버 맨 위의 `/manifest.json` 에서 게시 화면 옆의 `project/manifest.json` 으로 바뀌었다.
- 폴더에 파일 목록 `runtime.json` (경로 · 크기 · sha256) 이 생겼다. 납품 묶음을 내보내는 기능은 아직 없다.
