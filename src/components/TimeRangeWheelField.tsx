import { useState } from "react";
import { useI18n } from "../lib/language";
import { DurationWheel } from "./DurationPickerField";
import { SettingsDialog } from "./SettingsDialog";
import "./TimeRangeWheelField.css";

const hours = Array.from({ length: 24 }, (_, hour) => hour);
const minutes = Array.from({ length: 12 }, (_, step) => step * 5);
const clockPart = (part: number) => String(part).padStart(2, "0");
type Endpoint = "start" | "end";
type ClockPart = "hour" | "minute";
type TimeRange = { start: string; end: string };

export function TimeRangeWheelField({ value, disabled = false, onChange }: {
  value: TimeRange;
  disabled?: boolean;
  onChange: (range: TimeRange) => void;
}) {
  const { t } = useI18n();
  const [active, setActive] = useState<Endpoint | null>(null);
  const [draft, setDraft] = useState(value);
  const labels = { start: t("research.calendarUI.startTime"), end: t("research.calendarUI.endTime") };
  const [hour, minute] = draft[active ?? "start"].split(":").map(Number);

  function change(part: ClockPart, value: number) {
    if (!active) return;
    setDraft(current => {
      const [hour, minute] = current[active].split(":");
      const next = clockPart(value);
      return { ...current, [active]: part === "hour" ? `${next}:${minute}` : `${hour}:${next}` };
    });
  }

  return <div className="time-range-wheel-field">
    <div className="time-range-wheel-endpoints">
      {(["start", "end"] as const).map(endpoint => (
        <button type="button" className="time-range-wheel-endpoint" key={endpoint}
          disabled={disabled} aria-haspopup="dialog"
          onClick={() => { setDraft(value); setActive(endpoint); }}>
          <span>{labels[endpoint]}</span>
          <strong>{value[endpoint]}</strong>
          <span className="material-symbols-outlined" aria-hidden="true">schedule</span>
        </button>
      ))}
    </div>
    <SettingsDialog open={active !== null && !disabled} title={t("chronelle.friendInvite.timePicker")} onClose={() => setActive(null)}>
      <div className="time-range-wheel-editor">
        <div className="time-range-wheel-endpoints">
          {(["start", "end"] as const).map(endpoint => (
            <button type="button" className="time-range-wheel-endpoint" key={endpoint}
              aria-pressed={endpoint === active} onClick={() => setActive(endpoint)}>
              <span>{labels[endpoint]}</span>
              <strong>{draft[endpoint]}</strong>
            </button>
          ))}
        </div>
        <div className="duration-picker-wheels" key={active}>
          <DurationWheel label={t("researchFlow.hourShort")} values={hours} value={hour} onChange={value => change("hour", value)} />
          <DurationWheel label={t("researchFlow.minuteShort")} values={minutes} value={minute} onChange={value => change("minute", value)} />
        </div>
        <button type="button" className="button time-range-wheel-done" onClick={() => { onChange(draft); setActive(null); }}>
          {t("common.done")}
        </button>
      </div>
    </SettingsDialog>
  </div>;
}
