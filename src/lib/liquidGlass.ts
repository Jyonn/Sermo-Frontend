const svgNamespace = "http://www.w3.org/2000/svg";
const filterProperty = "--liquid-glass-lens";
const marker = "[data-liquid-glass]";
const mobileDockSelector = ".app-mobile-nav .app-nav-routes";
const dialogSurfaces = `:is([role="dialog"], [role="alertdialog"], dialog[open]):not(
  :is(.side-drawer, .action-sheet, .annual-recap, .birthday-welcome, .growth-celebration,
      .photo-editor-discard, .pocklo-picker-overlay, .record-shop-album, .voice-live-overlay,
      .voice-screen, .v3-md-immersive, .new-year-film)
)`;
const themeRoles = {
  overlay: `${dialogSurfaces}, .action-sheet-group, .request-status-modal, .pocklo-picker-status,
    .photo-editor-discard > div, .record-shop-album-panel, .voice-live-transcript,
    .composer-actions-popover, .message-context-menu, .submission-recipient-dropdown, .desktop-tool-popover,
    .composer.is-mobile-quiet .composer-more-reveal.is-open, .mobile-emoji-reveal.is-open .composer-emoji-panel,
    .desktop-emoji-reveal .composer-emoji-panel, .media-drawer-share-menu, .v3-heading-menu`,
  field: `.square-feed-header-channels, .mobile-quiet-input-row, .mobile-quiet-tool-row,
    .desktop-writing-desk-tools, .desktop-writing-desk-input, .media-drawer-transport, .media-drawer-zoom,
    .photo-editor-modes, .photo-marker-panel,
    .square-comments-sort, .music-player-buttons, .friend-directory-index, .research-project-navigation .app-page-tabs-items,
    .message-search-input-wrap, .message-search-filters`,
  control: `.tab-header-action, .square-header-tool, .square-feed-publish,
    .menu-header-account-switch, .research-project-header > h1, .research-project-switch, .research-header-chat,
    .chat-presence-trigger, .chat-topbar-meta, .birthday-reminder-banner,
    .message-selection-title, .chat-back-button, .chat-details-button, .scroll-to-top-button,
    .message-search-date-trigger, .message-search-result-jump, .message-search-audio-tile > button,
    .chat-quick-actions.is-open > .chat-quick-button, .chat-quick-actions.is-open .chat-quick-calendar > .chat-quick-button,
    .app-mobile-nav .nav-button, .desktop-nav-brand, .desktop-nav-toggle, .desktop-nav-user,
    .menu-share-qr-button,
    .square-comment-actions > button, .media-drawer-identity, .media-drawer-done,
    .setting-select-trigger.is-compact, .overlay-icon-button, .square-compose-fab,
    .drawer-floating-actions > :is(button, a), .drawer-floating-accessory > :is(.icon-button, .header-icon-button),
    .action-sheet-cancel, .annual-recap-close, .birthday-welcome-close, .record-shop-reveal-close,
    .voice-live-stop, .voice-live-target > .material-symbols-outlined, .pocklo-picker-overlay iframe:not([hidden])`,
};
const bubbleGroup = ".message-group.bubble-style-liquid-glass";
const bubbleSelector = `${bubbleGroup} :is(.message-bubble:not(.is-media,.is-sticker,.is-link-preview,.is-audio,.is-activity,.is-statement,.is-forward-bundle):not(:has(> .message-file-card)), .message-bubble.has-reply, .message-audio-card, .message-file-card, .message-location-card, .message-audio-transcript-reveal.is-open .message-audio-transcript):not(.has-reply > *)`;
const swatchSelector = ".theme-liquid-glass .personal-theme-swatch > span, .preview-liquid-glass > i > span";
type GlassRole = keyof typeof themeRoles | "bubble" | "swatch";

// Refraction belongs to the optional bubble skin. Moving text behind the
// navigation or composer should only blur, never bend or magnify.
const lensProfiles = {
  bubble: { bevel: .27, bend: .26, magnify: .8 },
  swatch: { bevel: .31, bend: .26, magnify: .8 },
} as const;

type Lens = { key: string; id: string; filter: SVGFilterElement; users: number };
type Surface = { role: GlassRole; visible: boolean; lens?: Lens };

function cornerRadius(value: string, width: number, height: number) {
  const [horizontal, vertical = horizontal] = value.split(" ");
  const horizontalPixels = parseFloat(horizontal) * (horizontal.endsWith("%") ? width / 100 : 1);
  const verticalPixels = parseFloat(vertical) * (vertical.endsWith("%") ? height / 100 : 1);
  return Math.round(Math.min(horizontalPixels, verticalPixels, width / 2, height / 2));
}

