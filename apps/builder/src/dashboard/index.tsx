import { APP_ICON_URL } from "../utils/ui/uiConstants";
import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { getDB } from "../lib/db";
import { readPendingProjectDeleteId } from "./pendingProjectDelete";
import { clearAuth, isDemoBuild } from "../auth/license/localAuth";
import { CatalogStorage } from "../builder/catalogRuntime/storage";
import { loadCatalogProductLibrary } from "../builder/catalogRuntime/library";
import {
  catalogProjectIdOf,
  catalogRouteIdOf,
  createCatalogProject,
  newCatalogProjectId,
} from "../builder/catalogRuntime/project";
import { useBuilderChromeTheme } from "../builder/hooks/useBuilderChromeTheme";
import { ActionIconButton } from "../builder/components/ui/ActionIconButton";
import {
  Button,
  Badge,
  ToggleButtonGroup,
  ToggleButton,
} from "@composition/shared/components";
import { Button as AriaButton } from "react-aria-components/Button";
import { Menu, MenuItem, MenuTrigger } from "react-aria-components/Menu";
import { Popover } from "react-aria-components/Popover";
import { Form } from "react-aria-components/Form";
import { Input } from "react-aria-components/Input";
import { Label } from "react-aria-components/Label";
import { SearchField } from "react-aria-components/SearchField";
import { TextField } from "react-aria-components/TextField";
import type { Key } from "react-aria-components/Collection";
import { useAsyncMutation } from "../builder/hooks/useAsyncMutation";
import {
  formatShortcut,
  useKeyboardShortcutsRegistry,
} from "../builder/hooks/useKeyboardShortcutsRegistry";
import {
  ChevronDown,
  Clock,
  ExternalLink,
  FolderOpen,
  LayoutGrid,
  LayoutTemplate,
  List as ListIcon,
  LogOut,
  Moon,
  MoreHorizontal,
  Monitor,
  Search,
  Sun,
} from "lucide-react";
import { useUiStore, type ThemeMode } from "../stores/uiStore";
import { useI18n, type I18nContextValue } from "../i18n";
import type { ProjectListItem } from "../types/dashboard.types";
import { InteractiveGrid } from "../dotGrid/InteractiveGrid";
import "./index.css";
import { ACTION_ICONS } from "../builder/config/actionIcons";
import { navigateWithTransition } from "../utils/ui/viewTransition";
import {
  requestCanvasWarmup,
  scheduleIdleCanvasWarmup,
} from "./canvasWarmupTrigger";
/** 여러 화면에 공통으로 나오는 액션의 아이콘 정본 (`config/actionIcons.ts`). */
const AddIcon = ACTION_ICONS.add;

/** 여러 화면에 공통으로 나오는 액션의 아이콘 정본 (`config/actionIcons.ts`). */
const DeleteIcon = ACTION_ICONS.delete;

interface CreateProjectRequest {
  name: string;
}

type ScopeKey = "recents" | "all";
type ViewKey = "grid" | "list";
type SortKey = "edited" | "created" | "name";

/** Recents 창 — 이 기간 안에 편집된 프로젝트만 Recents 스코프에 남는다. */
const RECENTS_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

