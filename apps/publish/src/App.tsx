import {
  BundleConfigError,
  checkBundleConfig,
  readBundleConfig,
} from "./bundleConfig";
import type { AssetRef, FontRegistryV2 } from "@composition/shared";
import { catalogFontCss } from "../../../packages/shared/src/catalog/runtime/fontDefaults";
// (값은 모듈 경로로 import 한다 — `@composition/shared` barrel 은 재수출하는 모든 모듈을 실행 대상으로 만들어,
//   모듈 로드 때 실행되는 코드가 있는 것 (데이터 편집 schema 와 zod …) 을 방문자 첫 로드에 붙든다.)
import { setAssetUrlResolver } from "../../../packages/shared/src/utils/assetRef";
import {
  buildRegistryFontFaceCss,
  sortFontFacesForBundle,
} from "../../../packages/shared/src/utils/fontRegistry";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  CATALOG_PREVIEW_PAYLOAD_VERSION,
  parseCatalogPreviewDesignSystem,
} from "../../../packages/shared/src/catalog/preview/protocol";
import { catalogDocumentDesignSystemId } from "../../../packages/shared/src/catalog/runtime/theme";
import type { CatalogPreviewSession } from "../../../packages/shared/src/catalog/runtime/catalogPreviewSession";
import { useCatalogDocumentHead } from "../../../packages/shared/src/catalog/runtime/documentHead";
import {
  CatalogPreviewDataProvider,
  catalogHashHref,
  catalogPreviewLinkClick,
  catalogPreviewRuntime,
  CatalogPreviewToasts,
  CatalogPreviewView,
  CatalogToastProvider,
} from "../../../packages/shared/src/catalog/runtime/domView";
import { CatalogPreviewToastBridge } from "../../../packages/shared/src/catalog/runtime/toastBridge";
import {
  isDeliveredBundle,
  publishedProjectSource,
  readCatalogProjectFile,
  readCatalogProjectUrl,
  type LoadedCatalogProject,
} from "./catalogProject";
import { createPublishedSession } from "./catalogSession";
import { CatalogDomFamilyBoundary } from "../../../packages/shared/src/catalog/runtime/domFamilyBoundary";
import {
  CatalogBindingNotInstalledError,
  setBindingMissHandler,
} from "../../../packages/shared/src/catalog/scope/scopedBindingSource";
import {
  CatalogRuleNotInstalledError,
  setRuleRowMissHandler,
} from "../../../packages/shared/src/catalog/scope/scopedRuleTableSource";
import {
  CatalogFeatureNotInstalledError,
  setFeatureMissHandler,
} from "../../../packages/shared/src/catalog/scope/featureSlots";
import {
  installWholeDefinitionData,
  markWholeNextLoad,
} from "./definitionData";
import { installEveryFeatureUnit } from "./featureInstall";
import { catalogScopeRecovery, openCatalogProject } from "./openProject";
import { usePublishStrings } from "./i18n";
import { PublishErrorBoundary } from "./PublishErrorBoundary";
import "./styles/index.css";
import { injectPublishBaseStyles } from "./publishBaseStyles";
import { publishFontUrl } from "./fontFiles";

// (Before anything renders: after the components bundle sheet, before the theme variables and fonts the
//  app adds — the order the reset had inside one sheet.)
injectPublishBaseStyles();

const FONT_CSS_ID = "composition-publish-fonts";

function injectFontCss() {
  if (document.getElementById(FONT_CSS_ID)) return;
  const style = document.createElement("style");
  style.id = FONT_CSS_ID;
  style.textContent = catalogFontCss(publishFontUrl);
  document.head.appendChild(style);
}

/** The load's errors that say there is no project at the address (`readCatalogProjectUrl`). */
const CONFIG_TEXT = {
  missing: "bundleConfigMissing",
  format: "bundleConfigFormat",
  server: "bundleConfigServer",
  absent: "bundleConfigAbsent",
} as const;
const PROJECT_ABSENT = ["PROJECT_HTTP_404", "PROJECT_NOT_FOUND"];

interface PublishedProject {
  session: CatalogPreviewSession;
  runtime: ReturnType<typeof catalogPreviewRuntime>;
  toast: CatalogPreviewToastBridge;
  key: number;
  /** Loaded from an address that outlives this tab (not a dropped file · the Builder's blob:). */
  installable: boolean;
  dispose: () => void;
}

