export const ROOM_VOICE_COMMON = ['hello', 'wait', 'good_play', 'close', 'thanks', 'next_round'] as const;
export const ROOM_VOICE_PHRASES = [...ROOM_VOICE_COMMON, 'good_hand', 'your_call', 'your_turn', 'your_guess',
  'hurry', 'well_played', 'my_bad'] as const;
export type RoomVoicePhrase = typeof ROOM_VOICE_PHRASES[number];
export const ROOM_REACTIONS = ['egg', 'applause', 'tea'] as const;
export type RoomReaction = typeof ROOM_REACTIONS[number];

interface RoomEvent {
  id: number;
  user_id: number;
  sent_at: number;
}

export type RoomVoiceMessage = RoomEvent & {phrase: RoomVoicePhrase};
export type RoomReactionMessage = RoomEvent & {reaction: RoomReaction; target_user_id: number};
export type RoomMessageContent = {phrase: RoomVoicePhrase} | {reaction: RoomReaction; target_user_id: number};

export interface RoomVoiceSnapshot {
  enabled: boolean;
  now: number;
  messages: (RoomVoiceMessage | RoomReactionMessage)[];
}
