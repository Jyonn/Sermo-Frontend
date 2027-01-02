// Only entries launched from the menu surface are peers. A shortcut to basic
// info is also a valid child of Account, so it isn't a boundary in saved URLs.
const menuRoots = [
  "account-preferences", "chat-preferences", "notifications", "personalization",
  "more-apps", "general", "growth", "friend-qr", "annual-recap", "favorites",
] as const;
type MenuRoot = typeof menuRoots[number] | "basic-info";

export function canonicalMenuPath(path: string[]) {
  let start = 0;
  path.forEach((key, i) => {
    if (menuRoots.some(root => root === key) || (key === "basic-info" && path[i - 1] !== "account-preferences")) start = i;
  });
  return path.slice(start);
}

let pending: MenuRoot | null = null;

function showRoot(key: MenuRoot) {
  const url = new URL(window.location.href);
  const replace = url.searchParams.has("panel");
  const state = window.history.state;
  url.searchParams.set("panel", key);
  url.searchParams.delete("section");
  url.searchParams.delete("rarity");
  url.searchParams.delete("personalization");
  const next = {
    ...state,
    sermoDrawerStack: [],
    sermoDrawerPath: [key],
    sermoMenuDepth: replace ? Math.min(1, state?.sermoMenuDepth ?? 0) : 1,
  };
  if (replace) window.history.replaceState(next, "", url);
  else window.history.pushState(next, "", url);
  window.dispatchEvent(new PopStateEvent("popstate", { state: next }));
}

export function selectMenuPanel(key: MenuRoot) {
  if (pending) {
    pending = key;
    return;
  }
  const { history, location } = window;
  const panel = new URLSearchParams(location.search).get("panel");
  if (panel === key) return;
  const depth = history.state?.sermoMenuDepth ?? 0;
  if (panel?.includes("/") && depth > 0) {
    // Discard the whole previous branch, including its browser Back entries.
    // Count only pushes made here, never the segments of a shared deep link.
    pending = key;
    const pathname = location.pathname;
    window.addEventListener("popstate", () => {
      const target = pending;
      pending = null;
      if (target && location.pathname === pathname) showRoot(target);
    }, { once: true });
    history.go(-depth);
    return;
  }
  showRoot(key);
}
