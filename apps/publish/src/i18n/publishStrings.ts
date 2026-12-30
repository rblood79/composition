/**
 * publish 앱 자신의 문구 (ADR-200 후속).
 *
 * 여기 있는 것은 배포된 페이지의 **셸** 이다 — 프로젝트 로드 실패, 로딩 화면, 파일
 * 드롭존, 빈 페이지 안내. 읽는 사람은 그 페이지의 **방문자**이므로 언어도 방문자를
 * 따른다: provider 를 두지 않고 `useLocalizedStringFormatter` 가 브라우저 locale 로
 * 떨어지게 둔다 (`ko` 처럼 지역 없는 값도 `ko-KR` 로 매칭된다).
 *
 * 컴포넌트가 스스로 그리는 상태 문구는 `@composition/shared` 의 사전이 따로 갖는다 —
 * 이쪽은 셸, 저쪽은 컴포넌트라 수명과 소유가 다르다.
 */
import { useMemo } from "react";
import { useLocalizedStringFormatter } from "@react-aria/i18n";

/** 두 locale 이 같은 키를 갖는지 타입이 강제한다 */
interface PublishStringTable {
  loadTitle: string;
  retry: string;
  loadingProject: string;
  uploadLabel: string;
  dropInstructions: string;
  chooseFile: string;
  noPages: string;
  bundleProjectMissing: string;
  bundleConfigMissing: string;
  bundleConfigFormat: string;
  bundleConfigServer: string;
  bundleConfigAbsent: string;
}

export type PublishStringKey = keyof PublishStringTable;

export type PublishTranslate = (key: PublishStringKey) => string;

export const PUBLISH_STRINGS: Record<"en-US" | "ko-KR", PublishStringTable> = {
  "en-US": {
    loadTitle: "Couldn't open this project",
    retry: "Try again",
    loadingProject: "Opening the project…",
    uploadLabel: "Upload a project file",
    dropInstructions: "Drop a catalog JSON or ZIP file here, or choose a file",
    chooseFile: "Choose a file",
    noPages: "This project has no pages",
    bundleProjectMissing:
      "The site's files are incomplete: project/manifest.json is missing. Upload the whole delivered folder again.",
    bundleConfigMissing:
      "The site's settings file config.json could not be read. Put it beside index.html and check that the web server serves it.",
    bundleConfigFormat:
      'config.json is not a valid settings file. It is JSON with "formatVersion": 1 and "apiServers".',
    bundleConfigServer:
      "config.json has an API server whose address or cookie setting is not valid. An address starts with http://, https:// or /, without a user name, ? or #; credentials is same-origin or include.",
    bundleConfigAbsent:
      "config.json does not have an API server this site needs. Add its baseUrl under apiServers.",
  },
  "ko-KR": {
    loadTitle: "프로젝트를 불러올 수 없습니다",
    retry: "다시 시도",
    loadingProject: "프로젝트를 불러오는 중...",
    uploadLabel: "프로젝트 파일 업로드",
    dropInstructions:
      "catalog JSON 또는 ZIP 파일을 드래그하거나 파일을 선택하세요",
    chooseFile: "파일 선택",
    noPages: "페이지가 없습니다",
    bundleProjectMissing:
      "사이트의 파일이 모두 있지 않습니다. project/manifest.json 을 찾을 수 없습니다. 납품받은 폴더 전체를 다시 올려 주세요.",
    bundleConfigMissing:
      "사이트의 설정 파일 config.json 을 읽을 수 없습니다. index.html 옆에 두고 웹서버가 이 파일을 내주는지 확인해 주세요.",
    bundleConfigFormat:
      'config.json 의 형식이 올바르지 않습니다. "formatVersion": 1 과 "apiServers" 가 있는 JSON 이어야 합니다.',
    bundleConfigServer:
      "config.json 에 주소나 쿠키 설정이 올바르지 않은 API 서버가 있습니다. 주소는 http:// · https:// · / 로 시작하고 사용자 이름 · ? · # 를 쓸 수 없으며, credentials 는 same-origin 또는 include 입니다.",
    bundleConfigAbsent:
      "이 사이트가 쓰는 API 서버가 config.json 에 없습니다. apiServers 아래에 baseUrl 을 적어 주세요.",
  },
};

/** 방문자 locale 로 셸 문구를 푸는 해소기 */
export function usePublishStrings(): PublishTranslate {
  const formatter = useLocalizedStringFormatter(
    PUBLISH_STRINGS,
    "@composition/publish",
  );
  return useMemo(() => (key) => formatter.format(key), [formatter]);
}
