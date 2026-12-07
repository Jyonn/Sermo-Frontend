import test from 'node:test';
import assert from 'node:assert/strict';
import {squareCover,textCoverStyle,squareMediaRatio} from '../src/lib/squareNoteCover.ts';
import type {SquareStatementDTO} from '../src/types';
const item=(id:number)=>({statement_id:id,text:'文字封面 '+id,media:[]}) as unknown as SquareStatementDTO;
test('covers reserve image geometry and long text remains deterministic',()=>{
 const row={...item(3),media:[{kind:'image',uri:'full',thumbnail_uri:'thumb',metadata:{pixel_width:100,pixel_height:900}}]} as SquareStatementDTO;
 assert.equal(squareCover(row).uri,'thumb');assert.equal(squareCover(row).fallbackUri,'full');assert.equal(squareCover(row).ratio,2/3);
 assert.equal(squareMediaRatio(9000,100),3/2);assert.equal(squareMediaRatio(0,100),.8);
 assert.deepEqual(textCoverStyle(3,'长'.repeat(200)),textCoverStyle(3,'长'.repeat(200)));
 assert.equal(textCoverStyle(3,'长'.repeat(200)).font,'small');
});
test('mixed posts use the first image, video poster, audio card, album art and Stillfolio cover',()=>{
 const images=Array.from({length:9},(_,index)=>({media_id:index,kind:'image',uri:`image-${index}`,thumbnail_uri:`thumb-${index}`}));
 const multi=squareCover({...item(1),media:images} as SquareStatementDTO);
 assert.equal(multi.uri,'thumb-0');assert.equal(multi.count,9);assert.equal(multi.kind,'image');
 const video=squareCover({...item(2),media:[{media_id:1,kind:'video',uri:'movie.mp4',thumbnail_uri:'poster',duration_seconds:93}]} as SquareStatementDTO);
 assert.equal(video.uri,'poster');assert.equal(video.video,true);assert.equal(video.duration,93);
 const audio=squareCover({...item(3),media:[{media_id:1,kind:'audio',uri:'voice.mp3',duration_seconds:31}]} as SquareStatementDTO);
 assert.equal(audio.uri,null);assert.equal(audio.kind,'audio');assert.equal(audio.duration,31);
 const external=(provider_data:Record<string,unknown>)=>({...item(4),external_media:{status:'ready',provider_data}}) as SquareStatementDTO;
 for(const provider of ['netease_music','qq_music','kugou_music','qishui_music','apple_music','kuwo_music']){
  const cover=squareCover(external({provider,cover_url:'album',title:'歌曲',duration_ms:180000}));
  assert.equal(cover.uri,'album');assert.equal(cover.kind,'music');assert.equal(cover.ratio,1);assert.equal(cover.duration,180);
 }
 const collection=squareCover(external({provider:'stillfolio_collection',title:'作品集',cover_url:'cover',images:['first','second'],photo_count:18}));
 assert.equal(collection.uri,'cover');assert.equal(collection.fallbackUri,'first');assert.equal(collection.count,18);assert.equal(collection.kind,'collection');
 const noCover=squareCover(external({provider:'stillfolio_collection',images:['first'],photo_count:1}));
 assert.equal(noCover.uri,'first');
});
