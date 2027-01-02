import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { activityUpdatedEvent, useActivityDetail } from "../lib/activityData";
import { formatActivityDateRange } from "../lib/activityDates";
import { useActivityAssets } from "../lib/activityAssets";
import { activityDrawerClassName, activityThemeForKey } from "../lib/activityTheme";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { isChineseLanguage } from "../lib/i18n";
import { useI18n } from "../lib/language";
import { getDetectedSpaceSlug, buildSpaceHrefForCurrentHost } from "../lib/spaceEntry";
import { useSpaceFeatures } from "../lib/spaceFeatures";
import { isFourPlayerGame, isTabletopGame } from "../lib/tabletop";
import { showToast } from "../lib/toast";
import type { ActivityCampaignDTO, ChatDTO } from "../types";
import { ActivityTitle } from "./ActivityCampaignCard";
import { ActivityLoadingState } from "./ActivityLoadingState";
import { activityModule } from "./ActivityModule";
import { ChatTargetPicker } from "./ChatTargetPicker";
import { FeedbackState } from "./FeedbackState";
import { OverlayIconButton } from "./OverlayIconButton";
import { SideDrawer } from "./SideDrawer";

const Baxian = activityModule(() => import("./BaxianActivity").then(module => module.BaxianActivity));
const Bgm = activityModule(() => import("./BgmActivity").then(module => module.BgmActivity));
const Duel = activityModule(() => import("./NumberDuelActivity").then(module => module.NumberDuelActivity));
const Explorer = activityModule(() => import("./ExplorerActivity").then(module => module.ExplorerActivity));
const Friendly = activityModule(() => import("./FriendlyNeighborhoodActivity").then(module => module.FriendlyNeighborhoodActivity));
const FourPlayer = activityModule(() => import("./FourPlayerActivity").then(module => module.FourPlayerActivity));
const Landlord = activityModule(() => import("./LandlordActivity").then(module => module.LandlordActivity));
const RecordShop = activityModule(() => import("./RecordShopActivity").then(module => module.RecordShopActivity));
const Starry = activityModule(() => import("./StarryNightActivity").then(module => module.StarryNightActivity));
const Vip = activityModule(() => import("./PermanentVipActivity").then(module => module.PermanentVipActivity));
const Configured = activityModule(() => import("./ConfiguredActivity").then(module => module.ConfiguredActivity));

const VIP_KEY = "permanent-vip-founding-100";
const modules: Record<string, { preload: () => Promise<unknown> }> = {
  baxian: Baxian, bgm: Bgm, number_duel: Duel, explorer: Explorer, landlord: Landlord,
  holdem: FourPlayer, relay: FourPlayer, mahjong: FourPlayer, shuangkou: FourPlayer, "spider-man-4": Friendly, "record-shop": RecordShop,
  "starry-night": Starry, "permanent-vip": Vip,
};

