import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { letterUrl } from "../lib/annualRecap";
import { useI18n } from "../lib/language";
import { showToast } from "../lib/toast";
import { ChatTargetPicker, type ChatTargetPickerItem } from "./ChatTargetPicker";

export function LetterRecipientPicker({ scope, page, onClose }: {
  scope: string; page: string; onClose: () => void;
}) {
  const { t } = useI18n();
  const [targets, setTargets] = useState<ChatTargetPickerItem[]>();
  const [busy, setBusy] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const requests = useRef(new Map<number, { link: string; id: string }>());
  const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    void api.getFriends(controller.signal).then(users => {
      if (!controller.signal.aborted) setTargets(users.map(u => ({
        id: u.user_id, title: u.name, preview: u.official ? t("profile.officialAccount") : "",
        avatarUri: u.avatar_uri, avatarCacheKey: u.avatar_cache_key,
      })));
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  async function send([peer]: number[]) {
    if (!peer || lock.current) return;
    lock.current = true;
    setBusy(peer);
    try {
      let item = requests.current.get(peer);
      if (!item) {
        const { key } = await api.shareLetterPage(peer, page, scope);
        item = { link: letterUrl(key, window.location.origin), id: crypto.randomUUID() };
        requests.current.set(peer, item);
      }
      const chat = await api.createDirectChat(peer, scope);
      await api.sendMessage(chat.chat_id, 0, item.link, undefined, item.id, [], undefined, undefined, scope);
      showToast(t("square.sharedTo", {chat: targets?.find(p => p.id === peer)?.title}));
      onClose();
    } catch {
      showToast(t("square.shareFailed"), "error");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }
  return <ChatTargetPicker open fitContent title={t("letter.send")} description={t("letter.private")}
    targets={targets ?? []} loading={!targets && !failed} busy={busy !== null} busyTargetId={busy}
    emptyTitle={t(failed ? "square.shareLoadFailed" : "square.noChatsToShare")}
    onClose={() => { if (!lock.current) onClose(); }} onSubmit={send} />;
}
