import assert from "node:assert/strict";
import test from "node:test";
import { shouldGroupMessages } from "../src/lib/chatMessageGrouping.ts";
import { mapChatMessageDTO } from "../src/lib/chatMessageMapper.ts";
import type { ChatMessage, ChatMessageDTO } from "../src/types.ts";

function delivery(overrides: Partial<ChatMessageDTO> = {}, viewerId = 42) {
  return mapChatMessageDTO({
    message_id: 1,
    user: { user_id: 42, name: "Friend" },
    type: 0,
    content: "Hello",
    created_at: 100,
    submission_round: null,
    submission_visible: true,
    ...overrides,
  }, viewerId);
}

test("same sender groups local, synced and forwarded messages with different appearance data", () => {
  const current = delivery({
    message_id: 12,
    user: { user_id: 42, name: "Updated", chat_bubble_style: "liquid-glass" },
    client_message_id: "another-device:1",
    created_at: 102,
    record_shop: { artist: "jj", portrait: "" },
  });
  const pending: ChatMessage = {
    ...delivery(),
    id: "local:11",
    clientId: "local:11",
    status: "pending",
    submissionRound: undefined,
    submissionVisible: undefined,
  };
  const forwarded = delivery({ message_id: 13, type: 10, created_at: 104 });
  assert.equal(shouldGroupMessages(current, pending), true);
  assert.equal(shouldGroupMessages(forwarded, current), true);
  assert.equal(shouldGroupMessages(forwarded, pending), true);
  assert.equal(shouldGroupMessages({ ...current, from: "other" }, { ...pending, from: "other" }), true);
});

test("sender changes, time gaps, system notices and submission boundaries split groups", () => {
  const previous = delivery({}, 999);
  assert.equal(shouldGroupMessages(delivery({ user: { user_id: 43, name: "Friend" } }, 999), previous), false);
  assert.equal(shouldGroupMessages(delivery({ created_at: 399.99 }, 999), previous), true);
  assert.equal(shouldGroupMessages(delivery({ created_at: 400 }, 999), previous), false);
  assert.equal(shouldGroupMessages(delivery({ type: 3 }, 999), previous), false);
  assert.equal(shouldGroupMessages(delivery({ type: 12 }, 999), previous), false);
  assert.equal(shouldGroupMessages(delivery({ submission_round: 2 }, 999), previous), false);
  assert.equal(shouldGroupMessages(delivery({ submission_visible: false }, 999), previous), false);
});

test("anonymous messages group only when viewer ownership and persona both match", () => {
  const anonymous = { user_id: 0, name: "Anonymous", anonymous: true, anonymous_persona: { id: "fox", nickname: "狐狸", nickname_en: "Fox", hue: 31 } };
  const owned = delivery({ user: anonymous, is_mine: true });
  assert.equal(shouldGroupMessages(delivery({ user: anonymous, is_mine: true }), owned), true);
  assert.equal(shouldGroupMessages(delivery({ user: { ...anonymous, anonymous_persona: { ...anonymous.anonymous_persona, id: "cat" } }, is_mine: true }), owned), false);
  assert.equal(shouldGroupMessages(delivery(), owned), false);
  assert.equal(shouldGroupMessages(delivery({ user: anonymous }), delivery({ user: anonymous })), false);
});
