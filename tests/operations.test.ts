import test from 'node:test';
import assert from 'node:assert/strict';
import {allowed,updateSwitches,faultFields} from '../src/lib/operations.ts';

test('client errors contain coordinates, never content, route arguments or stack',()=>{
  const error=new Error('Minified React error #185 private text');
  error.stack='at file:///private/test.js:10:240';
  const fields=faultFields(error,'render','/app/chats/private','Chrome private','2026.12.27.1');
  assert.equal(fields.react,185);assert.equal(fields.column,240);assert.equal(fields.area,'chat');
  assert.ok(!JSON.stringify(fields).includes('private'));
});
test('changing rollout in one account leaves other accounts alone',()=>{
  updateSwitches('1:2',{outbox:false});
  assert.ok(!allowed('1:2','outbox'));assert.ok(allowed('2:2','outbox'));
});