function displacementMap(canvas: HTMLCanvasElement, width: number, height: number, corners: number[], role: keyof typeof lensProfiles) {
  const profile = lensProfiles[role];
  const shortestSide = Math.min(width, height);
  const bevel = Math.min(56, shortestSide * profile.bevel);
  const bend = Math.min(38, shortestSide * profile.bend);
  const scale = 2 * (bend + profile.magnify);
  const resolution = Math.min(1, 260 / Math.max(width, height));
  canvas.width = Math.ceil(width * resolution);
  canvas.height = Math.ceil(height * resolution);
  const context = canvas.getContext("2d");
  if (!context) return null;
  const map = context.createImageData(canvas.width, canvas.height);

  for (let y = 0; y < canvas.height; y++) {
    const centerY = (y + .5) * height / canvas.height - height / 2;
    for (let x = 0; x < canvas.width; x++) {
      const centerX = (x + .5) * width / canvas.width - width / 2;
      const radius = corners[(centerY < 0 ? 0 : 2) + Number(centerX >= 0)];
      const edgeX = Math.abs(centerX) - width / 2 + radius;
      const edgeY = Math.abs(centerY) - height / 2 + radius;
      const outsideX = Math.max(0, edgeX);
      const outsideY = Math.max(0, edgeY);
      const corner = Math.hypot(outsideX, outsideY);
      const depth = radius - corner - Math.min(0, Math.max(edgeX, edgeY));
      const edge = 1 - Math.min(1, Math.max(0, depth / bevel));
      // The rounded bevel pulls background pixels inward. The center keeps a gentler magnification.
      const shift = bend * edge * edge * (3 - 2 * edge);
      const normalX = corner ? outsideX / corner : Number(edgeX > edgeY);
      const normalY = corner ? outsideY / corner : Number(edgeY >= edgeX);
      const dx = -Math.sign(centerX) * normalX * shift - 2 * centerX / width * profile.magnify;
      const dy = -Math.sign(centerY) * normalY * shift - 2 * centerY / height * profile.magnify;
      const offset = (y * canvas.width + x) * 4;
      map.data[offset] = (dx / scale + .5) * 255;
      map.data[offset + 1] = (dy / scale + .5) * 255;
      map.data[offset + 2] = 128;
      map.data[offset + 3] = 255;
    }
  }

  context.putImageData(map, 0, 0);
  return { image: canvas.toDataURL(), scale };
}

function svgElement<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number> = {}) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

