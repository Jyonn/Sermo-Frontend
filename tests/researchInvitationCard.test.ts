import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('research and submission invitations share the request layout and retain the chat bubble skin',()=>{
  const source=readFileSync(new URL('../src/components/ResearchChat.tsx',import.meta.url),'utf8');
  const branch=source.slice(source.indexOf('export function CollaborationInvitationCard'),source.indexOf('export function ResearchChatProjectLink'));
  assert.match(branch,/<ChatRequestCard/);
  assert.match(branch,/invitation.project \? "research" : "submission"/);
  assert.match(branch,/message-submission-invite-card/);
  assert.match(branch,/status=\{invitation.status\}/);
  assert.match(branch,/sermo:submission-invite/);
  const theme=readFileSync(new URL('../src/styles/app/80-chat-messages.css',import.meta.url),'utf8');
  assert.match(theme,/--invite-surface: var\(--bubble-skin-self-bg\)/);
  assert.match(theme,/--invite-surface: var\(--bubble-skin-other-bg\)/);
  const css=readFileSync(new URL('../src/components/ChatRequestCard.css',import.meta.url),'utf8');
  assert.match(css,/\.chat-request-footer/);
  assert.match(css,/overflow-wrap: anywhere/);
  assert.match(css,/:focus-visible/);
});