function PublishedView({
  session,
  runtime,
  toast,
}: Pick<PublishedProject, "session" | "runtime" | "toast">) {
  const t = usePublishStrings();
  useSyncExternalStore(session.subscribe, session.getVersion);
  useEffect(() => {
    // (On the document, as the Builder's Preview: a Popover's · Dialog's links are outside the page.)
    const click = catalogPreviewLinkClick(session, { hashRoutes: true });
    document.addEventListener("click", click, true);
    const route = () => {
      if (location.hash.startsWith("#/"))
        session.navigateTo(location.hash.slice(1));
    };
    const resize = () => {
      if (session.pageId)
        session.receive({
          type: "CATALOG_VIEW",
          version: 1,
          pageId: session.pageId,
          breakpoint:
            innerWidth >= 1280
              ? "desktop"
              : innerWidth >= 768
                ? "tablet"
                : "mobile",
        });
    };
    route();
    resize();
    if (!location.hash && session.path)
      history.replaceState(null, "", `#${session.path}`);
    const unsubscribe = session.subscribe(() => {
      if (session.path) {
        const hash = `#${session.path}`;
        const next = new URL(hash, location.href).hash;
        if (location.hash === next) return;
        // (ADR-320 Phase 5 — a filter bar's tree changed the query of the same path: the address
        //  follows without a new history entry; another path is a step the back button returns.)
        const pathOf = (text: string) => text.split("?")[0];
        if (pathOf(location.hash) === pathOf(next))
          history.replaceState(null, "", hash);
        else history.pushState(null, "", hash);
      }
    });
    window.addEventListener("hashchange", route);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("click", click, true);
      window.removeEventListener("hashchange", route);
      window.removeEventListener("resize", resize);
      unsubscribe();
    };
  }, [session]);
  const project = session.graph?.getEntry(session.graph.projectId);
  const hasPages =
    project?.kind === "project" &&
    project.pageIds.some((id) => session.graph!.getEntry(id)?.kind === "page");
  // The page is the app root's own child, as in the Builder's Preview: no menu · layout boxes of ours
  // around it (사용자 결정 2026-12-11). Moving between pages is the document's links · menus.
  return (
    // ADR-353 결정 8 (나) — a drawing that asks for a DOM family the document's plan did not name
    //   waits here for it (`openProject.ts` turns the recovery on): what is drawn stays mounted, and
    //   the same records are drawn again. The toasts too — a project's Toast shape is drawn there.
    <CatalogDomFamilyBoundary>
      <CatalogToastProvider session={session} runtime={runtime}>
        <CatalogPreviewToasts toast={toast} />
        {hasPages ? (
          <CatalogPreviewDataProvider session={session}>
            <CatalogPreviewView
              session={session}
              runtime={runtime}
              hrefOf={catalogHashHref}
            />
          </CatalogPreviewDataProvider>
        ) : (
          <p>{t("noPages")}</p>
        )}
      </CatalogToastProvider>
    </CatalogDomFamilyBoundary>
  );
}

/** The project file button — drawn only where a file is asked for (no project · a failed load). */
function ProjectFileButton({
  label,
  onFile,
}: {
  label: string;
  onFile: (file: File) => void;
}) {
  const t = usePublishStrings();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button onClick={() => input.current?.click()}>{label}</button>
      <input
        ref={input}
        type="file"
        accept=".json,.zip"
        aria-label={t("uploadLabel")}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
    </>
  );
}

