import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('research and submission invitations share the request layout and chat card surface',()=>{
  const source=readFileSync(new URL('../src/components/ResearchChat.tsx',import.meta.url),'utf8');
  const branch=source.slice(source.indexOf('export function CollaborationInvitationCard'),source.indexOf('export function ResearchChatProjectLink'));
  assert.match(branch,/<ChatRequestCard/);
  assert.match(branch,/invitation.project \? "research" : "submission"/);
  assert.match(branch,/status=\{invitation.status\}/);
  assert.match(branch,/sermo:submission-invite/);
  const chat=readFileSync(new URL('../src/pages/ChatsPage.tsx',import.meta.url),'utf8');
  assert.match(chat,/requestCard \? "is-chat-request"/);
  const css=readFileSync(new URL('../src/components/ChatRequestCard.css',import.meta.url),'utf8');
  assert.match(css,/\.chat-request-footer/);
  assert.match(css,/overflow-wrap: anywhere/);
  assert.match(css,/:focus-visible/);
});
