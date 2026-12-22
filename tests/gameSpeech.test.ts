import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync, readFileSync} from 'node:fs';
import {chooseGameVoice, gameMusicUrl} from '../src/lib/gameSpeech.ts';
import {GAME_VOICE_PRESETS, ROOM_VOICE_PHRASES, gameVoicePresets} from '../src/lib/gameQuickVoice.ts';

test('six games have distinct, localized public preset choices and music files', () => {
  const own = new Set<string>();
  for (const game of Object.keys(GAME_VOICE_PRESETS) as Array<keyof typeof GAME_VOICE_PRESETS>) {
    const presets = gameVoicePresets(game);
    assert.equal(presets.length, 8);
    assert.equal(new Set(presets).size, 8);
    for (const phrase of GAME_VOICE_PRESETS[game]) {
      assert.ok(!own.has(phrase));
      own.add(phrase);
      assert.ok(ROOM_VOICE_PHRASES.includes(phrase));
      for (const locale of ['zh-CN','zh-TW','en','ja','ko','es']) {
        const values = JSON.parse(readFileSync(`src/locales/${locale}/translation.json`,'utf8'));
        assert.ok(values[`game.quickVoice.${phrase}`], `${locale}: ${phrase}`);
        for (const cue of ['bid','double','play','blocked','discard','claim','guess','secret']) {
          assert.ok(values[`game.cue.${cue}`], `${locale}: ${cue}`);
        }
      }
    }
    assert.ok(existsSync(`public${gameMusicUrl(game)}`));
  }
  assert.equal(own.size,24);
  assert.ok(ROOM_VOICE_PHRASES.includes('good_play')); // compatibility with older clients
});

test('voice chooser prefers available local enhanced exact locale without guessing different language', () => {
  const base = {name:'Base',lang:'zh-CN',localService:true,default:true};
  const better = {...base,name:'Enhanced',default:false};
  const remote = {...better,name:'Natural',localService:false};
  const canton = {...base,lang:'yue-HK',name:'Premium'};
  assert.equal(chooseGameVoice([base,canton,remote,better],'zh-CN'),better);
  assert.equal(chooseGameVoice([remote,canton],'zh-CN'),undefined);
  assert.equal(chooseGameVoice([better],'en'),undefined);
  const localAppleNatural = {...base, name:'Voice 2',voiceURI:'com.apple.siri.natural.Linfei',default:false};
  assert.equal(chooseGameVoice([base,localAppleNatural],'zh-CN'),localAppleNatural);
});