export function mountLiquidGlass(themeEnabled: boolean) {
  const mobileDock = themeEnabled ? matchMedia("(max-width: 719px)") : null;
  const selectors: Array<[GlassRole, string]> = [
    ...(themeEnabled ? Object.entries(themeRoles) as Array<[GlassRole, string]> : []),
    ["bubble", bubbleSelector],
    ["swatch", swatchSelector],
  ];
  if (mobileDock) selectors.push(["field", mobileDockSelector]);
  const candidateSelector = selectors.map(([, selector]) => selector).join(", ");
  const canRefract = /Chrome\//.test(navigator.userAgent) && CSS.supports("backdrop-filter", "url(#liquid-glass-test)");
  const transparency = matchMedia("(prefers-reduced-transparency: reduce)");
  const surfaces = new Map<HTMLElement, Surface>();
  const lenses = new Map<string, Lens>();
  const textures = new Map<string, NonNullable<ReturnType<typeof displacementMap>>>();
  const pending = new Set<HTMLElement>();
  const canvas = document.createElement("canvas");
  const svg = svgElement("svg", { class: "liquid-glass-definitions", "aria-hidden": "true", width: 0, height: 0 });
  const defs = svgElement("defs");
  let nextLensId = 0;
  let frame = 0;
  let scan = 0;

  if (canRefract) {
    svg.append(defs);
    document.body.append(svg);
  }

  function release(element: HTMLElement, surface: Surface) {
    const lens = surface.lens;
    if (!lens) return;
    if (--lens.users === 0) {
      lens.filter.remove();
      lenses.delete(lens.key);
    }
    surface.lens = undefined;
    element.style.removeProperty(filterProperty);
  }

  function attach(element: HTMLElement, surface: Surface) {
    if (surface.role !== "bubble" && surface.role !== "swatch") return;
    const { offsetWidth: width, offsetHeight: height } = element;
    // Full-height panes and large readers only use the neutral CSS edge.
    if (width < 16 || height < 16 || height > 440 || width * height > 245_000) {
      return release(element, surface);
    }
    const style = getComputedStyle(element);
    const corners = [
      style.borderTopLeftRadius,
      style.borderTopRightRadius,
      style.borderBottomLeftRadius,
      style.borderBottomRightRadius,
    ].map(value => cornerRadius(value, width, height));
    const key = `${surface.role}:${width}:${height}:${corners.join(",")}`;
    if (surface.lens?.key === key) return;
    release(element, surface);
    let lens = lenses.get(key);
    if (!lens) {
      const map = textures.get(key) ?? displacementMap(canvas, width, height, corners, surface.role);
      if (!map) return;
      textures.delete(key);
      textures.set(key, map);
      if (textures.size > 64) {
        const oldest = textures.keys().next();
        if (!oldest.done) textures.delete(oldest.value);
      }
      const id = `frienden-liquid-lens-${++nextLensId}`;
      const filter = svgElement("filter", { id, filterUnits: "userSpaceOnUse", x: 0, y: 0, width, height, colorInterpolationFilters: "sRGB" });
      filter.append(
        svgElement("feImage", { href: map.image, width, height, preserveAspectRatio: "none", result: "displacement" }),
        svgElement("feDisplacementMap", { in: "SourceGraphic", in2: "displacement", scale: map.scale, xChannelSelector: "R", yChannelSelector: "G" }),
      );
      defs.append(filter);
      lens = { key, id, filter, users: 0 };
      lenses.set(key, lens);
    }
    lens.users++;
    surface.lens = lens;
    element.style.setProperty(filterProperty, `url(#${lens.id})`);
  }

  function paint() {
    frame = 0;
    // Bound synchronous Canvas work when a feed or preview first fills the viewport.
    let processed = 0;
    for (const element of pending) {
      pending.delete(element);
      const surface = surfaces.get(element);
      if (!surface?.visible || transparency.matches) continue;
      attach(element, surface);
      if (++processed === 8) break;
    }
    if (pending.size) frame = requestAnimationFrame(paint);
  }

  function queue(element: HTMLElement) {
    if (!canRefract || transparency.matches) return;
    pending.add(element);
    if (!frame) frame = requestAnimationFrame(paint);
  }

  const resize = canRefract ? new ResizeObserver(entries => {
    for (const { target } of entries) queue(target as HTMLElement);
  }) : null;
  const intersection = canRefract ? new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const element = target as HTMLElement;
      const surface = surfaces.get(element);
      if (!surface) continue;
      surface.visible = isIntersecting;
      if (isIntersecting) {
        resize?.observe(element, { box: "border-box" });
        queue(element);
      } else {
        resize?.unobserve(element);
        release(element, surface);
      }
    }
  }) : null;

  function removeSurface(element: HTMLElement, surface: Surface) {
    intersection?.unobserve(element);
    resize?.unobserve(element);
    pending.delete(element);
    release(element, surface);
    delete element.dataset.liquidGlass;
    surfaces.delete(element);
  }

  function synchronize() {
    scan = 0;
    const candidates = new Map<HTMLElement, GlassRole>();
    for (const [role, selector] of selectors) {
      if (selector === mobileDockSelector && !mobileDock?.matches) continue;
      for (const element of document.querySelectorAll<HTMLElement>(selector)) {
        if (!candidates.has(element)) candidates.set(element, role);
      }
    }
    for (const [element, role] of candidates) {
      // The outer surface owns the material. Its children are drawn on the same plane.
      let parent = element.parentElement;
      while (parent && !candidates.has(parent)) parent = parent.parentElement;
      if (parent) {
        candidates.delete(element);
        continue;
      }
      const previous = surfaces.get(element);
      if (previous?.role === role) {
        if (previous.visible) queue(element);
        continue;
      }
      if (previous) removeSurface(element, previous);
      element.dataset.liquidGlass = role;
      surfaces.set(element, { role, visible: false });
      if (role === "bubble" || role === "swatch") intersection?.observe(element);
    }
    for (const [element, surface] of surfaces) {
      if (!candidates.has(element)) removeSurface(element, surface);
    }
  }

  function affectsSurface(node: Node) {
    if (!(node instanceof HTMLElement)) return false;
    return node.matches(`${candidateSelector}, ${marker}, .message-group`) || Boolean(node.querySelector(`${candidateSelector}, ${marker}`));
  }

  function scheduleSynchronize() {
    if (!scan) scan = requestAnimationFrame(synchronize);
  }

  const mutations = new MutationObserver(records => {
    // Reconcile portals, virtualization and live appearance changes without observing filter updates.
    if (scan || !records.some(record => record.type === "attributes"
      ? affectsSurface(record.target)
      : [...record.addedNodes, ...record.removedNodes].some(affectsSurface))) return;
    scheduleSynchronize();
  });

  function applyTransparencyPreference() {
    for (const [element, surface] of surfaces) {
      if (transparency.matches) release(element, surface);
      else if (surface.visible) queue(element);
    }
  }

  synchronize();
  mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "role", "aria-modal", "open", "hidden"] });
  mobileDock?.addEventListener("change", scheduleSynchronize);
  transparency.addEventListener("change", applyTransparencyPreference);
  return () => {
    mutations.disconnect();
    intersection?.disconnect();
    resize?.disconnect();
    mobileDock?.removeEventListener("change", scheduleSynchronize);
    transparency.removeEventListener("change", applyTransparencyPreference);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(scan);
    for (const [element, surface] of surfaces) removeSurface(element, surface);
    svg.remove();
  };
}
