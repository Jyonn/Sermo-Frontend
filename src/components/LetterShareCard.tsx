import { lazy, Suspense, useRef, useState } from "react";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/language";
import { letterArt, letterUrl } from "../lib/annualRecap";
import { SideDrawer } from "./SideDrawer";
import { ContentLoader } from "./BoundaryState";
import "./LetterShareCard.css";

const Reader = lazy(() => import("./AnnualRecap").then(m => ({ default: m.AnnualRecap })));

export function SharedLetterDrawer({ token, onClose }: { token: string; onClose: () => void }) {
  const { t } = useI18n();
  const { session } = useAuth();
  const close = useRef<(() => void) | null>(null);
  if (!session) return null;
  const scope = `${session.user.space_id}:${session.user.user_id}`;
  return <SideDrawer className="annual-recap-drawer" fullViewport fullscreen headerless
    floatingBack={false} trapFocus historyKey="letter-page" requireOpen open title={t("recap.title")}
    closeRequestRef={close} onClose={onClose}>
    <Suspense fallback={<ContentLoader variant="compact" label={t("common.loading")} />}>
      <Reader key={scope + token} scope={scope} token={token} name="" onClose={() => close.current?.()} />
    </Suspense>
  </SideDrawer>;
}

export function LetterShareCard({ token }: { token: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return <>
    <a className="letter-postcard" href={letterUrl(token, window.location.origin)} onClick={e => {
      e.stopPropagation();
      if (!e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); setOpen(true); }
    }}>
      <span className="letter-postmark"><img src={letterArt[0]} loading="lazy" alt="" /></span>
      <span><small>Frienden · 2026</small><strong>{t("recap.title")}</strong>
        <span>{t("letter.readPage")} ↗</span></span>
    </a>
    {open && <SharedLetterDrawer token={token} onClose={() => setOpen(false)} />}
  </>;
}