function formatProjectDate(
  date: Date,
  { t, formatDate }: I18nContextValue,
  relative = false,
): string {
  if (Number.isNaN(date.getTime())) return "";
  if (!relative) return formatDate(date);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return t("dashboard.justNow");
  if (minutes < 60) return t("dashboard.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("dashboard.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  return days < 30 ? t("dashboard.daysAgo", { count: days }) : formatDate(date);
}

/**
 * 프로젝트 썸네일 자리.
 *
 * 실제 캔버스 렌더 썸네일은 Skia 오프스크린 캡처 경로가 있어야 만들 수 있다.
 * 그전까지는 **중립 플레이스홀더**를 그린다 — 그럴듯한 가짜 미리보기를 그리면
 * 프로젝트마다 다른 내용이 있는 것처럼 읽혀서 목록을 잘못 훑게 된다.
 */
function ProjectThumbPlaceholder({ size = 32 }: { size?: number }) {
  return <LayoutTemplate size={size} strokeWidth={1} aria-hidden />;
}

/** 카드/행 공통 오버플로 메뉴 — 상시 노출되던 파괴적 버튼을 여기로 모았다. */
function ProjectOverflowMenu({
  projectName,
  isDisabled,
  onOpen,
  onDelete,
}: {
  projectName: string;
  isDisabled: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  return (
    <MenuTrigger>
      <AriaButton
        className="react-aria-Button project-card-menu"
        aria-label={t("dashboard.actions", { name: projectName })}
        isDisabled={isDisabled}
      >
        <MoreHorizontal size={14} aria-hidden />
      </AriaButton>
      <Popover
        className="header-menu-popover"
        placement="bottom end"
        offset={4}
        containerPadding={0}
      >
        <Menu
          className="header-menu"
          onAction={(key: Key) => {
            if (key === "open") onOpen();
            if (key === "delete") onDelete();
          }}
        >
          <MenuItem id="open" className="header-menu-item">
            <ExternalLink size={14} />
            <span>{t("common.open")}</span>
          </MenuItem>
          <MenuItem
            id="delete"
            className="header-menu-item project-menu-item-delete"
          >
            <DeleteIcon size={14} />
            <span>{t("common.delete")}</span>
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/** 프로젝트 카드 — 카드 전체가 열기 액션, 오버플로 메뉴는 버튼 밖 형제. */
function ProjectCard({
  project,
  loading,
  onOpen,
  onDelete,
}: {
  project: ProjectListItem;
  loading: boolean;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const i18n = useI18n();
  return (
    <div className="project-card">
      <AriaButton
        className="react-aria-Button project-card-open"
        isDisabled={loading}
        onPress={() => onOpen(project.id)}
        onHoverStart={requestCanvasWarmup}
        onFocus={requestCanvasWarmup}
        onPressStart={requestCanvasWarmup}
      >
        <span className="project-card-thumb">
          <ProjectThumbPlaceholder />
        </span>
        <span className="project-card-body">
          <span className="project-card-title">{project.name}</span>
          <span className="project-card-meta">
            {formatProjectDate(project.lastModified, i18n, true)}
          </span>
        </span>
      </AriaButton>

      <ProjectOverflowMenu
        projectName={project.name}
        isDisabled={loading}
        onOpen={() => onOpen(project.id)}
        onDelete={() => onDelete(project.id)}
      />
    </div>
  );
}

/** 리스트 뷰 행 — 그리드와 같은 데이터의 두 번째 뷰. */
function ProjectRow({
  project,
  loading,
  onOpen,
  onDelete,
}: {
  project: ProjectListItem;
  loading: boolean;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const i18n = useI18n();
  return (
    <div className="projects-row">
      <AriaButton
        className="react-aria-Button projects-row-open"
        isDisabled={loading}
        onPress={() => onOpen(project.id)}
        onHoverStart={requestCanvasWarmup}
        onFocus={requestCanvasWarmup}
        onPressStart={requestCanvasWarmup}
      >
        <span className="projects-row-name">
          <span className="projects-row-glyph">
            <ProjectThumbPlaceholder size={14} />
          </span>
          <span>{project.name}</span>
        </span>
        <span className="projects-row-cell">
          {formatProjectDate(project.createdAt, i18n)}
        </span>
        <span className="projects-row-cell">
          {formatProjectDate(project.lastModified, i18n, true)}
        </span>
      </AriaButton>

      <ProjectOverflowMenu
        projectName={project.name}
        isDisabled={loading}
        onOpen={() => onOpen(project.id)}
        onDelete={() => onDelete(project.id)}
      />
    </div>
  );
}

/** 로딩 스켈레톤 — 카드 그리드와 같은 형상. */
function ProjectCardSkeleton() {
  return (
    <div className="project-card-skeleton" aria-hidden>
      <div className="project-card-skeleton-thumb" />
      <div className="project-card-skeleton-body">
        <div className="project-card-skeleton-line" />
        <div className="project-card-skeleton-line is-short" />
      </div>
    </div>
  );
}

/**
 * 생성 진입점 — 그리드 첫 칸.
 *
 * 시안에는 이름 입력이 없지만 이름 없이 만들면 되돌릴 방법이 없다 (rename 기능 없음).
 * 그래서 타일을 누르면 그 자리에서 입력으로 바뀌는 형태로 둔다 — 별도 다이얼로그 없이
 * 기존 생성 흐름을 그대로 유지한다.
 */
function CreateProjectTile({
  isEditing,
  value,
  isBusy,
  inputRef,
  onStart,
  onChange,
  onSubmit,
  onCancel,
}: {
  isEditing: boolean;
  value: string;
  isBusy: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onStart: () => void;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  if (!isEditing) {
    return (
      <AriaButton
        className="react-aria-Button project-create-tile"
        onPress={onStart}
        isDisabled={isBusy}
      >
        <span className="project-create-tile-icon">
          <AddIcon size={18} aria-hidden />
        </span>
        <span className="project-create-tile-label">
          {t("builder.newProject")}
        </span>
        <span className="project-create-tile-hint">
          {t("dashboard.newHint")}
        </span>
      </AriaButton>
    );
  }

  return (
    <Form
      className="project-create-tile is-editing"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <TextField
        className="react-aria-TextField project-create-field"
        value={value}
        onChange={onChange}
        isDisabled={isBusy}
        autoComplete="off"
      >
        <Label className="project-create-tile-label">
          {t("dashboard.projectName")}
        </Label>
        <Input
          ref={inputRef}
          className="react-aria-Input project-create-input"
          placeholder={t("dashboard.untitled")}
          onKeyDown={(e) => {
            if (e.key === "Escape") onCancel();
          }}
        />
      </TextField>
      <div className="project-create-actions">
        <Button
          type="button"
          variant="secondary"
          fillStyle="outline"
          size="S"
          onPress={onCancel}
          isDisabled={isBusy}
        >
          {t("common.cancel")}
        </Button>
        <Button
          type="submit"
          variant="accent"
          size="S"
          isDisabled={isBusy || !value.trim()}
          isPending={isBusy}
        >
          {t("dashboard.create")}
        </Button>
      </div>
    </Form>
  );
}

function Dashboard() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const createInputRef = useRef<HTMLInputElement | null>(null);

  const [projects, setProjects] = useState<ProjectListItem[]>([]);
  // 목록을 읽은 시각. Recents 창을 렌더 중 `Date.now()` 로 계산하면 리렌더마다
  // 경계가 흔들려 순수성 규칙을 깬다 — 로드 시점에 한 번 고정한다.
  const [listedAt, setListedAt] = useState(0);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<ScopeKey>("recents");
  const [view, setView] = useState<ViewKey>("grid");
  const [sort, setSort] = useState<SortKey>("edited");

  const [isCreating, setIsCreating] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");

  // 빌더와 같은 테마 설정을 쓴다 (`stores/uiStore` — localStorage 영속).
  const themeMode = useUiStore((state) => state.themeMode);
  const setThemeMode = useUiStore((state) => state.setThemeMode);

  useBuilderChromeTheme();

  // ⌘K / Ctrl+K — 검색으로 이동. (전체 커맨드 팔레트는 별도 작업)
  //
  // 대시보드는 빌더와 다른 화면이라 `SHORTCUT_DEFINITIONS` 에 넣지 않는다 —
  // 그 표는 빌더 커맨드 팔레트가 통째로 나열하므로, 여기 항목을 더하면 빌더에
  // 실행할 수 없는 명령이 뜬다. 표기만 `formatShortcut` 으로 파생해 비-Mac 에서
  // "Ctrl+K" 가 나오게 한다 (종전 `⌘K` 리터럴은 플랫폼 무관하게 고정이었다).
  useKeyboardShortcutsRegistry([
    {
      key: "k",
      modifier: "cmd",
      allowInInput: true,
      handler: () => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      },
    },
  ]);

  // ADR-248 — 프로젝트 목록은 새 저장소 (`CatalogStorage`) 만 읽는다. 구 저장소의
  // 프로젝트는 나오지 않는다 (구 문서 변환 없음). 목록의 id 는 Builder route 조각이다.
  const fetchProjects = useCallback(async (): Promise<ProjectListItem[]> => {
    const stored = await new CatalogStorage().list();
    return stored.map((p) => ({
      id: catalogRouteIdOf(p.projectId),
      name: p.name ?? catalogRouteIdOf(p.projectId),
      storage: { local: true, cloud: false },
      sync: { status: "local-only" },
      createdAt: new Date(p.createdAt ?? 0),
      lastModified: new Date(p.updatedAt ?? p.createdAt ?? 0),
    }));
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      setProjects(await fetchProjects());
      setListedAt(Date.now());
    } catch (error) {
      console.error("[Dashboard] 프로젝트 로드 실패:", error);
    } finally {
      setIsLoadingProjects(false);
    }
  }, [fetchProjects]);

  useEffect(() => {
    let cancelled = false;
    void fetchProjects()
      .then((loadedProjects) => {
        if (cancelled) return;
        setProjects(loadedProjects);
        setListedAt(Date.now());
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          console.error("[Dashboard] 프로젝트 로드 실패:", error);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchProjects]);

  // ADR-244 A — builder 부팅 자산 (wasm · 폰트) 을 dashboard idle 에 미리 받는다. 카드 의도는 위 카드가.
  useEffect(() => scheduleIdleCanvasWarmup(), []);

  const createProjectMutation = useAsyncMutation<string, CreateProjectRequest>(
    async ({ name }) => {
      const projectId = newCatalogProjectId();
      await createCatalogProject(
        new CatalogStorage(),
        await loadCatalogProductLibrary(),
        { projectId, name: name.trim() },
      );
      return catalogRouteIdOf(projectId);
    },
    {
      onSuccess: (routeId) => {
        setNewProjectName("");
        setIsCreating(false);
        setIsLoadingProjects(true);
        void loadProjects();
        navigateWithTransition(() => navigate(`/builder/${routeId}`));
      },
    },
  );

  // 프로젝트 문서 (데이터 정의 포함 — ADR-286) 는 새 저장소에서 지운다. API 응답 캐시는
  // route id 를 project id 로 쓰므로 같은 id 로 정리한다.
  const deleteProjectMutation = useAsyncMutation<void, string>(
    async (routeId) => {
      const projectId = catalogProjectIdOf(routeId);
      if (!projectId) throw new Error(`INVALID_PROJECT_ROUTE:${routeId}`);
      const db = await getDB();
      // The API response cache and the folder link record key by the route id too — left behind
      // they stayed as orphans (2026-10-05 audit L6).
      const runtime = (
        db as unknown as {
          collection_runtime?: {
            getByProject(id: string): Promise<{ collectionId: string }[]>;
            delete(collectionId: string): Promise<void>;
          };
        }
      ).collection_runtime;
      for (const row of (await runtime?.getByProject(routeId)) ?? [])
        await runtime!.delete(row.collectionId);
      const { disconnectProjectDirectory } =
        await import("../lib/assets/projectDirectoryLink");
      await disconnectProjectDirectory(routeId);
      await new CatalogStorage().remove(projectId);
      const { removeCatalogProjectSnapshots } =
        await import("../builder/catalogRuntime/snapshots");
      await removeCatalogProjectSnapshots(projectId);
    },
    {
      onSuccess: () => {
        setIsLoadingProjects(true);
        void loadProjects();
      },
    },
  );

  const handleCreateProject = () => {
    if (!newProjectName.trim()) return;
    void createProjectMutation
      .execute({ name: newProjectName })
      .catch((err) => {
        console.error("프로젝트 생성 에러:", err);
      });
  };

  const startCreating = () => {
    setIsCreating(true);
    window.requestAnimationFrame(() => createInputRef.current?.focus());
  };

  // 빌더 헤더의 "프로젝트 삭제" — 확인은 빌더가 받았고, 빌더가 언마운트된 여기서
  // 지운다 (`pendingProjectDelete.ts`). state 는 한 번 읽고 비워 새로고침·뒤로가기가
  // 다시 지우지 않게 한다. ref 는 StrictMode 이중 effect 가드.
  const location = useLocation();
  const consumedDeleteStateRef = useRef<unknown>(null);
  const pendingDeleteId = readPendingProjectDeleteId(location.state);
  useEffect(() => {
    if (!pendingDeleteId) return;
    if (consumedDeleteStateRef.current === location.state) return;
    consumedDeleteStateRef.current = location.state;
    navigate(location.pathname, { replace: true, state: null });
    void deleteProjectMutation.execute(pendingDeleteId).catch((err) => {
      console.error("프로젝트 삭제 에러:", err);
    });
  }, [
    pendingDeleteId,
    location.state,
    location.pathname,
    navigate,
    deleteProjectMutation,
  ]);

  const handleDeleteProject = (id: string) => {
    if (!confirm(t("dashboard.confirmDeleteProject"))) return;
    void deleteProjectMutation.execute(id).catch((err) => {
      console.error("프로젝트 삭제 에러:", err);
    });
  };

  const visibleProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cutoff = listedAt - RECENTS_WINDOW_MS;
    return projects
      .filter((p) => {
        if (q && !p.name.toLowerCase().includes(q)) return false;
        if (scope === "recents" && p.lastModified.getTime() < cutoff)
          return false;
        return true;
      })
      .sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name, locale);
        if (sort === "created")
          return b.createdAt.getTime() - a.createdAt.getTime();
        return b.lastModified.getTime() - a.lastModified.getTime();
      });
  }, [projects, query, scope, sort, listedAt, locale]);

  const loading =
    isLoadingProjects ||
    createProjectMutation.isLoading ||
    deleteProjectMutation.isLoading;

  const error = createProjectMutation.error || deleteProjectMutation.error;
  const isBusy = createProjectMutation.isLoading;
  const hasNoProjectsAtAll = !isLoadingProjects && projects.length === 0;
  const openProject = (id: string) =>
    navigateWithTransition(() => navigate(`/builder/${id}`));

  const createTile = (
    <CreateProjectTile
      isEditing={isCreating}
      value={newProjectName}
      isBusy={isBusy}
      inputRef={createInputRef}
      onStart={startCreating}
      onChange={setNewProjectName}
      onSubmit={handleCreateProject}
      onCancel={() => {
        setIsCreating(false);
        setNewProjectName("");
      }}
    />
  );
  const createStrip = <div className="projects-create-strip">{createTile}</div>;
  const createEditorSurface =
    view === "grid" ? (
      <div className="projects-grid">{createTile}</div>
    ) : (
      createStrip
    );

  return (
    // `data-context="builder"` — 대시보드는 빌더 chrome 이다. 이 속성이 없으면
    // builder-system 토큰이 안 걸리고 preview-system 의 tint 팔레트로 렌더된다.
    <div className="dashboard" data-context="builder">
      <InteractiveGrid variant="dashboard" />
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <span className="dashboard-logo">
            <img src={APP_ICON_URL} alt="" aria-hidden />
          </span>
          <h1 className="dashboard-title">composition</h1>
        </div>

        <div className="builder-viewport-controls">
          <SearchField
            className="react-aria-SearchField dashboard-search"
            aria-label={t("dashboard.search")}
            value={query}
            onChange={setQuery}
            autoComplete="off"
          >
            <Search size={14} aria-hidden />
            <Input
              ref={searchInputRef}
              className="react-aria-Input"
              placeholder={t("dashboard.search")}
            />
            <kbd className="dashboard-kbd">
              {formatShortcut({ key: "k", modifier: "cmd" })}
            </kbd>
          </SearchField>
        </div>

        <div className="dashboard-actions">
          <div className="builder-action-group">
            <ToggleButtonGroup
              className="builder-control-group"
              aria-label={t("dashboard.theme")}
              selectionMode="single"
              disallowEmptySelection
              indicator
              selectedKeys={new Set([themeMode])}
              onSelectionChange={(keys: Set<Key>) => {
                const next = Array.from(keys)[0];
                if (next) setThemeMode(next as ThemeMode);
              }}
            >
              <ToggleButton id="light" aria-label={t("dashboard.light")}>
                <Sun size={16} aria-hidden />
              </ToggleButton>
              <ToggleButton id="dark" aria-label={t("dashboard.dark")}>
                <Moon size={16} aria-hidden />
              </ToggleButton>
              <ToggleButton id="auto" aria-label={t("dashboard.auto")}>
                <Monitor size={16} aria-hidden />
              </ToggleButton>
            </ToggleButtonGroup>
            {!isDemoBuild() && (
              <ActionIconButton
                className="dashboard-sign-out"
                aria-label={t("dashboard.signOut")}
                tooltip={t("dashboard.signOut")}
                onPress={() => {
                  clearAuth();
                  navigate("/signin", { replace: true });
                }}
              >
                <LogOut size={16} aria-hidden />
              </ActionIconButton>
            )}
          </div>
        </div>
      </header>

      <div className="dashboard-body">
        <nav className="dashboard-rail">
          <ToggleButtonGroup
            className="builder-control-group"
            aria-label={t("dashboard.scope")}
            orientation="vertical"
            selectionMode="single"
            disallowEmptySelection
            indicator
            selectedKeys={new Set([scope])}
            onSelectionChange={(keys: Set<Key>) => {
              const next = Array.from(keys)[0];
              if (next) setScope(next as ScopeKey);
            }}
          >
            <ToggleButton id="recents" aria-label={t("dashboard.recents")}>
              <Clock size={16} aria-hidden />
            </ToggleButton>
            <ToggleButton id="all" aria-label={t("dashboard.all")}>
              <FolderOpen size={16} aria-hidden />
            </ToggleButton>
          </ToggleButtonGroup>
        </nav>

        <main className="dashboard-main">
          <div className="dashboard-toolbar">
            <div className="dashboard-scope">
              <h2 className="dashboard-scope-title">
                {scope === "recents"
                  ? t("dashboard.recents")
                  : t("dashboard.all")}
              </h2>
              <span className="dashboard-scope-meta">
                {t(
                  scope === "recents"
                    ? "dashboard.recentCount"
                    : "dashboard.count",
                  { count: visibleProjects.length },
                )}
              </span>
            </div>

            <div className="dashboard-toolbar-controls">
              <div className="builder-viewport-controls">
                <MenuTrigger>
                  <AriaButton
                    className="react-aria-Button dashboard-sort-trigger"
                    aria-label={t("dashboard.sortProjects")}
                  >
                    <span className="dashboard-sort-label">
                      {t("dashboard.sort")}
                    </span>
                    <span className="dashboard-sort-value">
                      {t(`dashboard.${sort}`)}
                    </span>
                    <ChevronDown size={12} aria-hidden />
                  </AriaButton>
                  <Popover
                    className="header-menu-popover"
                    placement="bottom end"
                    offset={4}
                    containerPadding={0}
                  >
                    <Menu
                      className="header-menu"
                      onAction={(key: Key) => setSort(key as SortKey)}
                    >
                      <MenuItem id="edited" className="header-menu-item">
                        <span>{t("dashboard.edited")}</span>
                      </MenuItem>
                      <MenuItem id="created" className="header-menu-item">
                        <span>{t("dashboard.created")}</span>
                      </MenuItem>
                      <MenuItem id="name" className="header-menu-item">
                        <span>{t("dashboard.name")}</span>
                      </MenuItem>
                    </Menu>
                  </Popover>
                </MenuTrigger>
              </div>

              <div className="builder-viewport-controls">
                <ToggleButtonGroup
                  className="builder-control-group"
                  aria-label={t("dashboard.view")}
                  selectionMode="single"
                  disallowEmptySelection
                  indicator
                  selectedKeys={new Set([view])}
                  onSelectionChange={(keys: Set<Key>) => {
                    const next = Array.from(keys)[0];
                    if (next) setView(next as ViewKey);
                  }}
                >
                  <ToggleButton id="grid" aria-label={t("dashboard.grid")}>
                    <LayoutGrid size={16} aria-hidden />
                  </ToggleButton>
                  <ToggleButton id="list" aria-label={t("dashboard.list")}>
                    <ListIcon size={16} aria-hidden />
                  </ToggleButton>
                </ToggleButtonGroup>
              </div>

              <Button
                className="dashboard-create-button"
                variant="accent"
                size="M"
                isDisabled={loading}
                onPress={startCreating}
              >
                <AddIcon size={16} aria-hidden />
                {t("builder.newProject")}
              </Button>
            </div>
          </div>

          {error && (
            <div className="dashboard-error">
              <Badge variant="negative" size="M" fillStyle="subtle">
                {error.message}
              </Badge>
            </div>
          )}

          {isLoadingProjects && projects.length === 0 ? (
            <div className="projects-grid">
              {Array.from({ length: 8 }, (_, i) => (
                <ProjectCardSkeleton key={i} />
              ))}
            </div>
          ) : isCreating && visibleProjects.length === 0 ? (
            createEditorSurface
          ) : hasNoProjectsAtAll ? (
            <div className="dashboard-empty">
              <FolderOpen size={48} strokeWidth={1} aria-hidden />
              <p className="dashboard-empty-title">{t("dashboard.empty")}</p>
              <p className="dashboard-empty-description">
                {t("dashboard.emptyHint")}
              </p>
              <Button
                className="dashboard-create-button"
                variant="accent"
                size="M"
                onPress={startCreating}
              >
                <AddIcon size={16} aria-hidden />
                {t("builder.newProject")}
              </Button>
            </div>
          ) : visibleProjects.length === 0 ? (
            <div className="dashboard-empty">
              <Search size={48} strokeWidth={1} aria-hidden />
              <p className="dashboard-empty-title">
                {t("dashboard.noResults")}
              </p>
              <p className="dashboard-empty-description">
                {query
                  ? t("dashboard.noMatch", { query })
                  : t("dashboard.noRecent")}
              </p>
            </div>
          ) : view === "grid" ? (
            <div className="projects-grid">
              {createTile}
              {visibleProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  loading={loading}
                  onOpen={openProject}
                  onDelete={handleDeleteProject}
                />
              ))}
            </div>
          ) : (
            <>
              {isCreating && createStrip}
              <div className="projects-table">
                <div className="projects-table-head">
                  <span>{t("dashboard.name")}</span>
                  <span>{t("dashboard.created")}</span>
                  <span>{t("dashboard.edited")}</span>
                  <span />
                </div>
                {visibleProjects.map((project) => (
                  <ProjectRow
                    key={project.id}
                    project={project}
                    loading={loading}
                    onOpen={openProject}
                    onDelete={handleDeleteProject}
                  />
                ))}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default Dashboard;
