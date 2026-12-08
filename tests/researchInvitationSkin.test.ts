import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(path:string)=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
test('invitation cards share one visible surface around their button or article',()=>{
  const css=read('components/ChatRequestCard.css');
  assert.match(css,/\.message-bubble\.is-chat-request\s*\{[^}]*background: var\(--bg-panel-strong\)/);
  assert.match(css,/\.message-bubble\.is-chat-request > \.chat-request-card\s*\{[^}]*background: transparent/);
  assert.match(css,/\.message-bubble\.is-chat-request:is\(:focus-visible, :has\(> button\.chat-request-card:focus-visible\)\)/);
});
