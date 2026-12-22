export const ROOM_VOICE_COMMON = ['hello', 'wait', 'good_play', 'close', 'thanks', 'next_round'] as const;
// Public compliments only: never use presets to reveal a hidden hand, a discard suggestion,
// a secret answer, or a teammate's strategy.
export const GAME_VOICE_PRESETS = {
  landlord: ['landlord_rocket', 'landlord_good_play', 'landlord_take_your_time', 'landlord_close'],
  shuangkou: ['shuangkou_teamwork', 'shuangkou_good_combo', 'shuangkou_take_your_time', 'shuangkou_close'],
  mahjong: ['mahjong_good_tile', 'mahjong_good_call', 'mahjong_take_your_time', 'mahjong_close'],
  relay: ['relay_good_chain', 'relay_good_color', 'relay_take_your_time', 'relay_close'],
  holdem: ['holdem_good_hand', 'holdem_nice_read', 'holdem_take_your_time', 'holdem_close'],
  duel: ['duel_close_guess', 'duel_good_deduction', 'duel_take_your_time', 'duel_rematch'],
} as const;
type GameVoiceGame = keyof typeof GAME_VOICE_PRESETS;
export const ROOM_VOICE_PHRASES = [...ROOM_VOICE_COMMON, 'good_hand', 'your_call', 'your_turn', 'your_guess',
  'hurry', 'well_played', 'my_bad', ...Object.values(GAME_VOICE_PRESETS).flat()] as const;
export type RoomVoicePhrase = typeof ROOM_VOICE_PHRASES[number];
export function gameVoicePresets(game: GameVoiceGame): readonly RoomVoicePhrase[] {
  return [...GAME_VOICE_PRESETS[game], 'hello', 'wait', 'thanks', 'next_round'];
}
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
