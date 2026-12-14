import type { ResearchMeeting } from "./researchCalendar";

export function meetingHistory(
  meetings: ResearchMeeting[], members: { id: number; name: string }[], keyword: string, now: number,
) {
  const names = new Map(members.map(person => [person.id, person.name]));
  const terms = keyword.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const ongoing: ResearchMeeting[] = [], past: ResearchMeeting[] = [], unresolved: ResearchMeeting[] = [];
  for (const item of meetings) {
    if (terms.length) {
      const index = [item.title, item.location, ...item.members.map(id => names.get(id))].join(" ").toLocaleLowerCase();
      if (!terms.every(term => index.includes(term))) continue;
    }
    if (!item.invitation_id) unresolved.push(item);
    else if (Date.parse(item.end) <= now) past.push(item);
    else ongoing.push(item);
  }
  ongoing.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  past.sort((a, b) => Date.parse(b.start) - Date.parse(a.start));
  return { ongoing, past, unresolved };
}
