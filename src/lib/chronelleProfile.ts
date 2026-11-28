import { normalizeAgenda } from "./chronelleAgenda.ts";

export interface ChronelleProfileDTO {
  status: "active" | "hidden";
  events: unknown[];
  availability: "known" | "unknown";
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
