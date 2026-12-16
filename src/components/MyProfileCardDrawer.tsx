import { useEffect, useState } from "react";
import { useI18n } from "../lib/language";
import { SideDrawer } from "./SideDrawer";
import { UserProfilePanel, type UserProfileSeed } from "./UserProfilePanel";

export function MyProfileCardDrawer({ open, onClose, onRouteOpen, user, directPeer }: {
  open: boolean;
  onClose: () => void;
  onRouteOpen?: () => void;
  user: UserProfileSeed;
  directPeer?: { userId: number; name: string };
}) {
  const { t } = useI18n();
  const [audience, setAudience] = useState<"friend" | "stranger">("friend");
  const [confirmedFriendId, setConfirmedFriendId] = useState<number>();
  useEffect(() => {
    setConfirmedFriendId(undefined);
    setAudience("friend");
  }, [open, user.user_id, directPeer?.userId]);
  const name = directPeer && confirmedFriendId === directPeer.userId ? directPeer.name : undefined;
  // Only the nickname may shrink, regardless of its position in the translation.
  const [prefix, suffix] = t("profile.namedFriendView", { name: "\uFFFC" }).split("\uFFFC");
  return <><SideDrawer headerless historyKey="my-profile-card" onRouteOpen={onRouteOpen} open={open} onClose={onClose} title={t("profile.myCard")} floatingAccessory={
    <div className="profile-audience-switch" role="group" aria-label={t("profile.cardAudience")}>
      <button type="button" aria-pressed={audience === "friend"} title={name && t("profile.namedFriendView", { name })} onClick={() => setAudience("friend")}>
        {name ? <>{prefix}<bdi>{name}</bdi>{suffix}</> : t("profile.friendView")}
      </button>
      <button type="button" aria-pressed={audience === "stranger"} onClick={() => setAudience("stranger")}>{t("profile.strangerView")}</button>
    </div>
  }>
    {open ? <UserProfilePanel userId={user.user_id} initialUser={user} previewAudience={audience}
      previewFriendId={audience === "friend" ? directPeer?.userId : undefined}
      onPreviewFriendChange={setConfirmedFriendId} /> : null}
  </SideDrawer>
  </>;
}
