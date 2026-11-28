import { useMemo, useState } from "react";
import { useI18n } from "../lib/language";
import { meetingRangeFromLocalTimes, shiftMeetingDay } from "../lib/researchMeetingTime";
import { DatePickerField } from "./DatePickerField";
import { DurationWheel } from "./DurationPickerField";
import { SettingsDialog } from "./SettingsDialog";
import "./ChronelleInviteSchedule.css";

type LocalRange = { start: string; end: string };
type Endpoint = keyof LocalRange;
const endpoints = ["start", "end"] as const;
const dateOffsets = Array.from({ length: 63 }, (_, index) => index - 31);
const hours = Array.from({ length: 24 }, (_, hour) => hour);
const minutes = Array.from({ length: 12 }, (_, step) => step * 5);
const clockPart = (value: number) => String(value).padStart(2, "0");
const dateAtNoon = (day: string) => new Date(`${day}T12:00Z`);

export function ChronelleInviteSchedule({ value, timezone, disabled, onChange }: {
  value: LocalRange;
  timezone: string;
  disabled: boolean;
  onChange: (range: LocalRange) => void;
}) {
  const { t, language } = useI18n();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Endpoint>("start");
  const [draft, setDraft] = useState(value);
  const [anchor, setAnchor] = useState(value.start.slice(0, 10));
  const [error, setError] = useState(false);
  const labels = { start: t("research.calendarUI.startTime"), end: t("research.calendarUI.endTime") };
  const [startDay, startTime] = value.start.split("T");
  const [endDay, endTime] = value.end.split("T");
  const [currentDay, currentTime] = draft[active].split("T");
  const [hour, minute] = currentTime.split(":").map(Number);
  const year = startDay.slice(0, 4) === endDay.slice(0, 4) ? undefined : "numeric";
  const dateText = useMemo(() => new Intl.DateTimeFormat(language, {
    month: "numeric", day: "numeric", year, timeZone: "UTC",
  }), [language, year]);
  const formatDate = (day: string) => dateText.format(dateAtNoon(day));
  const days = useMemo(() => dateOffsets.map(offset => shiftMeetingDay(anchor, offset)), [anchor]);
  const summary = `${formatDate(startDay)} ${startTime} – ${startDay === endDay ? "" : `${formatDate(endDay)} `}${endTime}`;

  function edit(endpoint: Endpoint) {
    setActive(endpoint);
    setAnchor(draft[endpoint].slice(0, 10));
  }

  function change(part: "day" | "hour" | "minute", next: string) {
    setDraft(current => {
      const [date, time] = current[active].split("T");
      const [currentHour, currentMinute] = time.split(":");
      if (part === "day") return { ...current, [active]: `${next}T${time}` };
      const timeValue = part === "hour" ? `${next}:${currentMinute}` : `${currentHour}:${next}`;
      return { ...current, [active]: `${date}T${timeValue}` };
    });
    setError(false);
  }

  function done() {
    try {
      meetingRangeFromLocalTimes(draft, timezone);
    } catch {
      setError(true);
      return;
    }
    onChange(draft);
    setOpen(false);
  }

  return <>
    <button type="button" className="chronelle-invite-schedule-trigger" disabled={disabled}
      aria-haspopup="dialog" aria-expanded={open}
      aria-label={`${t("chronelle.friendInvite.timePicker")} · ${summary}`} title={summary}
      onClick={() => {
        setDraft(value);
        setActive("start");
        setAnchor(startDay);
        setError(false);
        setOpen(true);
      }}>
      <span className="material-symbols-outlined" aria-hidden="true">schedule</span>
      <span>{summary}</span>
      <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
    </button>
    <SettingsDialog open={open && !disabled} title={t("chronelle.friendInvite.timePicker")} onClose={() => setOpen(false)}>
      <div className="chronelle-invite-schedule-editor">
        <div className="chronelle-invite-schedule-endpoints">
          {endpoints.map(endpoint => {
            const [day, time] = draft[endpoint].split("T");
            return <button type="button" key={endpoint} aria-pressed={active === endpoint} onClick={() => edit(endpoint)}>
              <span>{labels[endpoint]}</span>
              <strong>{time}</strong>
              <time dateTime={day}>{formatDate(day)}</time>
            </button>;
          })}
        </div>
        <div className="duration-picker-wheels" key={active}>
          <DurationWheel key={anchor} label={t("chronelle.friendInvite.date")} values={dateOffsets}
            value={days.indexOf(currentDay) - 31} format={offset => formatDate(days[offset + 31])}
            onChange={offset => change("day", days[offset + 31])} />
          <DurationWheel label={t("researchFlow.hourShort")} values={hours} value={hour} onChange={value => change("hour", clockPart(value))} />
          <DurationWheel label={t("researchFlow.minuteShort")} values={minutes} value={minute} onChange={value => change("minute", clockPart(value))} />
        </div>
        <DatePickerField label={t("chronelle.friendInvite.jumpDate")} required value={currentDay} onChange={day => {
          setAnchor(day);
          change("day", day);
        }} />
        {error ? <p className="chronelle-friend-invite-error" role="alert">{t("chronelle.friendInvite.invalidTime")}</p> : null}
        <button type="button" className="button chronelle-invite-schedule-done" onClick={done}>{t("common.done")}</button>
      </div>
    </SettingsDialog>
  </>;
}
