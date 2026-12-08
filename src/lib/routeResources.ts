type RouteResourceKey = "chats" | "square" | "notifications" | "menu" | "developer" | "research";

export function isRouteResourceLoadError(error: unknown) {
  return error instanceof Error && /dynamically imported module|importing a module script|preload css|loading chunk/i.test(error.message);
}

function shareRouteLoad<T>(load: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return () => {
    pending ??= load().catch(async (error: unknown) => {
      if (!isRouteResourceLoadError(error)) throw error;
      await new Promise(resolve => setTimeout(resolve, 300));
      return load();
    }).catch(error => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}

export const routeResources = {
  research: shareRouteLoad(() => import("../pages/ResearchPage")),
  chats: shareRouteLoad(() => import("../pages/ChatsPage")),
  square: shareRouteLoad(() => import("../pages/SquarePage")),
  notifications: shareRouteLoad(() => import("../pages/NotificationsPage")),
  menu: shareRouteLoad(() => import("../pages/MenuPage")),
  developer: shareRouteLoad(() => import("../pages/DeveloperPage")),
} satisfies Record<RouteResourceKey, () => Promise<unknown>>;

export function preloadRouteResource(key: RouteResourceKey) {
  void routeResources[key]().catch(() => undefined);
}

export function preloadRouteForPath(pathname: string) {
  if (pathname.startsWith("/app/chats") || pathname.startsWith("/app/submissions")) return preloadRouteResource("chats");
  if (pathname.startsWith("/app/square")) return preloadRouteResource("square");
  if (pathname.startsWith("/app/notifications")) return preloadRouteResource("notifications");
  if (pathname.startsWith("/app/research")) return preloadRouteResource("research");
  if (pathname.startsWith("/app/menu")) return preloadRouteResource("menu");
  if (pathname.startsWith("/app/developer")) return preloadRouteResource("developer");
}
