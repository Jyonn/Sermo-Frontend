import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const source = readFileSync(new URL("../src/components/ComposerMoreActions.tsx", import.meta.url), "utf8");
const module = { exports: {} as any };
const realRequire = createRequire(import.meta.url);
runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
  module, exports: module.exports, require: (id: string) => {
    if (id.endsWith(".css")) return {};
    if (id.endsWith('.svg')) return 'test-mark.svg';
    if (id === './ChatActionIcon') return {ChatActionIcon:()=>createElement('svg')};
    if (id === '../lib/dropPicker') return {DROP_ICON: 'test-drop.png'};
    if (id === "../lib/language") return { useI18n: () => ({ t: (key: string) => key }) };
    if (id === "./ComposerSvgIcon") return { ComposerSvgIcon: () => createElement("svg") };
    return realRequire(id);
  },
});
const props = { open: true, disabled: false, footprintEnabled: true, footprintBusy: false, onFile() {}, onFootprint() {} };
const render = (patch = {}) => renderToStaticMarkup(module.exports.ComposerMoreActions({ ...props, ...patch }));

test("schedule is optional, closes with more actions and is disabled during sends", () => {
  assert.doesNotMatch(render(), /schedule.action/);
  assert.match(render({onSchedule() {}}), /schedule.action/);
  assert.equal((render({onSchedule() {}, open: false}).match(/disabled=""/g) ?? []).length, 3);
  assert.equal((render({onSchedule() {}, disabled: true}).match(/disabled=""/g) ?? []).length, 3);
});

test("more actions expose two choices and disable hidden controls", () => {
  assert.equal((render().match(/<button/g) ?? []).length, 2);
  assert.match(render(), /aria-hidden="false"/);
  const closed = render({ open: false });
  assert.match(closed, /aria-hidden="true"/);
  assert.equal((closed.match(/disabled=""/g) ?? []).length, 2);
  assert.equal((closed.match(/tabindex="-1"/g) ?? []).length, 2);
});

test("submission mode omits footprints and busy operations cannot be selected", () => {
  assert.equal((render({ footprintEnabled: false }).match(/<button/g) ?? []).length, 1);
  assert.equal((render({ disabled: true }).match(/disabled=""/g) ?? []).length, 2);
  assert.equal((render({ footprintBusy: true }).match(/disabled=""/g) ?? []).length, 1);
});
test('the call entry is opt-in and obeys composer visibility and busy state',()=>{
  assert.doesNotMatch(render(),/voice.title/);
  assert.match(render({onCall(){}}),/voice.title/);
  assert.equal((render({onCall(){},open:false}).match(/disabled=""/g)??[]).length,3);
  assert.equal((render({onCall(){},disabled:true}).match(/disabled=""/g)??[]).length,3);
});

test("more actions use the startup stylesheet and balance the seven-action desktop menu", () => {
  const entry = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  assert.match(entry, /import ".\/components\/ComposerMoreActions\.css"/);
  assert.doesNotMatch(source, /import ".\/ComposerMoreActions\.css"/);
  assert.doesNotMatch(render({onToggleLayout() {}}), /material-symbols-outlined/);

  const css = readFileSync(new URL("../src/components/ComposerMoreActions.css", import.meta.url), "utf8");
  assert.match(css, /--composer-max-columns: 4/);
  assert.match(css, /min-width: 460px[\s\S]*?--composer-max-columns: 5/);
  const sevenActions = render({ onShare() {}, onCall() {}, onGames() {}, onAnonymous() {}, onToggleLayout() {} });
  assert.match(sevenActions, /--composer-action-count:7;--composer-desktop-columns:4/);
  const weatherActions = render({ onShare() {}, onCall() {}, onGames() {}, onAnonymous() {}, onToggleLayout() {}, onWeatherCity() {} });
  assert.match(weatherActions, /--composer-action-count:8;--composer-desktop-columns:4/);
  assert.match(weatherActions, /<strong>weather.chat.composerAction<\/strong>/);
  assert.doesNotMatch(sevenActions, /weather.chat.composerAction/);
  const anonymousActions = render({ anonymous: true, footprintEnabled: false, onAnonymous() {}, onToggleLayout() {} });
  assert.match(anonymousActions, /--composer-action-count:3;--composer-desktop-columns:3/);
  assert.match(anonymousActions, /composer.anonymousIdentity/);
});

