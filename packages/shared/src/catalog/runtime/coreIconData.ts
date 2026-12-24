/**
 * 아이콘 전체를 싣지 않는 실행 문맥 (Publish) 의 아이콘 설치.
 *
 * 처음부터: 기본 묶음 (원본 template · rule · runtime 코드가 고정으로 그리는 아이콘 — 소스의 literal 에서
 * 자동 생성, `lucideCoreIconData.generated.ts`). 프로젝트 파일이 싣고 온 것은 여는 쪽이 더한다
 * (`projectIcons.ts`). 그 밖의 이름을 처음 그릴 때 전체 (gzip 98 kB) 를 불러온다 — 자리는 그대로 두고
 * (`iconDataPending`) 도착하면 `Icon` 이 글리프만 채운다. 끝내 없는 이름이었을 때만 세션이 표시
 * 여부를 다시 읽는다 (`onIconDataRefuted` → `catalogPreviewSession.ts`).
 *
 * Builder · Preview 는 부르지 않는다 — 시작 때 전체를 설치한다 (`@composition/rendering/icons/lucideIcons`).
 */
import { installIconData, setIconDataLoader } from "@composition/rendering";
import { LUCIDE_CORE_ICON_DATA } from "@composition/rendering/icons/lucideCoreIconData.generated";

/** 프로젝트 파일이 싣고 온 아이콘 (`readCatalogProjectIcons` 의 표) 을 더한다 — 세션을 만들기 전에. */
export { installIconData as installProjectIconData };

export function installCoreIconData(): void {
  installIconData(LUCIDE_CORE_ICON_DATA);
  setIconDataLoader(() =>
    import("@composition/rendering/icons/lucideIconData.generated").then(
      (full) => ({ data: full.LUCIDE_ICON_DATA, aliases: full.LUCIDE_ALIASES }),
    ),
  );
}
