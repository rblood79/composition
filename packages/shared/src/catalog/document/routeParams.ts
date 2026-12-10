/** The `:name` segments of a route, in order — a leaf module (the Pages rows read it too). */
export function catalogRouteParams(route: string): string[] {
  return route
    .split("/")
    .filter((part) => part.length > 1 && part.startsWith(":"))
    .map((part) => part.slice(1));
}
