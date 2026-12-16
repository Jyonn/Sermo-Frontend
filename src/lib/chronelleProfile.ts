import { normalizeAgenda } from "./chronelleAgenda.ts";

export interface ChronelleProfileDTO {
  preview_friend_id?: number;
  status: "active" | "hidden";
  events: unknown[];
  availability: "known" | "unknown";
}

export function profileCalendarParams(start: Date, end: Date, audience?: "friend" | "stranger", friendId?: number) {
  const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
  if (audience) params.set("audience", audience);
  if (audience === "friend" && friendId && Number.isSafeInteger(friendId) && friendId > 0) {
    params.set("preview_friend_id", String(friendId));
  }
  return params;
}

export interface ChronelleFriendInviteOptions {
  available: boolean;
  context: string;
  groups: { id: number; name: string }[];
}

export interface ChronelleFriendInviteDraft {
  context: string;
  command_id: string;
  title: string;
  start: string;
  end: string;
  timezone: string;
  group_id: number;
  location: string;
  description: string;
}

export interface ChronelleChatInvitation {
  title: string;
  start: string;
  end: string;
  timezone: string;
  all_day?: boolean;
  status: string;
  response_to?: number;
  open_signup?: boolean;
}

export interface ChronelleOpenInvitationDetails extends ChronelleChatInvitation {
  chat_id: number;
  can_join: boolean;
  binding_required?: boolean;
  joined?: boolean;
  organizer?: boolean;
  proposal_version?: number;
  groups?: ChronelleFriendInviteOptions["groups"];
  location?: string | null;
  description?: string | null;
  inviter?: InvitationPerson;
  attendees?: InvitationPerson[];
}

export interface InvitationPerson {
  user_id: number;
  name: string;
  avatar_uri?: string | null;
  avatar_cache_key?: string;
}
export interface ChronelleOpenInvitationSignup {
  proposal_version: number;
  group_id: number;
  request_key: string;
}

export interface ChronelleChatInvitationDetails extends ChronelleChatInvitation {
  can_respond: boolean;
  proposal_version: number;
  location?: string | null;
  description?: string | null;
  groups?: ChronelleFriendInviteOptions["groups"];
}

export interface ChronelleChatInvitationResponse {
  action: "accept" | "decline";
  proposal_version: number;
  request_key: string;
  group_id?: number;
}

// Header and profile must interpret the same server-side visibility projection.
export function profileAgenda(result: ChronelleProfileDTO) {
  const hidden = result.status === "hidden";
  return {
    hidden,
    known: !hidden && result.availability === "known",
    events: hidden ? [] : normalizeAgenda(result.events),
  };
}
