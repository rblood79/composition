/** No language's messages could be loaded, so there is no catalog to read from: both languages, by hand. */
export function showBootFailure(root: HTMLElement): void {
  const notice = document.createElement("p");
  notice.setAttribute("role", "alert");
  notice.textContent = "Couldn't load the app. · 앱을 불러오지 못했습니다.";
  const reload = document.createElement("button");
  reload.type = "button";
  reload.textContent = "Reload · 새로고침";
  reload.addEventListener("click", () => window.location.reload());
  root.replaceChildren(notice, reload);
}
