import assert from 'node:assert/strict';
import test from 'node:test';
import type {LinkPreviewDTO} from '../src/types';
import {hasSocialShareMetadata, isRepeatedShareText, newestSocialPreview, socialShareCaption, socialShareTitle, socialState} from '../src/lib/socialSharePresentation.ts';

const video: LinkPreviewDTO = {
  status: 'ready',
  title: '《爱笑的眼睛》 & 《冻结》',
  url: 'https://www.douyin.com/video/7000000000000000001',
  image_url: 'https://example.test/video.jpg',
};

test('social cards distinguish all five states and keep cached content when refreshing', () => {
  assert.equal(socialState(null, false), 'unparsed');
  assert.equal(socialState({status: 'pending'}, false), 'parsing');
  assert.equal(socialState(video, false), 'expired');
  assert.equal(socialState({...video, parsing: true}, true), 'refreshing');
  assert.equal(socialState(video, true), 'ready');
  assert.equal(socialState({...video, media_expires_at: 2}, true, false, 1999), 'ready');
  assert.equal(socialState({...video, media_expires_at: 2}, true, false, 2000), 'expired');
  assert.equal(socialState({...video, requires_parse: true}, true, true), 'refreshing');
});

test('late polls and chat snapshots cannot overwrite a resolved shared card', () => {
  const fresh = {...video, parse_revision: '100'};
  const late = {...video, title: 'old title', parsing: true, parse_revision: '99'};
  assert.equal(newestSocialPreview(fresh, late), fresh);
  assert.equal(newestSocialPreview(late, fresh), fresh);
  const pending = newestSocialPreview(fresh, {status:'pending', parsing:true, parse_revision:'101'});
  assert.equal(pending?.title, fresh.title);
  assert.equal(socialState(pending, false), 'refreshing');
  const failed = newestSocialPreview(pending, {status:'failed', parse_revision:'102'});
  assert.equal(failed?.image_url, fresh.image_url);
  assert.equal(socialState(failed, true), 'expired');
});

test('only repeated titles and bare share links are hidden in Square captions', () => {
  assert.equal(socialShareCaption('《爱笑的眼睛》＆《冻结》。', video), '');
  assert.equal(socialShareCaption(`  ${video.url}  `, video), '');
  assert.equal(socialShareCaption(`${video.title}\n${video.url}`, video), '');
  const comment = `${video.title}\n第二段改编特别好听\n${video.url}`;
  assert.equal(socialShareCaption(comment, video), comment);
  assert.equal(socialShareCaption(video.title!, {...video, status: 'pending'}), video.title);
  assert.equal(socialShareCaption(video.title!, {...video, url: 'https://example.test/collection'}), video.title);
});

test('supports gallery titles read from provider metadata and preserves distinct descriptions', () => {
  const gallery: LinkPreviewDTO = {
    status: 'ready',
    url: 'https://xhslink.cn/o/example',
    provider_data: {provider: 'xiaohongshu_gallery', title: '周末的照片', canonical_url: 'https://www.xiaohongshu.com/explore/0001'},
  };
  assert.equal(hasSocialShareMetadata(gallery), true);
  assert.equal(socialShareTitle(gallery), '周末的照片');
  assert.equal(socialShareCaption('周末的照片', gallery), '');
  assert.equal(isRepeatedShareText('周末的照片，拍于西湖。', socialShareTitle(gallery)), false);
});
