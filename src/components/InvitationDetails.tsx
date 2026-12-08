import { useId, useState } from "react";
import type { ChronelleChatInvitation, InvitationPerson } from "../lib/chronelleProfile";
import { invitationDateRange, invitationDayLabel } from "../lib/invitationDate";
import { useI18n } from "../lib/language";
import { calendarTimezone, eventDateRange } from "../lib/researchChronelle";
import { meetingLocalTime } from "../lib/researchMeetingTime";
import { RequestIcon } from "./ChatRequestCard";
import { MemberAvatarStack } from "./MemberAvatarStack";
import { PlainAvatar } from "./UserAvatar";

export function useInvitationDate() {
  const { t, language } = useI18n();
  const relative = (key: "today" | "tomorrow" | "thisWeek", weekday = "") => t(`chat.request.date.${key}`, { weekday });
  return {
    schedule(value: Pick<ChronelleChatInvitation, "start" | "end" | "all_day"> & { timezone?: string }) {
      const zone = calendarTimezone(value.timezone);
      const range = invitationDateRange(value, language, zone, relative);
      if (!range) return null;
      const exact = eventDateRange({ ...value, all_day: Boolean(value.all_day) }, language, zone);
      return <time dateTime={value.start} title={exact}>{range}</time>;
    },
    deadline(value: number) {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const day = meetingLocalTime(new Date(value * 1000).toISOString(), zone).slice(0, 10);
      const today = meetingLocalTime(new Date().toISOString(), zone).slice(0, 10);
      return invitationDayLabel(day, language, today, relative);
    },
  };
}

function Participant({ person }: { person: InvitationPerson }) {
  return <span className="invitation-person">
    <PlainAvatar className="invitation-person-avatar" name={person.name} uri={person.avatar_uri} cacheKey={person.avatar_cache_key} />
    <span>{person.name}</span>
  </span>;
}

export function InvitationPeople({ inviter, attendees }: { inviter?: InvitationPerson; attendees?: InvitationPerson[] }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  if (!inviter && !attendees) return null;
  return <div className="invitation-people">
    {inviter ? <div className="invitation-people-row">
      <span className="invitation-people-label">{t("chat.request.inviter")}</span>
      <Participant person={inviter} />
    </div> : null}
    {attendees ? <div className="invitation-people-row">
      <span className="invitation-people-label">{t("chat.request.attending")}</span>
      {attendees.length ? <div className="invitation-attendees">
        <MemberAvatarStack
          members={attendees.map(person => ({ id: person.user_id, name: person.name, uri: person.avatar_uri, cacheKey: person.avatar_cache_key }))}
          label={t("chat.request.attendeeCount", { count: attendees.length })}
          onClick={() => setExpanded(value => !value)}
          expanded={expanded}
          controls={id}
          size={26}
          limit={3}
        />
        <ul id={id} hidden={!expanded} className="invitation-attendee-list">
          {attendees.map(person => <li key={person.user_id}><Participant person={person} /></li>)}
        </ul>
      </div> : <span className="invitation-no-attendees">{t("chat.request.noAttendees")}</span>}
    </div> : null}
  </div>;
}

export function InvitationOverview({ schedule, status }: { schedule: ChronelleChatInvitation; status: string }) {
  const date = useInvitationDate();
  const zone = calendarTimezone(schedule.timezone);
  return <div className="chronelle-chat-invite-overview">
    <strong>{schedule.title}</strong>
    <span className="chronelle-chat-invite-line">
      <RequestIcon name="calendar_today" />
      <span>{date.schedule(schedule)}{!schedule.all_day && zone !== Intl.DateTimeFormat().resolvedOptions().timeZone ? <small> · {zone}</small> : null}</span>
    </span>
    <small role="status">{status}</small>
  </div>;
}