/** 독립 파일 runtime. Builder store나 부모 window의 편집 상태를 읽지 않는다. */
export function App() {
  const t = usePublishStrings();
  const [view, setView] = useState<PublishedProject>();
  const session = view?.session;
  // ADR-356 결정 17 — a delivered folder opens the project it holds: no `?project=`, no file to pick or drop.
  const [delivered] = useState(() => isDeliveredBundle());
  // ADR-286 — the site's title · description · favicon · language (else the visitor's locale) ·
  // app icon, and a manifest when this address can be installed.
  useCatalogDocumentHead(session, {
    manifestStartUrl: view?.installable
      ? location.href.split("#")[0]
      : undefined,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | BundleConfigError>();
  const lifecycle = useRef({
    generation: 0,
    accepted: undefined as PublishedProject | undefined,
    /** What the running · shown load opened (a load with the whole data opens it again). */
    source: undefined as string | File | undefined,
    /** The generation whose view is mounted (`setView`) — a miss before it is the load's own. */
    shown: undefined as number | undefined,
    /** The generation whose load is opened again with the whole data (a miss while it was made). */
    wholeRetry: undefined as number | undefined,
    /** The whole data is being installed after a miss (once per tab). */
    wholeRecovery: undefined as Promise<void> | undefined,
  });
  /** Raised after a miss in a mounted view: the same session is drawn again with the whole data. */
  const [redraw, setRedraw] = useState(0);
  const load = useCallback(
    async (source: string | File, optional = false) => {
      const own = ++lifecycle.current.generation;
      lifecycle.current.source = source;
      let project: LoadedCatalogProject | undefined;
      // (Before the first await — the file's read is the first step now, and opening another file
      //  shows as loading from its read on. The first load starts with these values: no change.)
      setLoading(true);
      setError(undefined);
      try {
        // ADR-353 결정 1 — file → library → validation → session → first screen. The first file's
        //   request left with the entry HTML, beside the JS (`readCatalogProjectUrl` takes it).
        // ADR-356 §6.2 — a delivered folder's environment file, asked for beside the project.
        const config = delivered ? readBundleConfig() : undefined;
        config?.catch(() => {}); // (told where it is awaited, after the project's own failure)
        const raw =
          typeof source === "string"
            ? await readCatalogProjectUrl(source)
            : await readCatalogProjectFile(source);
        if (own !== lifecycle.current.generation) return;
        // (the library is prepared after the file is read — what the document uses decides what
        //  is installed; a replaced load stops before it makes Blob URLs — `openProject.ts`)
        const opened = await openCatalogProject(
          raw,
          () => own !== lifecycle.current.generation,
        );
        project = opened.loaded;
        const library = opened.library;
        const environment = await config;
        if (own !== lifecycle.current.generation) {
          project.dispose();
          return;
        }
        if (environment) checkBundleConfig(environment, project.document);
        const next = createPublishedSession(project, library, environment);
        // ADR-345 Phase 4 — the set the site draws with ships with it (`designSystem`: the stored
        //   form + its generated CSS — this app has no generator). The session hydrates and
        //   prepares it, then draws the theme again with it. Without one a theme naming a set is
        //   drawn with the default set.
        const shipped = parseCatalogPreviewDesignSystem({
          type: "CATALOG_DESIGN_SYSTEM",
          version: CATALOG_PREVIEW_PAYLOAD_VERSION,
          ...(typeof project.extras.designSystem === "object" &&
          project.extras.designSystem
            ? project.extras.designSystem
            : {}),
        });
        if (shipped) await next.receiveDesignSystem(shipped);
        else {
          const namedSet = catalogDocumentDesignSystemId(project.document);
          if (namedSet)
            console.warn(
              `[publish] the theme names design system "${namedSet}" — drawn with the default set (no set shipped with the site)`,
            );
        }
        // (the set was prepared over an await: a file opened meanwhile is the one shown — this
        //  load's session is released, not laid over it)
        if (own !== lifecycle.current.generation) {
          next.dispose();
          project.dispose();
          return;
        }
        // (Only the fonts whose bytes the file carries: a face at another address is not declared, so a
        //  published page asks no other host for a font — ADR-356 결정 4.)
        const { resolver } = project;
        const assetUrl = (ref: string) => resolver.resolveSync(ref as AssetRef);
        const fontCss = project.extras.fontRegistry
          ? buildRegistryFontFaceCss(
              {
                version: 2,
                faces: sortFontFacesForBundle(
                  project.extras.fontRegistry as FontRegistryV2,
                  (ref) => assetUrl(ref) !== null,
                ).bundled,
              },
              (url) => (url.startsWith("asset:") ? assetUrl(url) : url),
            )
          : "";
        const previous = lifecycle.current.accepted;
        const toast = new CatalogPreviewToastBridge();
        const runtime = catalogPreviewRuntime(next, toast);
        const loaded = project;
        const publication: PublishedProject = {
          session: next,
          runtime,
          toast,
          key: own,
          installable:
            typeof source === "string" && !source.startsWith("blob:"),
          dispose: () => {
            runtime.dispose();
            // (Its `interval` collections' timers.)
            next.dispose();
            loaded.dispose();
          },
        };
        lifecycle.current.accepted = publication;
        setAssetUrlResolver(project.resolver);
        let style = document.getElementById("composition-publish-custom-fonts");
        if (!style) {
          style = document.createElement("style");
          style.id = "composition-publish-custom-fonts";
          document.head.appendChild(style);
        }
        style.textContent = fontCss;
        lifecycle.current.shown = own;
        setView(publication);
        previous?.dispose();
      } catch (cause) {
        project?.dispose();
        // (a row the scope did not install was read while this load made its session: the same file
        //  is opened again once the whole data is here — the handler below. This attempt's failure
        //  is not shown; a failure to get the whole data is.)
        if (lifecycle.current.wholeRetry === own) return;
        if (
          own === lifecycle.current.generation &&
          !(
            optional &&
            cause instanceof Error &&
            PROJECT_ABSENT.includes(cause.message)
          )
        )
          setError(
            cause instanceof BundleConfigError
              ? cause
              : cause instanceof Error
                ? cause.message
                : String(cause),
          );
      } finally {
        if (own === lifecycle.current.generation) setLoading(false);
      }
    },
    [lifecycle, delivered],
  );
  // ADR-353 Phase 3 — a rule row the document's scope did not install was read. The tab's next load
  //   installs every definition (결정 4), and this one gets the whole data now:
  //   - read while the load was making its session (nothing is mounted): the same file is opened
  //     again from the start (결정 8 (가));
  //   - read by a mounted view: the same session is drawn again — its path · values · submissions are
  //     the session's and stay; no rule runs twice.
  //   ADR-353 Phase 4 — the same for a function of a feature unit the document did not install: every
  //   unit is installed, and a page whose fill stopped at the miss is filled again.
  useEffect(() => {
    const warned = new Set<string>();
    const missed = (what: string) => {
      markWholeNextLoad();
      if (!warned.has(what)) {
        warned.add(what);
        console.warn(
          `[publish] ${what} was not installed for this document — the next load installs everything`,
        );
      }
      const state = lifecycle.current;
      if (!catalogScopeRecovery() || state.wholeRecovery) return;
      const started = state.generation;
      const mounted = state.shown === started;
      if (!mounted) state.wholeRetry = started;
      state.wholeRecovery = Promise.all([
        installWholeDefinitionData(),
        installEveryFeatureUnit(),
      ]).then(
        () => {
          // (another file was opened meanwhile: its load is the one that counts)
          if (state.generation !== started) return;
          if (mounted) {
            state.accepted?.session.retryFailedFills();
            setRedraw((count) => count + 1);
          } else if (state.source !== undefined) void load(state.source);
        },
        (cause: unknown) => {
          state.wholeRecovery = undefined;
          if (state.generation !== started) return;
          state.wholeRetry = undefined;
          setLoading(false);
          setError(cause instanceof Error ? cause.message : String(cause));
        },
      );
    };
    setRuleRowMissHandler((type) => missed(`the rule row of ${type}`));
    setBindingMissHandler((type) => missed(`the binding of ${type}`));
    setFeatureMissHandler((module) => missed(`feature module ${module}`));
    return () => {
      setRuleRowMissHandler(undefined);
      setBindingMissHandler(undefined);
      setFeatureMissHandler(undefined);
    };
  }, [load, lifecycle]);
  useEffect(() => {
    injectFontCss();
    const source = publishedProjectSource(location.search, delivered);
    // (Nothing beside the entry HTML and no `?project=`: the page asks for a file. A delivered folder
    //  without its project is broken, and says so.)
    const optional =
      !delivered && !new URLSearchParams(location.search).get("project");
    const resources = lifecycle.current;
    let active = true;
    // StrictMode cleanup으로 취소된 초기 로드는 시작하지 않는다.
    queueMicrotask(() => {
      if (active) void load(source, optional);
    });
    return () => {
      active = false;
      ++resources.generation;
      resources.accepted?.dispose();
      resources.accepted = undefined;
      setAssetUrlResolver(null);
    };
  }, [load, lifecycle, delivered]);
  const openFile = (file: File) => void load(file);
  const failure = (message: string | BundleConfigError) => (
    <div role="alert" className="publish-error">
      <h1>{t("loadTitle")}</h1>
      <p>
        {message instanceof BundleConfigError
          ? `${t(CONFIG_TEXT[message.problem])}${message.detail && ` (${message.detail})`}`
          : delivered && PROJECT_ABSENT.includes(message)
            ? t("bundleProjectMissing")
            : message}
      </p>
      {!delivered && <ProjectFileButton label={t("retry")} onFile={openFile} />}
    </div>
  );
  return (
    <>
      {error && failure(error)}
      {loading && <p role="status">{t("loadingProject")}</p>}
      {session ? (
        <PublishErrorBoundary
          key={`${view!.key}:${redraw}`}
          fallback={(cause) =>
            // (a missing rule row: the whole data is on its way, and this view is drawn again)
            (cause instanceof CatalogRuleNotInstalledError ||
              cause instanceof CatalogFeatureNotInstalledError ||
              cause instanceof CatalogBindingNotInstalledError) &&
            lifecycle.current.wholeRecovery ? (
              <p role="status">{t("loadingProject")}</p>
            ) : // (the load's own error is shown above — one error screen, not two)
            error ? null : (
              failure(cause.message)
            )
          }
        >
          <PublishedView
            session={session}
            runtime={view!.runtime}
            toast={view!.toast}
          />
        </PublishErrorBoundary>
      ) : (
        !loading &&
        !delivered && (
          <div
            className="publish-upload"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const file = event.dataTransfer.files[0];
              if (file) openFile(file);
            }}
          >
            <p>{t("dropInstructions")}</p>
            <ProjectFileButton label={t("chooseFile")} onFile={openFile} />
          </div>
        )
      )}
    </>
  );
}

export default App;
