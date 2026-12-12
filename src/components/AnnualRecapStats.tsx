import { recapCalendarDay, RECAP_MESSAGE_FORMATS, RECAP_TIME_ZONE, type RecapChatActivity } from "../lib/annualRecap";
import { useI18n } from "../lib/language";

export function RecapRhythm({ activity }: { activity: RecapChatActivity }) {
  const { locale, t } = useI18n();
  const number = new Intl.NumberFormat(locale);
  const days = new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" });
  const date = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: RECAP_TIME_ZONE });
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
  const hour = (value: number) => clock.format(new Date(Date.UTC(2026, 0, 1, value)));
  const { first_day: firstDay, busiest_day: busiest, longest_streak: streak, peak_hour: peak, night_count: nightCount } = activity;
  const count = (value: number) => t("recap.messageCount", { count: number.format(value) });
  const rows = [
    firstDay && { icon: "flag", label: t("recap.firstChatDay"), value: date.format(recapCalendarDay(firstDay)) },
    busiest && { icon: "calendar_today", label: t("recap.busiestDay"), value: date.format(recapCalendarDay(busiest.date)), detail: count(busiest.count) },
    peak && { icon: "schedule", label: t("recap.peakHour"), value: `${hour(peak.hour)}–${hour(peak.hour + 1)}`, detail: count(peak.count) },
    { icon: "dark_mode", label: t("recap.nightMessages"), value: count(nightCount), detail: `${hour(0)}–${hour(6)}` },
  ];

  return <>
    {streak && <dl className="annual-recap-streak">
      <div>
        <dt>{t("recap.longestStreak")}</dt>
        <dd>{days.format(streak.days)}</dd>
        <dd className="annual-recap-streak-dates">
          {streak.start === streak.end
            ? date.format(recapCalendarDay(streak.start))
            : `${date.format(recapCalendarDay(streak.start))} – ${date.format(recapCalendarDay(streak.end))}`}
        </dd>
      </div>
    </dl>}
    <dl className="annual-recap-rhythm">
      {rows.map(row => row && <div key={row.icon}>
        <dt><span className="material-symbols-outlined" aria-hidden="true">{row.icon}</span>{row.label}</dt>
        <dd>{row.value}{row.detail && <small>{row.detail}</small>}</dd>
      </div>)}
    </dl>
    <small className="annual-recap-stat-note">{t("recap.statsTimezone")}</small>
  </>;
}

export function RecapFormats({ activity }: { activity: RecapChatActivity }) {
  const { locale, t } = useI18n();
  const number = new Intl.NumberFormat(locale);
  const formats = [...RECAP_MESSAGE_FORMATS].sort((a, b) => activity.formats[b] - activity.formats[a]);
  const max = Math.max(1, activity.formats[formats[0]]);

  return <>
    <dl className="annual-recap-totals">
      <div><dt>{t("recap.directMessages")}</dt><dd>{number.format(activity.direct_count)}</dd></div>
      <div><dt>{t("recap.groupMessages")}</dt><dd>{number.format(activity.group_count)}</dd></div>
    </dl>
    <figure className="annual-recap-formats">
      <figcaption>{t("recap.byFormat")}</figcaption>
      <dl>
        {formats.map(format => <div key={format}>
          <dt>{t(`recap.format.${format}`)}</dt>
          <dd>
            <span className="annual-recap-format-bar" aria-hidden="true">
              <span style={{ inlineSize: `${activity.formats[format] / max * 100}%` }} />
            </span>
            <strong>{number.format(activity.formats[format])}</strong>
          </dd>
        </div>)}
      </dl>
    </figure>
  </>;
}
