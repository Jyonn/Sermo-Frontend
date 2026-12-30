import test from 'node:test';
import assert from 'node:assert/strict';
import {systemMessageParts,type SystemPart} from '../src/lib/systemMessage.ts';
import {newestChatActivity} from '../src/lib/chatSync.ts';
import type {ChatMessage} from '../src/types.ts';
const t=(key:string,values:Record<string,unknown>={})=>({
  'common.me':'我','message.system.footprintsShared':'{{actor}} 已向 {{target}} 公开足迹。','message.system.thisChat':'本会话','bgm.entranceMessage':'{{actor}} 出场',
  'message.system.messagePinned':'{{actor}} 锁定了{{message}}','message.system.messageUnpinned':'{{actor}} 取消锁定了{{message}}',
  'message.system.anniversarySuffix':' 添加了纪念日「{{title}}」 · {{day}}',
  'message.system.linkedMessage':'一条消息',
  'chat.request.cityShared':'{{actor}} 已分享城市 · {{invitation}}','weather.chat.requestLabel':'城市请求',
  'chat.request.joined':'{{actor}} 加入了{{invitation}}','chronelle.openInvite.card':'公开邀约',
}[key]??key).replace(/\{\{(\w+)\}\}/g,(_,name)=>String(values[name]));
const isUser = (part: SystemPart) => typeof part !== 'string' && 'userId' in part;
const message={userId:1,name:'Alice',from:'self',text:'Alice shared their footprint map with this chat',payload:{kind:'system',event:'travel_map_shared',actor_user_id:1}} as ChatMessage;
test('an anniversary updates the chat preview and links only its author',()=>{
  const notice: ChatMessage = {...message,kind:'system',createdAt:42,payload:{
    kind:'system',event:'anniversary_added',actor_user_id:1,anniversary_title:'<@2> <#3>',anniversary_day:'2024-02-29',
  }};
  for(const viewerId of [1,2]) {
    assert.deepEqual(systemMessageParts(notice,{viewerId},t),[
      {userId:1,name:viewerId===1?'我':'Alice',self:viewerId===1},
      ' 添加了纪念日「<@2> <#3>」 · 2024-02-29',
    ]);
  }
  assert.equal(newestChatActivity([{chatId:1,message:notice}],40),notice);
  assert.equal(newestChatActivity([{chatId:1,message:notice,updated:true}],40),undefined);
});
test('direct footprint messages identify the actual destination for each viewer',()=>{
  const actor=systemMessageParts(message,{viewerId:1,peer:{user_id:2,name:'Bob'}},t).filter(isUser);
  assert.deepEqual(actor,[{userId:1,name:'我',self:true},{userId:2,name:'Bob',self:false}]);
  const recipient=systemMessageParts({...message,from:'other'},{viewerId:2,peer:{user_id:1,name:'Alice'}},t).filter(isUser);
  assert.deepEqual(recipient,[{userId:1,name:'Alice',self:false},{userId:2,name:'我',self:true}]);
});
test('a literal nickname 我 is not mistaken for the viewer',()=>{
  const parts=systemMessageParts({...message,name:'我',from:'other'},{viewerId:2,peer:{user_id:1,name:'我'}},t).filter(isUser);
  assert.equal(parts[0].self,false);assert.equal(parts[1].self,true);
});
test('group footprint messages address the group and generic events resolve member IDs',()=>{
  const group=systemMessageParts(message,{viewerId:1,groupTitle:'科研组'},t);
  assert.ok(group.some(part=>typeof part==='string'&&part.includes('科研组')));
  const generic={...message,payload:{kind:'system',event:'members_invited',reference_text:'<@1> 邀请了 <@2>',reference_users:[{user_id:2,name:'Bob'}]}} as ChatMessage;
  assert.deepEqual(systemMessageParts(generic,{viewerId:2},t).filter(part=>typeof part!=='string'),[{userId:1,name:'Alice',self:false},{userId:2,name:'我',self:true}]);
});
test('legacy actor references are upgraded without guessing other nicknames',()=>{
  const parts=systemMessageParts({...message,text:'Alice 邀请了 我',payload:{kind:'system',actor_name:'Alice'}},{viewerId:1},t);
  assert.deepEqual(parts,[{userId:1,name:'我',self:true},' 邀请了 我']);
});

test('lock and unlock notices carry separate references to the actor and original message', () => {
  for (const [event, operation] of [['message_pinned', '锁定'], ['message_unpinned', '取消锁定']]) {
    const notice: ChatMessage = {
      ...message, text: `Alice ${operation}了一条消息`, from: 'other',
      payload: { kind: 'system', event, actor_user_id: 1, reference_text: `<@1> ${operation}了一条消息`, target_message_id: 42 },
    };
    assert.deepEqual(systemMessageParts(notice, { viewerId: 2 }, t), [
      { userId: 1, name: 'Alice', self: false }, ` ${operation}了`, { messageId: 42, label: '一条消息' },
    ]);
  }
});

test('older notices without a valid message ID keep readable text and a real actor reference', () => {
  for (const id of [undefined, 0, -1, 1.5]) {
    const notice: ChatMessage = {
      ...message, text: 'Alice锁定了一条消息',
      payload: { kind: 'system', event: 'message_pinned', actor_name: 'Alice', target_message_id: id },
    };
    assert.deepEqual(systemMessageParts(notice, { viewerId: 1 }, t), [
      { userId: 1, name: '我', self: true }, '锁定了一条消息',
    ]);
  }
});

test('weather and public invitation responses link to their original cards', () => {
  for (const [kind, outcome, phrase, label] of [
    ['city', 'shared', ' 已分享城市 · ', '城市请求'],
    ['open_calendar', 'joined', ' 加入了', '公开邀约'],
  ] as const) {
    const response: ChatMessage = {
      ...message, from: 'other',
      payload: { kind: 'system', event: 'invitation_response', invitation_kind: kind, invitation_outcome: outcome, target_message_id: 47 },
    };
    assert.deepEqual(systemMessageParts(response, { viewerId: 2 }, t), [
      { userId: 1, name: 'Alice', self: false }, phrase, { messageId: 47, label },
    ]);
  }
});
