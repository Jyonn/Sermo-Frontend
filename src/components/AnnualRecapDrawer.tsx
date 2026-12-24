import { lazy, Suspense, useRef } from "react";
import { useI18n } from "../lib/language";
import { ContentLoader } from "./BoundaryState";
import { SideDrawer } from "./SideDrawer";

const Reader = lazy(() => import("./AnnualRecap").then(m => ({default: m.AnnualRecap})));

export function AnnualRecapDrawer({scope, name, spaceName, open, onRouteOpen, onClose}: {
  scope: string; name: string; spaceName?: string; open: boolean; onRouteOpen?: () => void; onClose: () => void;
}) {
  const {t} = useI18n();
  const close = useRef<(() => void) | null>(null);
  return <SideDrawer className="annual-recap-drawer" fullViewport fullscreen headerless
    floatingBack={false} trapFocus historyKey="annual-recap" open={open} title={t("recap.title")}
    closeRequestRef={close} onRouteOpen={onRouteOpen} onClose={onClose}>
    {open && <Suspense fallback={<div className="annual-recap-chunk-wait"><ContentLoader variant="compact" label={t("common.loading")} /></div>}>
      <Reader key={scope} scope={scope} name={name} spaceName={spaceName} onClose={() => close.current?.()} />
    </Suspense>}
  </SideDrawer>;
}