test("share and games replace standalone providers and show independent discovery dots", () => {
  const actions = render({ onShare() {}, onGames() {}, freshShare: true, freshGames: true });
  assert.match(actions, /<strong>square.share<\/strong>/);
  assert.match(actions, /<strong>composer.games<\/strong>/);
  assert.doesNotMatch(actions, /stillfolio.shortName|drop.shortName/);
  assert.equal((actions.match(/composer-entry-dot/g) ?? []).length, 2);
  assert.equal((render({onShare() {}, onGames() {}, freshGames: true}).match(/composer-entry-dot/g) ?? []).length, 1);
  assert.doesNotMatch(render(), /composer.games|square.share/);
  assert.equal((render({onShare() {}, onGames() {}, open:false}).match(/disabled=""/g) ?? []).length, 4);
});

test("Pocklo is a partner share and files only offer cloud and local sources", () => {
  const chat = readFileSync(new URL("../src/pages/ChatsPage.tsx", import.meta.url), "utf8");
  function entries(sheet: string) {
    const block = chat.split(`composerActionSheet === "${sheet}"}`)[1].split("]} />")[0];
    return Array.from(block.matchAll(/key: "([^"]+)"/g), match => match[1]);
  }
  assert.deepEqual(entries("share"), ["drop", "stillfolio", "pocklo"]);
  assert.deepEqual(entries("file"), ["cloud", "local"]);
});

