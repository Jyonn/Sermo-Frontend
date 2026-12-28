import test from 'node:test';
import assert from 'node:assert/strict';
import {formatInvisibleTime, weeklyInvisibleBalance, rememberInvisibleExit, skipsInvisibleExit} from '../src/lib/invisibleTime.ts';

test('only the current weekly balance in seconds is shown, never a count from older servers',()=>{
  const legacy={remaining:2,resets_at:500};
  assert.equal(weeklyInvisibleBalance(legacy,100),undefined);
  assert.equal(weeklyInvisibleBalance({...legacy,remaining_seconds:86400},100),86400);
  assert.equal(weeklyInvisibleBalance({...legacy,remaining_seconds:0},100),0);
  assert.equal(weeklyInvisibleBalance({...legacy,remaining_seconds:0},500),undefined);
});
test('time remaining is localized down to the last second',()=>{
  assert.equal(formatInvisibleTime(86400,'en-US'),'24h');
  assert.equal(formatInvisibleTime(3660,'en-US'),'1h 1m');
  assert.equal(formatInvisibleTime(.25,'en-US'),'1s');
  assert.match(formatInvisibleTime(7200,'zh-CN'),/2小时/);
});
test('a local exit reminder choice stays with one space account even without storage',()=>{
  assert.equal(skipsInvisibleExit('1:7'),false);
  rememberInvisibleExit('1:7');
  assert.equal(skipsInvisibleExit('1:7'),true);
  assert.equal(skipsInvisibleExit('2:7'),false);
  assert.equal(skipsInvisibleExit('1:8'),false);
  assert.equal(skipsInvisibleExit(null),false);
});
