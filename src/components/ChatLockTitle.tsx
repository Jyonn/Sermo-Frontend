import { useContext, useEffect, useRef } from "react";
import { GestureLockAction } from "../lib/auth";
import { useI18n } from "../lib/language";
import { isPageActive, subscribePageActivity } from "../lib/pageActivity";

export function ChatLockTitle() {
  const { t } = useI18n();
  const lock = useContext(GestureLockAction);
  const mouse = useRef(true);
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  function cancel() {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  }

  useEffect(() => {
    if (!lock) return;
    const unsubscribe = subscribePageActivity(cancel);
    const cancelMultiTouch = (event: PointerEvent) => {
      if (!event.isPrimary) cancel();
    };
    window.addEventListener("pointerdown", cancelMultiTouch, true);
    return () => {
      cancel();
      unsubscribe();
      window.removeEventListener("pointerdown", cancelMultiTouch, true);
    };
  }, [lock]);

  if (!lock) return <>{t("chat.title")}</>;
  return (
    <button
      type="button"
      className="chat-lock-title"
      title={t("gesture.shortcut")}
      aria-label={t("gesture.lockChats")}
      onContextMenu={event => event.preventDefault()}
      onClick={event => { if (event.detail === 0) lock(); }}
      onDoubleClick={() => { if (mouse.current) lock(); }}
      onPointerDown={event => {
        cancel();
        mouse.current = event.pointerType === "mouse";
        if (mouse.current || !event.isPrimary || event.button !== 0) return;
        press.current = {
          x: event.clientX,
          y: event.clientY,
          timer: window.setTimeout(() => {
            press.current = null;
            if (isPageActive()) lock();
          }, 550),
        };
      }}
      onPointerMove={event => {
        const start = press.current;
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) cancel();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onLostPointerCapture={cancel}
    >
      {t("chat.title")}
    </button>
  );
}
