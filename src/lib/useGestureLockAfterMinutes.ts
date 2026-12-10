import { useCallback, useSyncExternalStore } from "react";
import type { GestureLockPreferenceDTO } from "../types";
import { getGestureLockAfterMinutes, subscribeDeviceGestureLockAfterMinutes } from "./gestureLock";

export function useGestureLockAfterMinutes(scope: string | null, preference: GestureLockPreferenceDTO | null) {
  const subscribe = useCallback((update: () => void) => subscribeDeviceGestureLockAfterMinutes(scope, update), [scope]);
  const read = () => getGestureLockAfterMinutes(scope, preference);
  return useSyncExternalStore(subscribe, read, read);
}
