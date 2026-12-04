type FilterModule = typeof import("./columnFilterOrigin.components");
let ready: FilterModule | undefined;
let loading: Promise<FilterModule> | undefined;

/** 열 메뉴에서 필터를 선택할 때 이미 받은 편집기는 같은 React commit에서 열린다. */
export function loadColumnFilter() {
  return (loading ??= import("./columnFilterOrigin.components").then(
    (module) => {
      ready = module;
      return module;
    },
    (error) => {
      loading = undefined;
      throw error;
    },
  ));
}
export function loadedColumnFilter() {
  return ready?.default;
}
