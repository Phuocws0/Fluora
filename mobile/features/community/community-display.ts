import type { Notice } from "./community.types";

export function progressPercent(value: number, total: number) {
  return total > 0 ? Math.max(0, Math.min(100, Math.round(100 * value / total))) : 0;
}

export function noticeTarget(notice: Pick<Notice, "type" | "data">) {
  const data = notice.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const fields = data as Record<string, unknown>;
  const mappings = {
    friend_request_received: ["request", "requestId"],
    friend_request_accepted: ["profile", "userId"],
    group_ownership_transferred: ["group", "groupId"],
    friend_activity: ["profile", "actorId"],
    reward_earned: ["quest", "questId"],
    reward_redeemed: ["redemption", "redemptionId"],
  } as const;
  const mapping = mappings[notice.type as keyof typeof mappings];
  if (!Array.isArray(mapping)) return null;
  const id = fields[mapping[1]];
  return typeof id === "string" && id.trim() ? { kind: mapping[0], id } : null;
}
