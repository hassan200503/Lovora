import { describe, expect, it } from "vitest";
import type { ChatMessage, ChatSync } from "@lovora/api-client";
import {
  foldSync,
  initialChatState,
  markSendFailed,
  newestId,
  oldestId,
  renderMessages,
  retrySend,
  stageSend,
} from "../src/features/chat/model";

function message(overrides: Partial<ChatMessage> & Pick<ChatMessage, "id">): ChatMessage {
  return {
    clientId: null,
    slug: "ava",
    kind: "text",
    body: "",
    attachment: null,
    replyTo: null,
    call: null,
    reactions: {},
    deleted: false,
    edited: false,
    createdAt: "2025-06-01T10:00:00.000Z",
    updatedAt: "2025-06-01T10:00:00.000Z",
    ...overrides,
  };
}

function syncOf(messages: ChatMessage[], extra: Partial<ChatSync> = {}): ChatSync {
  return {
    serverNow: "2025-06-01T10:00:05.000Z",
    messages,
    removed: [],
    partner: null,
    myReadUpTo: 0,
    ...extra,
  };
}

describe("chat model", () => {
  it("renders an optimistic send and replaces it with exactly one server row", () => {
    let state = initialChatState();
    state = stageSend(state, { clientId: "c1", body: "hi", replyToId: null, createdAt: "2025-06-01T10:00:01.000Z" });

    let render = renderMessages(state, "ben");
    expect(render).toHaveLength(1);
    expect(render[0]!.kind).toBe("pending");

    const ack = message({ id: 7, clientId: "c1", slug: "ben", body: "hi" });
    state = foldSync(state, syncOf([ack]));
    // The ack echoes twice (retry, overlapping sync) — still one row.
    state = foldSync(state, syncOf([ack]));

    render = renderMessages(state, "ben");
    expect(render).toHaveLength(1);
    expect(render[0]).toMatchObject({ kind: "server" });
    if (render[0]!.kind === "server") expect(render[0]!.message.id).toBe(7);
  });

  it("keeps other pending sends while folding one ack", () => {
    let state = initialChatState();
    state = stageSend(state, { clientId: "c1", body: "one", replyToId: null, createdAt: "t1" });
    state = stageSend(state, { clientId: "c2", body: "two", replyToId: null, createdAt: "t2" });

    state = foldSync(state, syncOf([message({ id: 8, clientId: "c1", slug: "ben", body: "one" })]));

    const render = renderMessages(state, "ben");
    expect(render).toHaveLength(2);
    expect(state.pending.map((entry) => entry.clientId)).toEqual(["c2"]);
  });

  it("upserts edits by id without duplicating", () => {
    let state = foldSync(initialChatState(), syncOf([message({ id: 5, body: "before" })]));
    state = foldSync(state, syncOf([message({ id: 5, body: "after", edited: true, updatedAt: "2025-06-01T10:01:00.000Z" })]));
    expect(state.messages).toHaveLength(1);
    expect(state.messages[0]!.body).toBe("after");
    expect(state.messages[0]!.edited).toBe(true);
  });

  it("keeps deletions sticky across later syncs", () => {
    let state = foldSync(initialChatState(), syncOf([message({ id: 3 }), message({ id: 4 })]));
    state = foldSync(state, syncOf([], { removed: [3] }));
    expect(state.messages.map((m) => m.id)).toEqual([4]);
    // A stale page still carrying id 3 must not resurrect it.
    state = foldSync(state, syncOf([message({ id: 3 })]));
    expect(state.messages.map((m) => m.id)).toEqual([4]);
  });

  it("advances partner and read state monotonically", () => {
    let state = foldSync(initialChatState(), syncOf([], { myReadUpTo: 10 }));
    state = foldSync(state, syncOf([], { myReadUpTo: 4, partner: { slug: "ava", online: true, lastSeenAt: null, typing: true, readUpTo: 9, deliveredUpTo: 9 } }));
    expect(state.myReadUpTo).toBe(10);
    expect(state.partner?.typing).toBe(true);
    // A sync without partner keeps the last known one.
    state = foldSync(state, syncOf([], {}));
    expect(state.partner?.slug).toBe("ava");
  });

  it("tracks failure and retry on the same clientId", () => {
    let state = initialChatState();
    state = stageSend(state, { clientId: "c1", body: "hi", replyToId: null, createdAt: "t" });
    state = markSendFailed(state, "c1", "You appear to be offline");
    expect(state.pending[0]).toMatchObject({ status: "failed", error: "You appear to be offline" });

    state = retrySend(state, "c1");
    expect(state.pending[0]).toMatchObject({ status: "sending", error: undefined });

    const render = renderMessages(state, "ben");
    expect(render[0]!.key).toBe("pc1");
  });

  it("reports pagination bounds", () => {
    let state = foldSync(initialChatState(), syncOf([message({ id: 2 }), message({ id: 9 })], { hasMore: true }));
    expect(oldestId(state)).toBe(2);
    expect(newestId(state)).toBe(9);
    // hasMore survives a sync that omits it.
    state = foldSync(state, syncOf([]));
    expect(state.hasMore).toBe(true);
  });
});
