import { GrowthLevelBadge } from "./GrowthLevelBadge";
import { AccountRoleBadge } from "./AccountRoleBadge";
import { PlainAvatar } from "./UserAvatar";
import type { UserDTO } from "../types";
import { useI18n } from "../lib/language";
import "./FounderMedals.css";
import { GrowthHonor } from "./GrowthHonor";
import { ExplorerProfileScene } from "./ExplorerProfileScene";
import { AnnualMedal } from "./AnnualMedal";
import { MusicProfileScene } from "./MusicProfileScene";
import { isMusicProfileCard } from "../lib/musicProfileCards";

interface UserProfileCardProps {
  profileTheme?: UserDTO["profile_card_theme"];
  avatarLabel?: string;
  avatarUri?: string;
  growthLevel?: number;
  growthLevelName?: string;
  founderMedalYears?: number[];
  explorerBadgeYears?: number[];
  growthHonor?: UserDTO["growth_honor"];
  isOnline?: boolean;
  isBusy?: boolean;
  isPermanentVip?: boolean;
  name: string;
  official?: boolean;
  operator?: boolean;
  onAvatarClick?: () => void;
  permanentVipLabel?: string;
  presence: string;
  relationshipLabel?: string;
  signature?: string;
}

export function UserProfileCard({
  profileTheme,
  avatarLabel,
  avatarUri,
  growthLevel,
  growthLevelName,
  founderMedalYears,
  explorerBadgeYears,
  growthHonor,
  isOnline,
  isBusy,
  isPermanentVip,
  name,
  official,
  operator,
  onAvatarClick,
  permanentVipLabel,
  presence,
  relationshipLabel,
  signature,
}: UserProfileCardProps) {
  const { t } = useI18n();
  const signatureText = signature?.trim();
  return (
    <section className="user-profile-social-card">
      <div className="user-profile-cover" aria-hidden="true">
        {profileTheme === "explorer-romance" ? <ExplorerProfileScene /> : null}
        {isMusicProfileCard(profileTheme) ? <MusicProfileScene key={profileTheme} theme={profileTheme} /> : null}
      </div>
      <div className="user-profile-identity">
        <button
          aria-disabled={!onAvatarClick}
          aria-label={avatarLabel ?? name}
          className="user-profile-avatar-wrap"
          disabled={!avatarUri}
          onClick={onAvatarClick}
          tabIndex={onAvatarClick ? undefined : -1}
          type="button"
        >
          <PlainAvatar
            className={`user-profile-avatar${isOnline ? " status-online" : ""}`}
            name={name}
            uri={avatarUri}
          />
        </button>
        <div className="user-profile-copy">
          <div className="user-profile-name-row">
            <h2>{name}</h2>
            {official ? <AccountRoleBadge kind="official" /> : null}
            {operator ? <AccountRoleBadge kind="operator" /> : null}
          </div>
          <p className={isBusy ? "presence-status-busy" : isOnline ? "is-online" : ""}>{presence}</p>
        </div>
      </div>
      {signatureText ? (
        <blockquote className="user-profile-signature" dir="auto">
          <span className="user-profile-signature-mark" aria-hidden="true">“</span>
          <p>{signatureText}</p>
        </blockquote>
      ) : null}
      <div className="user-profile-facts">
        {!official && growthLevel ? <GrowthLevelBadge level={growthLevel} name={growthLevelName} /> : null}
        {isPermanentVip && permanentVipLabel ? <span className="is-vip">{permanentVipLabel}</span> : null}
        {relationshipLabel ? <span className="is-relationship">{relationshipLabel}</span> : null}
      </div>
      {growthHonor || founderMedalYears?.length || explorerBadgeYears?.length ? <div className="user-profile-awards">
        {explorerBadgeYears?.filter((year) => year === 2026).map((year) => <AnnualMedal kind="explorer" year={year} name={t("explorer.reward.5")} key={year} />)}
        {founderMedalYears?.map(year => <AnnualMedal kind="founder" year={year} name={t("profile.founderMedalName")} label={t("profile.founderMedal", { year })} key={year} />)}
        {growthHonor ? <GrowthHonor honor={growthHonor} /> : null}
      </div> : null}
    </section>
  );
}
