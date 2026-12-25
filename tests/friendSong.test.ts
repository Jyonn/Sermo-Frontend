import test from 'node:test';
import assert from 'node:assert/strict';
import {friendSongInfo, friendSongPreview, libraryReference, sharedSong, ListeningLibrary, type FriendSong} from '../src/lib/friendSong.ts';
import type {SongMetadata} from '../src/lib/pockloSong.ts';
import {letterSongId, letterTrackUrl} from '../src/lib/letterSoundtrack.ts';

const song = {title:'Fixture', artists:['A']};
const token = '01234567-0123-0123-0123-012345678901';
const file = '87654321-0123-0123-0123-012345678901';
const share = friendSongInfo({...song, provider:'pocklo_music', url:'https://pocklo.jyonn.space/share/'+token});
const info = friendSongInfo({...song, provider:'netease_music', url:'https://music.163.com/#/song?id=42'});
const metadata: SongMetadata = {...song, song_id:file, schema:'pocklo.song.v1', type:'song',
  available:true, version:1, duration_ms:3000, album:'', cover:null, share_url:share.canonical_url,
  lyrics:{type:'none',text:'',cues:[]}};

test('presence identifies a track, never an audio URL or arbitrary external page', () => {
  const sources: [FriendSong['provider'], string, string][] = [
    ['netease_music',info.canonical_url,'42'],
    ['apple_music','https://music.apple.com/cn/song/81','81'],
    ['qq_music','https://y.qq.com/n/ryqq/songDetail/Ab3','Ab3'],
    ['kuwo_music','https://www.kuwo.cn/play_detail/983','983'],
    ['kugou_music','https://www.kugou.com/song/#hash='+'a'.repeat(32),'a'.repeat(32)],
    ['qishui_music','https://music.douyin.com/qishui/share/track?track_id=123','123'],
    ['pocklo_music',share.canonical_url,token],
  ];
  for (const [provider,url,id] of sources) {
    const track = friendSongInfo({...song,provider,url});
    assert.equal(track.song_id,id);
    assert.equal(track.audio_url,'');
    assert.throws(() => friendSongInfo({...song,provider,url:url.replace('https://','https://bad.test/')}));
  }
});

test('the original page is independent of song identity and playback credentials', () => {
  const share_url = 'https://y.music.163.com/m/song?id=42';
  const status = {...song, provider:'netease_music' as const, url:info.canonical_url, share_url, audio_url:'private'};
  const track = friendSongInfo(status);
  assert.equal(track.share_url, share_url);
  assert.equal(track.canonical_url, info.canonical_url);
  assert.equal(track.audio_url, '');
  assert.equal(friendSongInfo({...status,share_url:'javascript:void(0)'}).share_url, undefined);
  assert.equal(libraryReference({...status, song_id:file}), null);
  const library = {...status, provider:'pocklo_music' as const, url:share.canonical_url};
  assert.equal(libraryReference(library), null);
  const reference = libraryReference({...library, song_id:file});
  assert.equal(reference?.song_id, file);
  assert.equal(reference?.audio_url, '');
});

test('presence builds a ready link card and never imports another player session', () => {
  const share_url = 'https://y.music.163.com/m/song?id=42';
  const status = {...song, provider:'netease_music' as const, url:info.canonical_url, share_url,
    album:'Studio', duration_ms:12000, audio_url:'private', cover_url:'https://p1.music.126.net/a.jpg'};
  const preview = friendSongPreview(status);
  assert.equal(preview?.status, 'ready');
  assert.equal(preview?.url, share_url);
  assert.deepEqual(preview?.provider_data, {...info, album:'Studio', duration_ms:12000, share_url, cover_url:status.cover_url});
  assert.equal(friendSongPreview({...status, url:'not-a-song'}), null);
  const library = friendSongPreview({...song, provider:'pocklo_music', url:share.canonical_url, song_id:file});
  assert.ok(library?.provider_data && 'schema' in library.provider_data && 'song_id' in library.provider_data);
  assert.equal(library.provider_data.schema,'pocklo.song.v1');
  assert.equal(library.provider_data.song_id, file);
  const own = friendSongPreview({...song, provider:'frienden_music', url:letterTrackUrl, song_id:letterSongId,
    audio_url:letterTrackUrl, cover_url:'/cover.webp'});
  assert.ok(own?.provider_data && 'cover_url' in own.provider_data);
  assert.equal(own.provider_data.cover_url, '/cover.webp');
});

test('only the known public recording can supply a direct player URL', () => {
  const own = {...song, provider: 'frienden_music' as const, song_id: letterSongId, url: letterTrackUrl, audio_url: letterTrackUrl};
  assert.equal(friendSongInfo(own).audio_url, letterTrackUrl);
  assert.throws(() => friendSongInfo({...own, audio_url: letterTrackUrl+'?private'}));
  assert.equal(friendSongInfo({...song, provider:'netease_music', url:info.canonical_url, audio_url:'private'}).audio_url, '');
});

test('library shares use the actual file ID and do not retain signed URLs', () => {
  const ready = sharedSong(share,metadata);
  assert.equal(ready.song_id,file);
  assert.throws(() => sharedSong(share,{...metadata,available:false}), {status:410});
  assert.throws(() => sharedSong(share,{...metadata,song_id:'invalid'}), {status:503});
  const library = new ListeningLibrary();
  library.remember({...ready,cover_url:'private',audio_url:'private'});
  assert.equal(library.find(share)?.cover_url,undefined);
  assert.equal(library.find(share)?.audio_url,'');
  assert.equal(library.find(info)?.song_id,file);
  assert.equal(library.find({...info,title:' Fixture ',artists:['ａ']})?.song_id,file);
  assert.equal(library.find({...info,title:'Fixture (Live)' }), undefined);
  assert.equal(library.find({...info,artists:['B']}),undefined);
  library.remember({...ready,canonical_url:'https://pocklo.jyonn.space/share/'+file});
  assert.equal(library.find(info),undefined);
});

test('local selections stay in this session and account, then release their object URLs', async () => {
  const a = new ListeningLibrary(), b = new ListeningLibrary();
  a.remember({...info,audio_url:'https://example.invalid/file'});
  assert.equal(a.find(info),undefined);
  const url = URL.createObjectURL(new Blob([]));
  a.remember({...info,audio_url:url});
  assert.equal(a.find(info)?.audio_url,url);
  assert.equal(b.find(info),undefined);
  a.clear();
  assert.equal(a.find(info),undefined);
  await assert.rejects(fetch(url));
});