export function ActivityExperience({ activityKey, onClose, onMinimize }: {
  activityKey: string; onClose: () => void; onMinimize: () => void;
}) {
  const { t, language } = useI18n();
  const { session, patchSessionUser } = useAuth();
  const features = useSpaceFeatures();
  const navigate = useNavigate();
  const isVip = activityKey === VIP_KEY;
  const { activity, update, failed, retry } = useActivityDetail(activityKey, !isVip);
  const theme = activity?.theme || activityThemeForKey(activity?.original_key ?? activityKey);
  const builtIn = Object.hasOwnProperty.call(modules, theme) || Boolean(activity?.record_shop);
  const gameExit = useRef<((after?: () => void) => void)>();
  const [gameHeader, setGameHeader] = useState<HTMLDivElement | null>(null);
  const [shareActivity, setShareActivity] = useState<ActivityCampaignDTO | null>(null);
  const [shareChats, setShareChats] = useState<ChatDTO[]>([]);
  const [shareLoading, setShareLoading] = useState(false);
  const [sharingId, setSharingId] = useState<number | null>(null);
  const lifetime = useRef<AbortController>();

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (theme && Object.hasOwnProperty.call(modules, theme)) void modules[theme].preload().catch(() => undefined);
  }, [theme]);
  useActivityAssets(activityKey, theme, activity);

  const previousActivity = useRef(activity);
  previousActivity.current = activity;
  const patchActivity = useCallback((updated: ActivityCampaignDTO, refreshProfile = false) => {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted) return;
    if (refreshProfile || (updated.rerun_growth ?? 0) > (previousActivity.current?.rerun_growth ?? 0)) {
      void api.getUserMe(signal).then(me => {
        if (!signal.aborted) patchSessionUser(me);
      }).catch(() => undefined);
    }
    update(updated);
    window.dispatchEvent(new CustomEvent(activityUpdatedEvent));
  }, [patchSessionUser, update]);

  const publish = () => {
    if (features.squareEnabled && features.squareFreePostEnabled) navigate("/app/square?compose=1");
    else if (features.submissionEnabled) navigate("/app/submissions/new");
    else showToast(t("explorer.featureUnavailable"), "info");
  };
  const titleFor = (item: ActivityCampaignDTO) => isChineseLanguage(language) ? item.title : item.title_en || item.title;

  async function openShare(item: ActivityCampaignDTO) {
    setShareActivity(item);
    setShareLoading(true);
    try { setShareChats(await api.getChats()); }
    catch (error) { showToast(error instanceof Error ? error.message : t("square.shareLoadFailed"), "error"); }
    finally { setShareLoading(false); }
  }

  function share() {
    if (activity) { void openShare(activity); return; }
    if (isVip) void api.getActivity(VIP_KEY, lifetime.current?.signal).then(openShare).catch(error => {
      if (!lifetime.current?.signal.aborted) showToast(error instanceof Error ? error.message : t("square.shareLoadFailed"), "error");
    });
  }

  async function sendShare(ids: number[]) {
    const id = ids[0];
    if (!id || !shareActivity || sharingId !== null) return;
    setSharingId(id);
    const key = encodeURIComponent(shareActivity.key);
    const path = isTabletopGame(shareActivity.theme) ? `/app/menu?panel=activities&activity=${key}` : `/app/square/activities/${key}`;
    const slug = getDetectedSpaceSlug();
    const url = slug ? buildSpaceHrefForCurrentHost(slug, path) : new URL(path, window.location.origin).href;
    try {
      await api.sendMessage(id, 11, JSON.stringify({ kind: "activity", activity_key: shareActivity.key, title: titleFor(shareActivity), url }), undefined, crypto.randomUUID());
      setShareActivity(null);
      showToast(t("square.sharedTo", { chat: shareChats.find(chat => chat.chat_id === id)?.title || t("nav.chats") }));
    } catch (error) { showToast(error instanceof Error ? error.message : t("square.shareFailed"), "error"); }
    finally { setSharingId(null); }
  }

  function renderActivity() {
    if (isVip) return <Vip onClose={onClose} />;
    if (!activity) return failed ? <FeedbackState tone="error" title={t("square.activitiesLoadFailed")}
      action={<button className="secondary-button" type="button" onClick={retry}>{t("common.retry")}</button>} /> : <ActivityLoadingState />;

    const gameProps = { activity, exitHandler: gameExit, headerTarget: gameHeader, onExitRoom: onClose, onMinimize };
    if (theme === "landlord") return <Landlord {...gameProps} />;
    if (isFourPlayerGame(theme)) return <FourPlayer {...gameProps} game={theme} />;
    if (activity.record_shop) return <RecordShop activity={activity} onUpdate={patchActivity}
      dateLabel={formatActivityDateRange(activity.starts_at, activity.ends_at, language, t("activity.noTimeLimit"))}
      onConfigure={() => navigate("/app/menu?panel=personalization/chat-page&section=bubbles&rarity=legendary")} />;
    switch (theme) {
      case "baxian": return <Baxian activity={activity} onUpdate={patchActivity} />;
      case "number_duel": return <Duel activity={activity} />;
      case "explorer": return <Explorer activity={activity} onUpdate={patchActivity} onPublish={publish} />;
      case "bgm": return <Bgm activity={activity} onUpdate={patchActivity} onTask={kind => {
        if (kind === "publish") publish();
        else if (features.squareEnabled) navigate("/app/square");
        else showToast(t("explorer.featureUnavailable"), "info");
      }} />;
      case "spider-man-4": return <Friendly activity={activity} onUpdate={updated => patchActivity(updated, true)} />;
      case "starry-night": return <Starry activity={activity} onUpdate={updated => patchActivity(updated, true)} />;
      default: return <Configured activity={activity} onUpdate={patchActivity} onPublish={publish} />;
    }
  }

  const drawerTitle = isVip ? t("vip.campaignTitle") : activity ? titleFor(activity) : t("activity.title");
  const tabletop = isTabletopGame(theme);
  const requestClose = () => gameExit.current ? gameExit.current(onClose) : onClose();
  function dismissTable() {
    const minimize = gameHeader?.querySelector<HTMLButtonElement>('.game-room-minimize');
    if (minimize && (gameHeader?.closest('.desktop-panel-layer') || matchMedia('(min-width: 768px)').matches)) {
      minimize.click();
    } else requestClose();
  }
  const showLeading = activity && (tabletop || theme === "record-shop" || !builtIn);
  return <>
    <SideDrawer className={activityDrawerClassName(activityKey, theme)} contentUnderToolbar={builtIn} trapFocus historyMode="route" open
      onClose={requestClose} onBackdropClick={tabletop ? dismissTable : undefined} title={drawerTitle}
      titleAccessory={(activity?.edition ?? 1) > 1 ? <span className="activity-edition-label">{t("activity.edition", { count: activity?.edition })}</span> : undefined}
      titleLeading={showLeading ? <span className={tabletop ? "landlord-drawer-title" : theme === "record-shop" ? "record-shop-drawer-title" : "configured-activity-header-title"} aria-hidden="true"><ActivityTitle activity={activity} title={drawerTitle} /></span> : undefined}
      headerAction={activity || isVip ? <>
        <OverlayIconButton icon="share" className="game-activity-share" aria-label={t(tabletop ? "landlord.shareActivity" : "square.share")} onClick={share} />
        {tabletop && <div ref={setGameHeader} className="game-room-header-slot" />}
      </> : undefined}>
      {renderActivity()}
    </SideDrawer>
    <ChatTargetPicker open={shareActivity !== null} title={t(tabletop ? "landlord.shareActivity" : "square.shareToChat")}
      targets={shareChats.map(chat => {
        const peer = chat.members.find(member => member.user_id !== session?.user.user_id) || chat.members[0];
        return { id: chat.chat_id, title: chat.title || peer?.name || t("nav.chats"), preview: chat.last_message?.content || "",
          avatarUri: chat.group ? undefined : peer?.avatar_uri,
          groupMembers: chat.group ? chat.members.map(member => ({ name: member.name, uri: member.avatar_uri, cacheKey: member.avatar_cache_key })) : undefined };
      })} loading={shareLoading} busy={sharingId !== null} busyTargetId={sharingId} emptyTitle={t("square.noChatsToShare")}
      onClose={() => { if (sharingId === null) setShareActivity(null); }} onSubmit={sendShare} />
  </>;
}