test("chat layouts share the same expansion and remove the old file/map popovers", () => {
  const chat = readFileSync(new URL("../src/pages/ChatsPage.tsx", import.meta.url), "utf8");
  assert.match(chat, /more=\{composerMoreActions\}/);
  assert.match(chat, /!mobileComposerLayout \? <ComposerActionsPopover/);
  assert.match(chat, /ComposerActionsPopover open=\{composerMoreOpen\}/);
  assert.match(chat, /setCompactComposerOverride\(!mobileComposerLayout\)/);
  assert.doesNotMatch(chat, /desktopComposerTool === "(?:file|footprint)"/);
  assert.doesNotMatch(chat, /mobileComposerPanel/);
  const css = readFileSync(new URL("../src/components/ComposerMoreActions.css", import.meta.url), "utf8");
  assert.match(css, /grid-template-rows:0fr/);
  assert.match(css, /grid-template-rows:1fr/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});

test("layout switching is a peer action and footprints expose the current permission directly", () => {
  const expanded = render({ compact: false, onToggleLayout() {} });
  assert.equal((expanded.match(/<button/g) ?? []).length, 3);
  assert.match(expanded, /composer.collapseLayout/);
  assert.match(render({ compact: true, onToggleLayout() {} }), /composer.expandLayout/);
  const chat = readFileSync(new URL("../src/pages/ChatsPage.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(chat, /chatTravelMapMenuOpen|composer-layout-toggle/);
  const load = chat.slice(chat.indexOf("const openComposerFootprintActions"), chat.indexOf("const grantChatTravelMap"));
  assert.match(load, /await api.getChatTravelMapAccess/);
  assert.match(load, /if\(access.authorized_by_me\)setChatTravelMapOpen\(true\)/);
  assert.match(load, /else setChatTravelMapGrantConfirmOpen\(true\)/);
  assert.doesNotMatch(load, /setComposerActionSheet\("footprint"\)/);
});

test("tablet back does not wait for a mobile-only animation and group counts stay on one line", () => {
  const chat = readFileSync(new URL("../src/pages/ChatsPage.tsx", import.meta.url), "utf8");
  const close = chat.slice(chat.indexOf("const closeChatView ="), chat.indexOf("const closeChatView =") + 650);
  assert.match(close, /max-width: 719px/);
  assert.match(close, /prefers-reduced-motion: reduce/);
  assert.match(close, /navigate\(listPath\)/);
  assert.doesNotMatch(chat, /t\("chat.memberCount", \{ count: displayedChat.members \}\)/);
});

test("short screens default compact and expanded composer exposes a real line break", () => {
  const layout = readFileSync(new URL("../src/lib/compactViewport.ts", import.meta.url), "utf8");
  assert.match(layout, /COMPACT_VIEWPORT_HEIGHT = 500/);
  const input = readFileSync(new URL("../src/components/MentionComposerInput.tsx", import.meta.url), "utf8");
  assert.match(input, /insertLineBreak: \(\) => void/);
  assert.match(input, /range.insertNode\(br\)/);
  const chat = readFileSync(new URL("../src/pages/ChatsPage.tsx", import.meta.url), "utf8");
  assert.match(chat, /compactComposerOverride \?\? shortComposerLayout/);
  assert.match(chat, /mentionEditorRef.current\?\.insertLineBreak\(\)/);
});

test("navigation and composer share the same compact-height policy", () => {
  const nav = readFileSync(new URL("../src/components/AppBottomNav.tsx", import.meta.url), "utf8");
  const chat = readFileSync(new URL("../src/pages/ChatsPage.tsx", import.meta.url), "utf8");
  assert.match(nav, /const shortViewport = useShortViewport\(\)/);
  assert.match(nav, /!shortViewport \? <Link[^>]+className="desktop-nav-user"/);
  assert.match(chat, /const shortComposerLayout = useShortViewport\(\)/);
  const css = readFileSync(new URL("../src/components/DesktopPanelWorkspace.css", import.meta.url), "utf8");
  assert.match(css, /\.desktop-nav-user \{ grid-template-columns: minmax\(0, 1fr\) 0fr; justify-items: center/);
});

test("pinned messages remain accessible from quick actions and details outside the more menu", () => {
  const chat = readFileSync(new URL("../src/pages/ChatsPage.tsx", import.meta.url), "utf8");
  assert.match(chat, /locked: orderedPinnedMessages\.length > 0/);
  assert.match(chat, /<ChatQuickActions .*lockedCount=\{orderedPinnedMessages\.length\}.*onLocked=\{\(\) => \{ setPinnedDrawerOpen\(true\)/);
  assert.match(chat, /<SettingRow title=\{t\("pin.viewAll"[^\n]*\n\s*icon=\{detailIcon\("lock"\)\} onClick=\{\(\) => setPinnedDrawerOpen\(true\)\}/);
  assert.doesNotMatch(chat, /revealPinnedMessage\(orderedPinnedMessages\[0\]/);
  assert.doesNotMatch(render(), /pin.viewAll/);
});

test("wallpaper chrome, loading and collapsed navigation retain theme and alignment", () => {
  const themes = readFileSync(new URL("../src/styles/app/60-profile-themes.css", import.meta.url), "utf8");
  assert.match(themes, /\.has-chat-wallpaper\.is-dark-wallpaper,html\[data-theme="dark"\] \.has-chat-wallpaper\{/);
  const foundation = readFileSync(new URL("../src/styles/app/00-foundation.css", import.meta.url), "utf8");
  assert.match(foundation, /\.auth-restore-screen \{[^}]*background: var\(--bg-canvas\)/s);
  const nav = readFileSync(new URL("../src/styles/app/10-chat-city.css", import.meta.url), "utf8");
  assert.match(nav, /html\[data-desktop-nav="collapsed"\] \.desktop-nav-user \{\s*grid-template-columns: minmax\(0, 1fr\) 0fr;\s*justify-items: center/);
  const css = readFileSync(new URL("../src/components/ComposerMoreActions.css", import.meta.url), "utf8");
  assert.match(css, /\.composer-insert-newline svg \{ width:19px; height:19px;/);
});
