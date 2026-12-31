export type Page = "landing" | "dashboard" | "modules" | "saved" | "progress" | "about" | "guide" | "hologram-setup" | "status" | "module";

export interface Route {
  page: Page;
  moduleId?: string;
}

export function parseRoute(hash: string): Route {
  const setupMatch = hash.match(/^#\/hologram-setup\/([a-zA-Z0-9_-]+)$/);
  if (setupMatch) return { page: "hologram-setup", moduleId: setupMatch[1] };
  const moduleMatch = hash.match(/^#\/module\/([a-zA-Z0-9_-]+)$/);
  if (moduleMatch) return { page: "module", moduleId: moduleMatch[1] };
  const page = hash.replace(/^#\/?/, "");
  if (!page) return { page: "landing" };
  if (page === "dashboard" || page === "modules" || page === "saved" || page === "progress" ||
      page === "about" || page === "guide" || page === "hologram-setup" || page === "status") {
    return { page };
  }
  return { page: "dashboard" };
}

export function routeHash(route: Route): string {
  if (route.page === "hologram-setup" && route.moduleId) return `#/hologram-setup/${route.moduleId}`;
  if (route.page === "module" && route.moduleId) return `#/module/${route.moduleId}`;
  return route.page === "landing" ? "#/" : `#/${route.page}`;
}
