import test from 'node:test';
import assert from 'node:assert/strict';
import {formatInvisibleTime, invisibleExample} from '../src/lib/invisibleTime.ts';

test('the visual breakdown uses the quota policy and never spends beyond the balance',()=>{
  assert.deepEqual(invisibleExample(86400,7200),{total:24,elapsed:3,fee:2,left:19});
  assert.deepEqual(invisibleExample(14400,7200),{total:4,elapsed:3,fee:1,left:0});
});
test('time remaining is localized down to the last second',()=>{
  assert.equal(formatInvisibleTime(86400,'en-US'),'24h');
  assert.equal(formatInvisibleTime(3660,'en-US'),'1h 1m');
  assert.equal(formatInvisibleTime(.25,'en-US'),'1s');
  assert.match(formatInvisibleTime(7200,'zh-CN'),/2小时/);
});
