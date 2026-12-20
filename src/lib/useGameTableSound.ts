import {useCallback, useEffect, useRef, useState} from 'react';

type Game = 'landlord' | import('./tabletop').FourPlayerGame;
type Signals = {
  inRoom: boolean;
  round?: string;
  turn?: string;
  seconds?: number;
  move?: string;
  result?: 'win' | 'finish';
  reaction?: number;
};

export function gameAudioEnabled(key: 'music' | 'voice') {
  try {return localStorage.getItem(`frienden.games.${key}`) !== 'off';} catch {return true;}
}

export function setGameAudioEnabled(key: 'music' | 'voice', value: boolean) {
  try {localStorage.setItem(`frienden.games.${key}`, value ? 'on' : 'off');} catch { /* Device storage is optional. */ }
}

function note(context: AudioContext, pitch: number, length: number, volume: number, at: number, type: OscillatorType = 'sine') {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = pitch;
  envelope.gain.setValueAtTime(.001, at);
  envelope.gain.exponentialRampToValueAtTime(volume, at + .008);
  envelope.gain.exponentialRampToValueAtTime(.001, at + length);
  oscillator.connect(envelope).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + length + .02);
  oscillator.onended = () => {oscillator.disconnect(); envelope.disconnect();};
}

export function useGameTableSound(game: Game, signals: Signals) {
  const [music, setMusic] = useState(() => gameAudioEnabled('music'));
  const [context, setContext] = useState<AudioContext>();
  const player = useRef<AudioContext>();
  const loop = useRef<{game: Game; buffer: AudioBuffer}>();
  const last = useRef(signals);
  const lastBeat = useRef<{turn: string; seconds: number}>();
  const {inRoom, round, turn, seconds, move, result, reaction} = signals;

  const unlock = useCallback(() => {
    if (document.hidden) return;
    const Context = window.AudioContext || (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!Context) return;
    const sound = player.current ??= new Context();
    void sound.resume().then(() => {
      if (player.current === sound) setContext(sound);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const visibility = () => {
      const sound = player.current;
      if (!sound) return;
      if (document.hidden) void sound.suspend().catch(() => undefined);
      else unlock();
    };
    const unlockFromGesture = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-game-audio-activation]')) return;
      unlock();
    };
    if (navigator.userActivation?.isActive) unlock();
    window.addEventListener('pointerup',unlockFromGesture,true);
    window.addEventListener('keydown',unlockFromGesture,true);
    document.addEventListener('visibilitychange',visibility);
    return () => {
      window.removeEventListener('pointerup',unlockFromGesture,true);
      window.removeEventListener('keydown',unlockFromGesture,true);
      document.removeEventListener('visibilitychange',visibility);
      const sound = player.current;
      player.current = undefined;
      if (sound) void sound.close().catch(() => undefined);
    };
  }, [unlock]);

  useEffect(() => {
    if (!context || !inRoom || !music) return;
    const controller = new AbortController();
    let source: AudioBufferSourceNode | undefined;
    let gain: GainNode | undefined;
    void (async () => {
      let buffer = loop.current?.game === game ? loop.current.buffer : undefined;
      if (!buffer) {
        const soundtrack = game === 'relay' ? 'shuangkou' : game === 'holdem' ? 'landlord' : game;
        const response = await fetch(`/activity/game-audio/${soundtrack}-table.m4a`, {signal:controller.signal});
        if (!response.ok) throw new Error('Background music unavailable');
        buffer = await context.decodeAudioData(await response.arrayBuffer());
      }
      if (controller.signal.aborted || context.state === 'closed') return;
      loop.current = {game,buffer};
      source = context.createBufferSource();
      gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.setValueAtTime(0,context.currentTime);
      gain.gain.linearRampToValueAtTime(.42,context.currentTime + .28);
      source.connect(gain).connect(context.destination);
      source.start();
    })().catch(() => undefined);
    return () => {
      controller.abort();
      source?.stop();
      source?.disconnect();
      gain?.disconnect();
    };
  }, [context, game, inRoom, music]);

  useEffect(() => {
    const previous = last.current;
    last.current = {inRoom, round, turn, seconds, move, result, reaction};
    if (!context || context.state !== 'running' || document.hidden || !music || !inRoom) return;
    const now = context.currentTime;
    if (round && previous.round === round && result && previous.result !== result) {
      const pitches = result === 'win' ? [440,554.36,659.25,880] : [440,523.25,659.25];
      pitches.forEach((pitch,index) => note(context,pitch,.27,.11,now + index * .09,'triangle'));
      return;
    }
    if (reaction && reaction !== previous.reaction) {
      note(context,510,.12,.085,now,'triangle');
      note(context,745,.18,.07,now + .07);
    }
    if (round && round !== previous.round && previous.inRoom && !result) {
      [261.63,329.63,392].forEach((pitch,index) => note(context,pitch,.18,.1,now + index * .064,'triangle'));
    } else if (move && move !== previous.move && previous.round === round) {
      note(context,game === 'mahjong' ? 590 : 225,.07,.08,now,'triangle');
    }
    if (turn && seconds && seconds <= 5 && (turn !== lastBeat.current?.turn || seconds < lastBeat.current.seconds)) {
      lastBeat.current = {turn,seconds};
      note(context,seconds <= 2 ? 880 : 523.25,.11,.14,now,'triangle');
      if (seconds <= 2) note(context,1046.5,.12,.12,now + .13);
    }
  }, [context, game, inRoom, round, turn, seconds, move, result, reaction, music]);

  return {music, needsActivation: music && !context, toggle: () => {
    if (music && !context) {
      unlock();
      return;
    }
    setGameAudioEnabled('music',!music);
    setMusic(!music);
  }};
}
