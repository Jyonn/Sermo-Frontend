import assert from "node:assert/strict";
import test from "node:test";
import { mapChatMessageDTO, messageKindFromType } from "../src/lib/chatMessageMapper.ts";
import type { ChatMessageDTO } from "../src/types.ts";

const expectedKinds = [
  "text", "image", "file", "system", "video", "audio", "location", "map_access",
  "statement", "sticker", "forward_bundle", "activity", "official_notice", "submission_invite",
  "voice_call",
];

function message(type = 0): ChatMessageDTO {
  return {
    message_id: 42,
    user: { user_id: 7, name: "测试用户" },
    type,
    content: "原始内容",
    created_at: 123,
  };
}

test("maps every server message type through one canonical table", () => {
  expectedKinds.forEach((kind, type) => assert.equal(messageKindFromType(type), kind));
  assert.equal(messageKindFromType(999), "unsupported");
});

test("normalizes sender, payload text, and display time consistently", () => {
  const source = message();
  source.payload = { kind: "text", text: "结构化内容" };
  const mapped = mapChatMessageDTO(source, 7, (value) => `time:${value}`);

  assert.equal(mapped.from, "self");
  assert.equal(mapped.text, "结构化内容");
  assert.equal(mapped.time, "time:123");
  assert.equal(mapped.clientId, "server:42");
});

test("creates the canonical text payload when an old response has none", () => {
  assert.deepEqual(mapChatMessageDTO(message(), 99).payload, { kind: "text", text: "原始内容" });
});

test("anonymous ownership determines message alignment without restoring the sender", () => {
  const source = { ...message(), user: { user_id: 0, name: "匿名用户", anonymous: true }, is_mine: true };
  assert.equal(mapChatMessageDTO(source, 7).from, "self");
  assert.equal(mapChatMessageDTO(source, 7).userId, 0);
  assert.equal(mapChatMessageDTO({ ...source, is_mine: false }, 8).from, "other");
});

test("unknown types retain their upgrade requirement instead of becoming text", () => {
  const source = message(999);
  source.min_client_version = "2026.10.01.1";
  source.payload = { kind: "text", text: "不可当作普通文字" };
  const mapped = mapChatMessageDTO(source, 99);
  assert.equal(mapped.kind, "unsupported");
  assert.equal(mapped.minClientVersion, "2026.10.01.1");
});

test("unknown payload kinds also use the compatibility placeholder", () => {
  const source = message();
  source.payload = { kind: "future_kind" as "text" };
  assert.equal(mapChatMessageDTO(source, 99).kind, "unsupported");
});

test("entrance music preserves legacy audio transport but uses the compact system presentation", () => {
  const source = message(5);
  source.payload = { kind: "audio", bgm_entrance: true, uri: "https://example.test/music.mp3", song_title: "囚笼", system_message_id: 41 };
  const mapped = mapChatMessageDTO(source, 99);
  assert.equal(mapped.kind, "system");
  assert.equal(mapped.type, 5);
  assert.equal(mapped.payload?.song_title, "囚笼");
  source.payload.bgm_entrance = false;
  assert.equal(mapChatMessageDTO(source, 99).kind, "audio");
});
