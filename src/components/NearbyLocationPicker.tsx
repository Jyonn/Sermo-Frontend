import { useEffect, useState } from "react";
import { api, ApiError } from "../lib/api";
import { useI18n } from "../lib/language";
import { citySearchArea, locateNearby, type LocationFix } from "../lib/nearbyLocation";
import type { NearbyPlaceDTO, SquareStatementDTO } from "../types";
import { SideDrawer } from "./SideDrawer";

export type SelectedLocation = NonNullable<SquareStatementDTO["location"]>;

type PickerProps = {
  onClose: () => void;
  onSelect: (location: SelectedLocation, fromCurrentPosition: boolean) => void;
  presentation?: "drawer" | "fullscreen-drawer" | "chat-modal";
};

export function NearbyLocationPicker({ open, ...props }: PickerProps & { open: boolean }) {
  return open ? <LocationPickerContent {...props} /> : null;
}

type SearchResult = {
  center: LocationFix | null;
  keyword: string;
  places: NearbyPlaceDTO[];
  byName: boolean;
  failed?: boolean;
};

async function searchByName(keyword: string, signal: AbortSignal) {
  try {
    return (await api.searchNearbySquareLocations(null, keyword, signal)).places;
  } catch (cause) {
    // Older servers require coordinates even for a named place.
    if (!(cause instanceof ApiError) || cause.status !== 400 || signal.aborted) throw cause;
    const { cities } = await import("../lib/placeSearchCities.json");
    const area = citySearchArea(keyword, cities);
    if (!area || signal.aborted) return [];
    return (await api.searchNearbySquareLocations(area, area.keyword, signal)).places;
  }
}

