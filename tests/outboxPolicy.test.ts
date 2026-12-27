import test from 'node:test';
import assert from 'node:assert/strict';
import {backoff,readyDeliveries,CONFIRM_AFTER,needsConfirmation} from '../src/lib/outboxPolicy.ts';

const job={id:'x',chatId:1,scope:'a',attempts:0,retryAt:0,queuedAt:10,sequence:1};
test('one head per chat, scoped and FIFO despite equal timestamps',()=>{
  const rows=[{...job,sequence:2,id:'next'}, {...job,scope:'b',id:'private'},job,{...job,id:'y',chatId:2}];
  assert.deepEqual(readyDeliveries(rows,'a',12).map(row=>row.id),['x','y']);
  for(const block of [{retryAt:15},{paused:true},{sendingUntil:20}]){
    assert.deepEqual(readyDeliveries([{...job,...block},...rows],'a',12).map(row=>row.id),['y']);
  }
});
test('stale or permanently rejected items require consent',()=>{
  assert.ok(needsConfirmation(job,10+CONFIRM_AFTER));
  assert.deepEqual(readyDeliveries([job],'a',10+CONFIRM_AFTER),[]);
  for(const status of [400,401,403,404,413])assert.ok(backoff(job,0,status).paused);
  for(const status of [undefined,408,429,502]){
    assert.deepEqual(backoff(job,0,status),{attempts:1,paused:false,retryAt:2000});
    assert.ok(backoff({...job,attempts:4},0,status).paused);
  }
});
