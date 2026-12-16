import { useCallback } from "react";
import { translateKey, useOptionalI18n } from "../../../i18n";

/** 격리 렌더에서는 대체 문구를, 보간용 t는 키를 그대로 돌려준다. */
export function useDataTableI18n() {
  const i18n = useOptionalI18n();
  const translate = i18n?.t;
  const localize = useCallback(
    (key: string, fallback: string) =>
      translate
        ? translateKey(translate, `datatable.${key}`, fallback)
        : fallback,
    [translate],
  );
  const t = useCallback(
    (key: string, params?: Record<string, string | number | boolean>) =>
      translate ? translate(`datatable.${key}`, params) : key,
    [translate],
  );
  return { i18n, localize, t };
}
