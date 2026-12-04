import { useEffect, useRef, useState } from "react";
import type { UserMeDTO } from "../types";
import { api } from "../lib/api";
import { homeCityLabel, type HomeCity } from "../lib/cityWeather";
import { useI18n } from "../lib/language";
import { SettingsDialog } from "./SettingsDialog";
import "./HomeCityDialog.css";

function getCoordinates(): Promise<GeolocationCoordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve(coords), reject, {
      enableHighAccuracy: false, maximumAge: 60_000, timeout: 10_000,
    });
  });
}

export async function locateCurrentCity(signal?: AbortSignal) {
  const coords = await getCoordinates();
  signal?.throwIfAborted();
  return api.locateHomeCity(Math.round(coords.latitude * 1000) / 1000, Math.round(coords.longitude * 1000) / 1000, signal);
}

type HomeCityDialogProps = {
  city?: HomeCity | null;
  onClose: () => void;
} & (
  { onSave: (next: UserMeDTO) => void; forWeather: boolean; willResetWeather: boolean; onPick?: never }
  | { onPick: (city: HomeCity) => Promise<void>; title: string; description: string }
);

export function HomeCityDialog(props: HomeCityDialogProps) {
  const { city, onClose } = props;
  const { t, language } = useI18n();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ query: string; places: HomeCity[] }>();
  const [selected, setSelected] = useState(city ?? null);
  const [status, setStatus] = useState<"idle" | "locating" | "saving">("idle");
  const [error, setError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const term = query.trim();
  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const places = await api.findHomeCities(term, controller.signal);
        if (!controller.signal.aborted) setResults({ query: term, places });
      } catch {
        if (!controller.signal.aborted) {
          setError(t("weather.searchFailed"));
          setResults({ query: term, places: [] });
        }
      }
    }, 170);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [t, term]);

  const locate = async () => {
    const signal = lifetime.current?.signal;
    setError("");
    setStatus("locating");
    try {
      const place = await locateCurrentCity(signal);
      if (signal?.aborted) return;
      if (!place) {
        setError(t("weather.locationNoMatch"));
        return;
      }
      setSelected(place);
      setQuery("");
      setConfirmClear(false);
    } catch {
      if (!signal?.aborted) setError(t("weather.locationFailed"));
    } finally {
      if (!signal?.aborted) setStatus("idle");
    }
  };

  const save = async (clear = false) => {
    if ((!clear && !selected) || status !== "idle") return;
    const signal = lifetime.current?.signal;
    setError("");
    setStatus("saving");
    try {
      if (props.onPick && selected) await props.onPick(selected);
      else if ("onSave" in props) {
        const next = clear ? await api.clearHomeCity() : await api.setHomeCity(selected!.id);
        if (!signal?.aborted) props.onSave(next);
      }
    } catch {
      if (!signal?.aborted) setError(t("weather.saveFailed"));
    } finally {
      if (!signal?.aborted) setStatus("idle");
    }
  };
  const busy = status !== "idle";
  const places = results?.query === term ? results.places : null;
  return (
    <SettingsDialog className="home-city-dialog" open onClose={() => { if (status !== "saving") onClose(); }} title={"title" in props ? props.title : t("weather.myCity")}>
      <div className="home-city-form">
        <p>{"description" in props ? props.description : t(props.forWeather ? "weather.cityRequired" : "weather.cityPrivacy")}</p>
        <button className="button secondary home-city-locate" disabled={busy} onClick={() => void locate()} type="button">
          <span className="material-symbols-outlined" aria-hidden="true">my_location</span>
          {t(status === "locating" ? "weather.locating" : "weather.locate")}
        </button>
        <label className="home-city-search">
          <span>{t("weather.manual")}</span>
          <input autoComplete="off" disabled={busy} maxLength={80} onChange={event => { setError(""); setQuery(event.target.value); }} placeholder={t("weather.searchHint")} type="search" value={query} />
        </label>
        {term.length >= 2 ? (
          <div className="home-city-results" aria-label={t("weather.searchResults")} aria-busy={!places}>
            {places?.length ? places.map(place => (
              <button aria-pressed={selected?.id === place.id} className="home-city-result" disabled={busy} key={place.id} onClick={() => { setSelected(place); setQuery(""); setConfirmClear(false); }} type="button">
                {homeCityLabel(place, language)}
                <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
              </button>
            )) : <small>{t(places ? "weather.searchEmpty" : "weather.searching")}</small>}
          </div>
        ) : null}
        {selected ? <div className="home-city-selection" aria-live="polite"><span className="material-symbols-outlined" aria-hidden="true">location_on</span><strong>{homeCityLabel(selected, language)}</strong></div> : null}
        {error ? <p className="home-city-error" role="alert">{error}</p> : null}
        {confirmClear ? <p role="status">{t("willResetWeather" in props && props.willResetWeather ? "weather.clearResets" : "weather.clearConfirm")}</p> : null}
        <footer>
          {city && !props.onPick ? <button className="button secondary" disabled={busy} onClick={() => confirmClear ? void save(true) : setConfirmClear(true)} type="button">{t(confirmClear ? "weather.confirmClear" : "weather.clearCity")}</button> : null}
          <button className="button primary" disabled={!selected || busy || selected.id === city?.id} onClick={() => void save()} type="button">{t(status === "saving" ? "common.processing" : "common.save")}</button>
        </footer>
      </div>
    </SettingsDialog>
  );
}
