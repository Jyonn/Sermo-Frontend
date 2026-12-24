import { ContentLoader } from './BoundaryState';
import { useEffect, useRef, useState } from "react";
import { ApiError } from "../lib/api";
import { homeCityLabel, type ChatWeatherCity, type ChatWeatherReply, type HomeCity } from "../lib/cityWeather";
import { useI18n } from "../lib/language";
import { HomeCityDialog, locateCurrentCity } from "./HomeCityDialog";
import { SettingGroup, SettingRow } from "./SettingRow";
import { SettingsDialog } from "./SettingsDialog";

export function ChatWeatherCityDialog({ report, failed, home, canRequest, save, request, retry, onClose }: {
  report: ChatWeatherCity | null;
  failed?: boolean;
  home?: HomeCity | null;
  canRequest: boolean;
  save: (source: ChatWeatherCity["source"], cityId?: string) => Promise<void>;
  request: () => Promise<void>;
  retry: () => void;
  onClose: () => void;
}) {
  const { t, language } = useI18n();
  const [custom, setCustom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const cityLabel = (city?: HomeCity | null) => city ? homeCityLabel(city, language) : t("weather.unset");
  const select = async (operation: () => Promise<void>) => {
    setBusy(true);
    setError(false);
    try {
      await operation();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (custom) return <HomeCityDialog title={t("weather.chat.custom")} description={t("weather.chat.hint")}
    city={report?.source === "custom" ? report.city : undefined} onClose={() => setCustom(false)} onPick={city => save("custom", city.id)} />;

  return <SettingsDialog open title={t("weather.chat.title")} onClose={() => { if (!busy) onClose(); }}>
    <div className="home-city-form">
      {report ? <>
        <dl className="chat-weather-city-summary">
          <dt>{t("weather.chat.current")}</dt>
          <dd>{cityLabel(report.city)}</dd>
        </dl>
        <SettingGroup>
          <SettingRow title={t("weather.myCity")} description={report.source === "self" ? undefined : cityLabel(home)} disabled={busy || !home}
            onClick={() => void select(() => save("self"))} trailing={report.source === "self" ? <span className="material-symbols-outlined" aria-label={t("weather.chat.current")}>check</span> : undefined} />
          <SettingRow title={t("weather.chat.custom")}
            disabled={busy} onClick={() => setCustom(true)} trailing={report.source === "custom" ? <span className="material-symbols-outlined" aria-label={t("weather.chat.current")}>check</span> : undefined} />
          {report.shared_city ? <SettingRow title={t("weather.chat.sharedCity")} description={report.source === "shared" ? undefined : cityLabel(report.shared_city)} disabled={busy}
            onClick={() => void select(() => save("shared"))} trailing={report.source === "shared" ? <span className="material-symbols-outlined" aria-label={t("weather.chat.current")}>check</span> : undefined} /> : null}
        </SettingGroup>
        {canRequest ? <SettingGroup><SettingRow title={t("weather.chat.askPeer")} icon={<span className="material-symbols-outlined" aria-hidden="true">person_pin_circle</span>}
          disabled={busy || Boolean(report.pending_request_id)} description={report.pending_request_id ? t("weather.chat.pending") : t("weather.chat.requestHint")}
          onClick={() => void select(request)} /></SettingGroup> : null}
      </> : failed ? <><p role="alert">{t("weather.chat.loadFailed")}</p><button className="button secondary" onClick={retry} type="button">{t("common.retry")}</button></> : <ContentLoader label={t('common.loading')} variant="compact" />}
      {error ? <p className="home-city-error" role="alert">{t("weather.chat.actionFailed")}</p> : null}
    </div>
  </SettingsDialog>;
}

export function ChatWeatherResponseDialog({ home, onReply, onClose }: {
  home?: HomeCity | null;
  onReply: (reply: ChatWeatherReply) => Promise<void>;
  onClose: () => void;
}) {
  const { t, language } = useI18n();
  const [selection, setSelection] = useState<{ action: "home" | "location"; city: HomeCity }>();
  const [busy, setBusy] = useState<"locating" | "replying" | null>(null);
  const [error, setError] = useState("");
  const [answered, setAnswered] = useState(false);
  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);

  const locate = async () => {
    setBusy("locating");
    setError("");
    const signal = lifetime.current?.signal;
    try {
      const city = await locateCurrentCity(signal);
      if (signal?.aborted) return;
      if (city) setSelection({ action: "location", city });
      else setError(t("weather.chat.locationUnavailable"));
    } catch {
      if (!signal?.aborted) setError(t("weather.chat.locationUnavailable"));
    } finally {
      if (!signal?.aborted) setBusy(null);
    }
  };

  const reply = async (value: ChatWeatherReply) => {
    setBusy("replying");
    setError("");
    try {
      await onReply(value);
    } catch (cause) {
      const already = cause instanceof ApiError && cause.message === "weather_request_answered";
      const changed = cause instanceof ApiError && cause.message === "weather_city_changed";
      setAnswered(already);
      if (changed) setSelection(undefined);
      setError(t(already ? "weather.chat.answered" : changed ? "weather.chat.cityChanged" : "weather.chat.actionFailed"));
    } finally {
      setBusy(null);
    }
  };

  return <SettingsDialog open title={t("weather.chat.shareTitle")} onClose={() => { if (busy !== "replying") onClose(); }}>
    <div className="home-city-form">
      <p>{t("weather.chat.shareHint")}</p>
      <SettingGroup>
        <SettingRow title={t("weather.myCity")} value={home ? homeCityLabel(home, language) : t("weather.unset")} disabled={!!busy || answered || !home}
          onClick={() => { if (home) setSelection({ action: "home", city: home }); setError(""); }} />
        <SettingRow title={t(busy === "locating" ? "weather.locating" : "weather.locate")} disabled={!!busy || answered}
          onClick={() => void locate()} />
      </SettingGroup>
      {selection ? <div className="home-city-selection" aria-live="polite"><span className="material-symbols-outlined" aria-hidden="true">location_on</span><strong>{homeCityLabel(selection.city, language)}</strong></div> : null}
      {error ? <p className="home-city-error" role="alert">{error}</p> : null}
      <footer>
        <button className="button secondary" type="button" disabled={!!busy || answered} onClick={() => void reply({ action: "decline" })}>{t("weather.chat.decline")}</button>
        <button className="button primary" type="button" disabled={!selection || !!busy || answered} onClick={() => {
          if (selection) void reply({ action: selection.action, city_id: selection.city.id });
        }}>{t("weather.chat.shareTitle")}</button>
      </footer>
    </div>
  </SettingsDialog>;
}
