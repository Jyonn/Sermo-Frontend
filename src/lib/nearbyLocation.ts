type Position = Pick<GeolocationPosition, "timestamp"> & {
  coords: Pick<GeolocationCoordinates, "latitude" | "longitude" | "accuracy">;
};

export type LocationFix = {
  latitude: number;
  longitude: number;
  kind: "current" | "approximate" | "recent";
  radius: number;
};

const precise = { enableHighAccuracy: true, maximumAge: 30_000, timeout: 5_000 };
const coarse = { enableHighAccuracy: false, maximumAge: 600_000, timeout: 7_000 };

// A city is a search area only. Its representative point must never be offered
// as a person's position or recorded as a footprint.
export function citySearchArea(query: string, cities: (string | number)[][]) {
  const needle = query.trim().toLowerCase();
  const matches = cities.filter(([zh, en]) => needle.startsWith(String(zh)) ||
    needle === String(en).toLowerCase() || needle.startsWith(String(en).toLowerCase() + " "));
  if (matches.length !== 1) return null;
  const [zh, en, latitude, longitude] = matches[0];
  const city = needle === zh || needle === zh + "市" || needle === String(en).toLowerCase();
  return { latitude: Number(latitude), longitude: Number(longitude), radius: 50_000, keyword: city ? "" : query };
}

export function locationFix(position: Position, fallback: boolean, now = Date.now()): LocationFix | null {
  const { latitude, longitude, accuracy } = position.coords;
  const age = now - position.timestamp;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 || age > coarse.maximumAge) return null;
  const recent = age > 60_000;
  const uncertainty = Number.isFinite(accuracy) && accuracy > 0 ? accuracy : 5000;
  return {
    latitude, longitude,
    kind: recent ? "recent" : fallback || uncertainty > 100 ? "approximate" : "current",
    radius: Math.min(50_000, Math.max(5000, Math.ceil(uncertainty / 1000) * 1000)),
  };
}

// A browser can miss its own timeout, e.g. when the page is suspended.
export function locateNearby(geo: Pick<Geolocation, "getCurrentPosition"> | undefined, signal: AbortSignal,
  done: (fix: LocationFix | null) => void) {
  if (signal.aborted) return;
  if (!geo) return done(null);
  function attempt(fallback: boolean) {
    const options = fallback ? coarse : precise;
    let finished = false;
    const stop = () => {
      finished = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
    };
    const finish = (fix: LocationFix | null, denied = false) => {
      if (finished) return;
      stop();
      if (!fix && !denied && !fallback) attempt(true);
      else done(fix);
    };
    const timer = setTimeout(() => finish(null), options.timeout + 500);
    signal.addEventListener("abort", stop, { once: true });
    try {
      geo!.getCurrentPosition(position => finish(locationFix(position, fallback)),
        error => finish(null, error.code === 1), options);
    } catch {
      finish(null);
    }
  }
  attempt(false);
}
