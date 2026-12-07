import { useInterfacePreferences, type SquareEntryChannel } from "./interfacePreferences";

export function useSquareEntry() {
  const { preferences, save, loaded } = useInterfacePreferences();
  return [preferences.square_entry ?? null, (channel: SquareEntryChannel) => save({ square_entry: channel }), loaded] as const;
}
