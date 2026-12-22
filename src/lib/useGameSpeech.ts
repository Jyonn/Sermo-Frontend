import {useEffect, useRef} from 'react';
import type {RoomVoiceClip} from './useGameQuickVoice';
import type {RoomVoicePhrase} from './gameQuickVoice';
import {chooseGameVoice} from './gameSpeech';

type Spoken = {text: string; expires: number; cue?: string};
type Cue = {key: string; text: string};

// One gesture-unlocked queue for cues and quick messages prevents overlap.
// Captions and visual turn indicators remain available without speech.
export function useGameSpeech(room: string, enabled: boolean, language: string,
  messages: readonly RoomVoiceClip[], translate: (phrase: RoomVoicePhrase) => string, cue?: Cue) {
  const cursor = useRef(0);
  const queue = useRef<Spoken[]>([]);
  const start = useRef<() => void>();
  const prioritizeCue = useRef<() => void>();
  const currentCue = useRef('');
  const spokenCue = useRef('');
  const translateRef = useRef(translate);
  translateRef.current = translate;
  useEffect(() => {cursor.current = 0; spokenCue.current = '';}, [room]);

  useEffect(() => {
    if (!room || !enabled || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
    const synth = window.speechSynthesis;
    let active: SpeechSynthesisUtterance | undefined;
    let item: Spoken | undefined;
    let alive = true;
    let unlocked = navigator.userActivation?.hasBeenActive ?? false;
    let timer: number | undefined;
    function clearActive() {
      window.clearTimeout(timer);
      if (!active) return;
      active.onend = null;
      active.onerror = null;
      active = undefined;
      item = undefined;
      synth.cancel();
    }
    function play() {
      if (!alive || active || document.hidden || !unlocked) return;
      queue.current = queue.current.filter(message => message.expires > performance.now()
        && (!message.cue || message.cue === currentCue.current));
      if (!queue.current.length) return;
      const voice = chooseGameVoice(synth.getVoices(), language);
      if (!voice) return; // Don't use an unrelated language or send messages off-device.
      const next = queue.current.shift()!;
      if (next.cue && next.cue === spokenCue.current) {play(); return;}
      const utterance = new SpeechSynthesisUtterance(next.text);
      utterance.lang = voice.lang;
      utterance.voice = voice;
      utterance.rate = .98;
      utterance.pitch = 1.03;
      utterance.volume = .9;
      active = utterance;
      item = next;
      const finish = () => {
        if (active !== utterance) return;
        window.clearTimeout(timer);
        active = undefined;
        item = undefined;
        play();
      };
      utterance.onstart = () => {if (next.cue) spokenCue.current = next.cue;};
      utterance.onend = finish;
      utterance.onerror = finish;
      timer = window.setTimeout(() => {clearActive(); play();}, 4500);
      try {synth.speak(utterance);} catch {finish();}
    }
    function unlock() {unlocked = true; play();}
    function hide() {
      if (!document.hidden) return;
      queue.current = [];
      clearActive();
    }
    start.current = play;
    prioritizeCue.current = () => {
      if (item && ((currentCue.current && !item.cue) ||
        (item.cue && item.cue !== currentCue.current))) clearActive();
      play();
    };
    window.addEventListener('pointerup',unlock,true);
    window.addEventListener('keydown',unlock,true);
    document.addEventListener('visibilitychange',hide);
    synth.addEventListener('voiceschanged',play);
    return () => {
      alive = false;
      clearActive();
      queue.current = [];
      start.current = undefined;
      prioritizeCue.current = undefined;
      window.removeEventListener('pointerup',unlock,true);
      window.removeEventListener('keydown',unlock,true);
      document.removeEventListener('visibilitychange',hide);
      synth.removeEventListener('voiceschanged',play);
    };
  }, [room, enabled, language]);

  useEffect(() => {
    currentCue.current = cue?.key ?? '';
    queue.current = queue.current.filter(message => !message.cue);
    if (enabled && cue && cue.key !== spokenCue.current) {
      queue.current.unshift({text: cue.text, expires: performance.now() + 8000, cue: cue.key});
      prioritizeCue.current?.();
    } else {
      prioritizeCue.current?.();
    }
  }, [cue?.key, cue?.text, enabled, room, language]);

  useEffect(() => {
    const next = messages.filter(message => message.id > cursor.current);
    if (!next.length) return;
    cursor.current = Math.max(...next.map(message => message.id));
    if (!enabled || document.hidden) return;
    queue.current.push(...next.map(message => ({
      text: translateRef.current(message.phrase), expires: message.expires,
    })));
    start.current?.();
  }, [messages, enabled, room]);
}
