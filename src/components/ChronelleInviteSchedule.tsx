import { useState } from "react";
import { useI18n } from "../lib/language";
import { DatePickerField } from "./DatePickerField";
import { TimeRangeWheelField } from "./TimeRangeWheelField";

export function ChronelleInviteSchedule({ start, end, disabled, onChange }: {
  start: string;
  end: string;
  disabled: boolean;
  onChange: (range: { start: string; end: string }) => void;
}) {
  const { t } = useI18n();
  const [startDay, startTime] = start.split("T");
  const [endDay, endTime] = end.split("T");
  const [otherDay, setOtherDay] = useState(startDay !== endDay);

  return <div className="chronelle-friend-invite-when">
    <div className="chronelle-friend-invite-date">
      <DatePickerField label={t("chronelle.friendInvite.date")} required value={startDay} onChange={value => {
        const nextEnd = !otherDay || endDay < value ? `${value}T${endTime}` : end;
        onChange({ start: `${value}T${startTime}`, end: nextEnd });
      }} />
      <button type="button" className="ghost-button" aria-expanded={otherDay} onClick={() => {
        if (otherDay) onChange({ start, end: `${startDay}T${endTime}` });
        setOtherDay(!otherDay);
      }}>{t("chronelle.friendInvite.overnight")}</button>
    </div>
    {otherDay ? <DatePickerField label={t("chronelle.friendInvite.endDate")} required min={startDay}
      value={endDay} onChange={value => onChange({ start, end: `${value}T${endTime}` })} /> : null}
    <TimeRangeWheelField value={{ start: startTime, end: endTime }} disabled={disabled}
      onChange={times => onChange({ start: `${startDay}T${times.start}`, end: `${endDay}T${times.end}` })} />
  </div>;
}
