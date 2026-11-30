import type { RefObject } from "react";
import { ActionSheet } from "./ActionSheet";
import { ComposerActionsPopover } from "./ComposerActionsPopover";
import { useI18n } from "../lib/language";
import "./SquareCreationSheet.css";

export type SquareCreationKind = "text" | "photo" | "voice" | "video" | "external";
const items = [
  ["text", "notes", "square.writeText"], ["photo", "image", "square.photo"],
  ["voice", "mic", "square.voice"], ["video", "videocam", "square.video"],
  ["external", "link", "square.shareExternal"],
] as const;

export function SquareCreationSheet({ open, anchor, onClose, onChoose, voiceAllowed, videoAllowed, description, onQuota, editing = false }: {
  open: boolean; anchor?: RefObject<HTMLButtonElement | null>; onClose: () => void;
  onChoose: (kind: SquareCreationKind) => void; voiceAllowed: boolean; videoAllowed: boolean;
  description?: string; onQuota?: () => void; editing?: boolean;
}) {
  const { t } = useI18n();
  const title = t(editing ? "square.addMedia" : "square.creationTitle");
  const actions = items.filter(([key]) => !editing || key !== "text").map(([key, icon, label]) => {
    const locked = key === "voice" && !voiceAllowed ? "square.voiceUnlock"
      : key === "video" && !videoAllowed ? "square.videoUnlock" : null;
    return {
      key, label: t(label), icon: <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>,
      disabled: Boolean(locked), description: locked ? t(locked) : undefined, onSelect: () => onChoose(key),
    };
  });
  const quota = onQuota && <button className="square-creation-quota" onClick={onQuota} type="button">
    <span>{description || t("square.quotaTitle")}</span><span>{t("square.viewQuota")}</span>
    <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
  </button>;

  if (anchor) return <ComposerActionsPopover open={open} anchor={anchor} onClose={onClose} label={title} fitViewport autoFocusFirst={false}
    id="square-creation-popover" className="square-creation-popover">
    {actions.map(action => <button key={action.key} className="square-creation-option" type="button" disabled={action.disabled} onClick={action.onSelect}>
      {action.icon}<span>{action.label}{action.description && <small>{action.description}</small>}</span>
    </button>)}
    {quota}
  </ComposerActionsPopover>;

  return <ActionSheet open={open} onClose={onClose} title={title} headerAccessory={quota} compactHeader actions={actions} />;
}