function LocationPickerContent({ onClose, onSelect, presentation = "drawer" }: PickerProps) {
  const { t } = useI18n();
  const [refresh, setRefresh] = useState(0);
  const [fix, setFix] = useState<LocationFix | null>();
  const [origin, setOrigin] = useState<SelectedLocation | null>(null);
  const [query, setQuery] = useState("");
  const [manual, setManual] = useState(false);
  const [result, setResult] = useState<SearchResult>();
  const [city, setCity] = useState("");
  const keyword = query.trim();
  const locating = fix === undefined;
  // Don't reorder a name search under the user's finger when GPS arrives late.
  const center = manual && keyword ? null : fix ?? null;
  const current = result?.center === center && result.keyword === keyword ? result : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    locateNearby(navigator.geolocation, signal, next => {
      setFix(next);
      if (next?.kind === "current") {
        setOrigin({ latitude: next.latitude, longitude: next.longitude, address: "" });
        void api.resolveSquareLocation(next.latitude, next.longitude, signal)
          .then(value => { if (!signal.aborted) setOrigin(value); })
          .catch(() => undefined);
      } else if (!next) {
        void api.getUserMe(signal).then(me => {
          if (!signal.aborted) setCity(me.home_city?.city || me.home_city?.region || "");
        }).catch(() => undefined);
      }
    });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (!center && !keyword) return;
    const controller = new AbortController();
    const { signal } = controller;
    const search = async () => {
      try {
        const nearby = center && await api.searchNearbySquareLocations(center, keyword, signal);
        if (signal.aborted) return;
        const byName = !nearby || Boolean(keyword && !nearby.places.length);
        const places = byName ? await searchByName(keyword, signal) : nearby!.places;
        if (!signal.aborted) setResult({ center, keyword, places, byName });
      } catch {
        if (!signal.aborted) setResult({ center, keyword, places: [], byName: !center, failed: true });
      }
    };
    const timer = window.setTimeout(search, keyword ? 320 : 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [center, keyword]);

  const retry = () => {
    setFix(undefined);
    setOrigin(null);
    setResult(undefined);
    setManual(false);
    setRefresh(value => value + 1);
  };
  const typeQuery = (value: string) => {
    if (!keyword || !value.trim()) setManual(!fix);
    setQuery(value);
  };
  const choose = (place: NearbyPlaceDTO | SelectedLocation) => {
    onSelect({
      latitude: place.latitude,
      longitude: place.longitude,
      address: place.address || ("name" in place ? place.name : ""),
      geocoding_provider: "geocoding_provider" in place ? place.geocoding_provider : "amap",
    }, center?.kind === "current" && !current?.byName);
    onClose();
  };

  const nearby = center && !current?.byName;
  const exact = nearby && center.kind === "current";
  const showOrigin = exact && origin && !keyword;
  const context = !nearby ? t(locating && !keyword ? "square.locating" : "square.placeByName")
    : exact ? t("square.locationDistanceSort")
    : t(center.kind === "recent" ? "square.placeRecent" : "square.placeApproximate", { km: center.radius / 1000 });
  const placeholder = t(center ? "square.locationSearchPlaceholder" : "square.placeQuery");
  const content = <div className="square-location-picker">
    <div className="square-location-search">
      <span className="material-symbols-outlined">search</span>
      <input onChange={event => typeQuery(event.target.value)} aria-label={placeholder} placeholder={placeholder}
        maxLength={80} value={query} enterKeyHint="search" />
      {query && <button aria-label={t("common.clear")} onClick={() => typeQuery("")} type="button">
        <span className="material-symbols-outlined">close</span>
      </button>}
    </div>
    <div className="square-location-context">
      <div><span className="material-symbols-outlined">{nearby ? "near_me" : "search"}</span><span>{context}</span></div>
      <button disabled={locating} onClick={retry} type="button">
        <span className={`material-symbols-outlined${locating ? " is-spinning" : ""}`}>my_location</span>{t("square.locationRefresh")}
      </button>
    </div>
    <div className="square-location-results" aria-live="polite">
      {showOrigin && <button className="square-location-result is-origin" onClick={() => choose(origin)} type="button">
        <span className="square-location-result-mark"><span className="material-symbols-outlined">my_location</span></span>
        <span><strong>{t("square.locationCurrent")}</strong><small>{origin.address || t("square.locationCurrentHint")}</small></span>
      </button>}
      {current?.places.map(place => <button className="square-location-result"
        key={place.id || `${place.longitude},${place.latitude}`} onClick={() => choose(place)} type="button">
        <span className="square-location-result-mark"><span className="material-symbols-outlined">location_on</span></span>
        <span><strong>{place.name}</strong><small>{[place.type, place.business_area, place.address].filter(Boolean).join(" · ")}</small></span>
        {exact && place.distance !== null && <i>{place.distance < 1000 ? `${place.distance} m` : `${(place.distance / 1000).toFixed(1)} km`}</i>}
      </button>)}
      {!center && !keyword && !locating ? <>
        {city && <button type="button" className="square-location-result" onClick={() => typeQuery(city)}>
          <span className="square-location-result-mark"><span className="material-symbols-outlined">search</span></span>
          <span><strong>{city}</strong><small>{t("square.placeSearchCity")}</small></span>
          <span className="material-symbols-outlined">chevron_right</span>
        </button>}
        <div className="square-location-state" role="status">
          <span className="material-symbols-outlined">travel_explore</span>
          <strong>{t("square.locationFailed")}</strong><small>{t("square.placeManualHint")}</small>
        </div>
      </> : !current ? <div className="square-location-state">
        <span className="material-symbols-outlined is-spinning">progress_activity</span>
        <strong>{t(locating && !keyword ? "square.locating" : nearby ? "square.locationSearching" : "square.placeSearching")}</strong>
      </div> : current.failed ? <div className="square-location-state is-error">
        <span className="material-symbols-outlined">error_outline</span>
        <strong>{t("square.locationSearchFailed")}</strong>
      </div> : !current.places.length && !showOrigin && <div className="square-location-state">
        <span className="material-symbols-outlined">search_off</span>
        <strong>{t("square.locationNoResults")}</strong><small>{t(keyword && !current.byName ? "square.locationNoResultsHint" : "square.placeManualHint")}</small>
      </div>}
    </div>
  </div>;
  const header = <header><strong>{t("square.locationPickerTitle")}</strong><button aria-label={t("common.close")} onClick={onClose} type="button"><span className="material-symbols-outlined">close</span></button></header>;
  if (presentation === "chat-modal") return <div className="dialog-backdrop chat-location-picker-layer is-modal" onClick={onClose} role="presentation">
    <section aria-label={t("square.locationPickerTitle")} aria-modal="true" className="chat-location-picker-panel is-modal" onClick={(event) => event.stopPropagation()} role="dialog">
      {header}{content}
    </section>
  </div>;
  return <SideDrawer className="square-location-picker-drawer" fullscreen={presentation === "fullscreen-drawer"} historyKey="nearby-location-picker" onClose={onClose} open title={t("square.locationPickerTitle")}>{content}</SideDrawer>;
}
