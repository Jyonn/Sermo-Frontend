import { useEffect, useState, type ComponentType } from "react";
import { useI18n } from "../lib/language";
import { ActivityLoadingState } from "./ActivityLoadingState";
import { FeedbackState } from "./FeedbackState";

export function activityModule<Props extends object>(load: () => Promise<ComponentType<Props>>) {
  let component: ComponentType<Props> | undefined;
  let pending: Promise<ComponentType<Props>> | undefined;
  const preload = () => pending ??= load().then(result => component = result).catch(error => {
    pending = undefined;
    throw error;
  });

  function Page(props: Props) {
    const { t } = useI18n();
    const [ready, setReady] = useState(() => component);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
      let active = true;
      void preload().then(result => { if (active) setReady(() => result); })
        .catch(() => { if (active) setFailed(true); });
      return () => { active = false; };
    }, [attempt]);

    if (ready) {
      const View = ready;
      return <View {...props} />;
    }
    return failed ? <FeedbackState tone="error" title={t("square.activitiesLoadFailed")}
      action={<button className="secondary-button" type="button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>{t("common.retry")}</button>} />
      : <ActivityLoadingState />;
  }
  return Object.assign(Page, { preload });
}
