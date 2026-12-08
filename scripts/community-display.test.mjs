import assert from "node:assert/strict";
import test from "node:test";
import { noticeTarget, progressPercent } from "../mobile/features/community/community-display.ts";

test("polls and goals display zero, rounded and capped progress", () => {
  for (const [part, total, expected] of [[0, 0, 0], [1, 3, 33], [2, 3, 67], [5, 5, 100], [12, 5, 100]]) {
    assert.equal(progressPercent(part, total), expected);
  }
});

test("notifications resolve the concrete entity identified by the producer", () => {
  for (const [type, data, kind, id] of [
    ["friend_request_received", { requestId: "request", userId: "sender" }, "request", "request"],
    ["friend_request_accepted", { userId: "friend" }, "profile", "friend"],
    ["group_ownership_transferred", { groupId: "garden" }, "group", "garden"],
    ["friend_activity", { actorId: "learner" }, "profile", "learner"],
    ["reward_earned", { questId: "quest" }, "quest", "quest"],
    ["reward_redeemed", { redemptionId: "order", rewardId: "product" }, "redemption", "order"],
  ]) assert.deepEqual(noticeTarget({type, data}), {kind, id});
});

test("missing and unsupported notification payloads have no action", () => {
  for (const data of [null, [], {}, { questId: 1 }, { questId: "" }]) {
    assert.equal(noticeTarget({type: "reward_earned", data}), null);
  }
  assert.equal(noticeTarget({type: "promotional_news", data: {campaignId: "news"}}), null);
});
