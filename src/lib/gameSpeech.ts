export interface GameSpeechVoice {
  lang: string;
  name: string;
  localService: boolean;
  default: boolean;
  voiceURI?: string;
}

export function chooseGameVoice<T extends GameSpeechVoice>(voices: readonly T[], language: string): T | undefined {
  const locale = language.toLowerCase().replace('_','-');
  const base = locale.split('-')[0];
  const score = (voice: T) => {
    const lang = voice.lang.toLowerCase().replace('_','-');
    const identity = `${voice.name} ${voice.voiceURI ?? ''}`;
    return (lang === locale ? 100 : 0)
      + (/premium|enhanced|natural|neural/i.test(identity) ? 50 : 0)
      + (/super-compact|eloquence|novelty|robot|whisper|zarvox|boing|bad news|good news/i.test(identity) ? -60 :
        /compact/i.test(identity) ? -20 : 0)
      + (voice.default ? 1 : 0);
  };
  return voices.filter(voice => voice.localService &&
    voice.lang.toLowerCase().replace('_','-').split('-')[0] === base)
    .sort((a,b) => score(b) - score(a))[0];
}

export function gameMusicUrl(game: string) {
  return `/activity/game-audio/room-v2/${game}.wav`;
}
