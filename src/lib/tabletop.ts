import type {RoomVoiceSnapshot} from './gameQuickVoice';
import type {LandlordMember, SeatMove} from './landlord';

export type FourPlayerGame = 'shuangkou' | 'mahjong' | 'relay' | 'holdem';
export type FourPlayerMode = 'classic' | 'firefight' | 'standard' | 'hongzhong' | 'relay' | 'single' | 'holdem';
export const TABLE_ROOM_PARAM = 'table_room';

export function isFourPlayerGame(value: unknown): value is FourPlayerGame {
  return value === 'shuangkou' || value === 'mahjong' || value === 'relay' || value === 'holdem';
}

export function isTabletopGame(value: unknown): boolean {
  return value === 'landlord' || isFourPlayerGame(value);
}

// The timed duel belongs in Games, but has its own room routes and rules.
export function isGameActivity(value: unknown): boolean {
  return isTabletopGame(value) || value === 'number_duel' || value === 'number-duel-2026';
}

interface Board {
  hand: number[];
  turn: number | null;
  winners: number[];
  outcome: string | null;
  forfeited_position?: number | null;
}

export interface HoldemSettlement {
  hand_no: number;
  community: number[];
  pots: Array<{amount:number; eligible:number[]; awards:Array<{seat:number; amount:number}>}>;
  refunds: number[];
  showdown: Array<{seat:number; cards:number[]; five:number[]; level:number}>;
}

export interface HoldemBoard extends Board, HoldemSettlement {
  street: number;
  champion: number | null;
  blind: number;
  chips: number[];
  eliminated: number[];
  previous: HoldemSettlement | null;
  button: number;
  small: number;
  big: number;
  bets: number[];
  paid: number[];
  stack: number;
  pot: number;
  folded: number[];
  moves: number;
  limits: {call:number; minimum:number; maximum:number; can_raise:boolean} | null;
  log: Array<{seat:number; street:number; action:'check'|'call'|'fold'|'raise'; amount:number; total:number; all_in:boolean}>;
}

export interface RelayBoard extends Board {
  tracks: number[];
  color?: number | null;
  just_drew?: boolean;
  uncalled?: number | null;
  called?: number | null;
  caught?: number | null;
  options: Partial<Record<number, number[]>>;
  direction: 1 | -1;
  bonus: boolean;
  previous: {seat: number; lane: number | null; card: number | null} | null;
  stock_count: number;
  moves: number;
}

export interface ShuangkouBoard extends Board {
  last: number[];
  last_player: number | null;
  last_pattern: {kind: string; stars: number; ranks: number[]} | null;
  can_pass: boolean;
  must_pass?: boolean;
  passed: number[];
  suggested: number[];
  placements: number[];
  opening: number | null;
  contributions: number[];
}

export type MahjongChoiceKind = 'chi' | 'pong' | 'kong' | 'hu' | 'concealed_kong' | 'added_kong';
export interface MahjongChoice {
  kind: MahjongChoiceKind;
  face?: number;
  faces?: number[];
}
export interface MahjongBoard extends Board {
  drawn: number | null;
  dealer: number;
  wall_count: number;
  rivers: number[][];
  melds: Array<Array<{kind: MahjongChoiceKind; tiles: Array<number | null>}>>;
  own_choices: MahjongChoice[];
  last_discard?: {source: number; tile: number} | null;
  waits?: Record<string, number[]>;
  win?: {position: number; source: number | null; tile: number; hand: number[];
    birds?: number[]; hits?: number[]; reds?: number; unit?: number; kongs?: number[]} | null;
  pending: {source: number; tile: number; kind: 'discard' | 'added_kong'; decision: number; choices: MahjongChoice[] | null} | null;
}

export interface FourPlayerTable {
  practice?: boolean;
  quick_voice?: RoomVoiceSnapshot;
  code: string;
  status: 'waiting' | 'playing' | 'finished' | 'abandoned';
  mode: FourPlayerMode;
  supported_modes?: FourPlayerMode[];
  version: number;
  round: number;
  host: number;
  your_seat: number;
  swap?: {source: number; target: number} | null;
  seats: Array<{offline?: boolean; position: number; member: LandlordMember; remaining: number; ready: boolean; trustee: boolean; score: number | null}>;
  deadline: number | null;
  server_now: number;
  can_start: boolean;
  board: ShuangkouBoard | MahjongBoard | RelayBoard | HoldemBoard | null;
}

export interface FourPlayerLobby {
  table: FourPlayerTable | null;
  rooms: Array<{code: string; mode: FourPlayerMode; host: LandlordMember; count: number}>;
}

export type GameMove =
  | SeatMove
  | {action:'fold'|'check'|'call'}
  | {action:'raise'; amount:number}
  | {action: 'leave' | 'start' | 'pass'}
  | {action: 'ready' | 'trustee'; value: boolean}
  | {action: 'mode'; value: FourPlayerMode}
  | {action: 'play'; cards: number[]}
  | {action: 'relay_draw' | 'relay_pass' | 'relay_call' | 'relay_catch'}
  | {action: 'relay_play'; card: number; lane: number; color?: number; declare?: boolean}
  | {action: 'discard'; tile: number}
  | {action: 'mahjong_action'; index: number}
  | {action: 'claim'; index: number; decision: number};

export type FourPlayerAction = {action: 'create'} | {action: 'join'; code: string}
  | (GameMove & {code: string; version: number; round: number; mode: FourPlayerMode});
