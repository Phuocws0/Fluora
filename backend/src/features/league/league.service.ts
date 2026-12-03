import { prisma } from "../../db/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { userSummarySelect } from "../community/user-summary.js";
import { friendIds, progressVisibleTo } from "../community/visibility.js";
import { lifetimeXp } from "./activity.js";
import { currentWeek } from "./periods.js";
import { TIERS, tierFor } from "./tiers.js";

export type LeaderboardScope = "league" | "friends";
const WEEK = 7 * 86400000;
export const LEAGUE_RULES = { version: "weekly-top10-v1", promotionMode: "weekly_top10", cutoff: 10, cohortCapacity: 30, timezone: "UTC", demotion: false, tieBreak: ["weeklyXp_desc", "lastXpAt_asc", "userId_asc"] } as const;
const tierByKey = (key: string) => TIERS.find(tier => tier.key === key) ?? TIERS[0]!;

/** Canonical ordering never depends on a viewer's visibility or mutable display name. */
export function rankScores(rows: { userId: string; weeklyXp: number; lastXpAt: Date | null }[]) {
  return [...rows].sort((a,b) => b.weeklyXp-a.weeklyXp || (a.lastXpAt?.getTime() ?? Infinity)-(b.lastXpAt?.getTime() ?? Infinity) || (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0))
    .map((row,index) => ({ ...row, rank: index+1 }));
}

async function scores(db: Prisma.TransactionClient, ids: string[], from: Date) {
  const rows = await db.lessonCompletion.groupBy({ by: ["userId"], where: { userId: { in: ids }, completedAt: { gte: from, lt: new Date(from.getTime()+WEEK) } }, _sum: { xpEarned: true }, _max: { completedAt: true } });
  const values = new Map(rows.map(row => [row.userId, row]));
  return rankScores(ids.map(userId => ({ userId, weeklyXp: values.get(userId)?._sum.xpEarned ?? 0, lastXpAt: values.get(userId)?._max.completedAt ?? null })));
}

/** Small demo cohorts share one short DB lock for join/rollover; no network or nested tx inside. */
export async function leagueContext(userId: string, now = new Date()) {
  const week = currentWeek(now);
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('fluora-weekly-league-v1'))`;
    const expired = await tx.leagueCohort.findMany({ where: { periodStart: { lt: week.startsAt }, settledAt: null }, orderBy: [{ periodStart: "asc" }, { id: "asc" }], include: { memberships: true } });
    for (const cohort of expired) {
      const ranked = await scores(tx, cohort.memberships.map(m => m.userId), cohort.periodStart);
      const next = TIERS[TIERS.findIndex(t => t.key === cohort.tierKey)+1];
      for (const row of ranked) {
        const promotedTo = row.rank <= 10 && row.weeklyXp > 0 && next ? next.key : null;
        await tx.leagueMembership.update({ where: { userId_periodStart: { userId: row.userId, periodStart: cohort.periodStart } }, data: { rank: row.rank, weeklyXp: row.weeklyXp, promotedTo, settledAt: now } });
        if (promotedTo) await tx.leagueState.update({ where: { userId: row.userId }, data: { tierKey: promotedTo } });
      }
      await tx.leagueCohort.update({ where: { id: cohort.id }, data: { settledAt: now } });
    }
    let state = await tx.leagueState.findUnique({ where: { userId } });
    if (!state) {
      const total = await tx.lessonCompletion.aggregate({ where: { userId }, _sum: { xpEarned: true } });
      state = await tx.leagueState.create({ data: { userId, tierKey: tierFor(total._sum.xpEarned ?? 0).tier.key } });
    }
    let membership = await tx.leagueMembership.findUnique({ where: { userId_periodStart: { userId, periodStart: week.startsAt } } });
    if (!membership) {
      const latest = await tx.leagueCohort.findFirst({ where: { periodStart: week.startsAt, tierKey: state.tierKey }, orderBy: { sequence: "desc" }, include: { _count: { select: { memberships: true } } } });
      const cohort = latest && latest._count.memberships < 30 ? latest : await tx.leagueCohort.create({ data: { periodStart: week.startsAt, tierKey: state.tierKey, sequence: (latest?.sequence ?? 0)+1 } });
      membership = await tx.leagueMembership.create({ data: { userId, cohortId: cohort.id, periodStart: week.startsAt } });
    }
    const cohort = await tx.leagueCohort.findUniqueOrThrow({ where: { id: membership.cohortId } });
    const members = await tx.leagueMembership.findMany({ where: { cohortId: cohort.id }, select: { userId: true } });
    const previous = await tx.leagueMembership.findFirst({ where: { userId, settledAt: { not: null } }, orderBy: { periodStart: "desc" }, select: { periodStart: true, rank: true, weeklyXp: true, promotedTo: true, cohort: { select: { tierKey: true } } } });
    return { week, cohort, ranked: await scores(tx, members.map(m => m.userId), week.startsAt), previous, serverNow: now };
  }, { timeout: 20000 });
}

export async function leaderboard(userId: string, scope: LeaderboardScope) {
  const ctx = await leagueContext(userId);
  // Friends use the same score/tie rule but are independent of cohort membership.
  const friends = scope === "friends" ? await friendIds(userId) : [];
  const entriesRanked = scope === "friends" ? await prisma.$transaction(tx => scores(tx, [userId, ...friends], ctx.week.startsAt)) : ctx.ranked;
  const visible = await progressVisibleTo(userId, entriesRanked.map(r => r.userId));
  const users = new Map((await prisma.user.findMany({ where: { id: { in: [...visible] } }, select: userSummarySelect })).map(u => [u.id,u]));
  const entries = entriesRanked.filter(r => visible.has(r.userId) && (r.rank <= 50 || r.userId === userId)).map(r => ({ rank: r.rank, user: users.get(r.userId)!, weeklyXp: r.weeklyXp, isCurrentUser: r.userId === userId }));
  return { period: { startsAt: ctx.week.startsAt, endsAt: ctx.week.endsAt }, serverNow: ctx.serverNow, rules: LEAGUE_RULES, scope, entries };
}

export async function currentLeague(userId: string) {
  const ctx = await leagueContext(userId);
  const tier = tierByKey(ctx.cohort.tierKey);
  const nextTier = TIERS[TIERS.findIndex(t => t.key === tier.key)+1] ?? null;
  const mine = ctx.ranked.find(r => r.userId === userId)!;
  const totalXp = (await lifetimeXp([userId])).get(userId) ?? 0;
  return { league: { tier, nextTier, totalXp, xpToNextTier: null, weeklyXp: mine.weeklyXp, rank: mine.rank, cohortSize: ctx.ranked.length, period: { startsAt: ctx.week.startsAt, endsAt: ctx.week.endsAt }, serverNow: ctx.serverNow, rules: LEAGUE_RULES, inPromotionZone: !!nextTier && mine.rank <= 10 && mine.weeklyXp > 0, previousSeason: ctx.previous ? { ...ctx.previous, promotedTier: ctx.previous.promotedTo ? tierByKey(ctx.previous.promotedTo) : null } : null } };
}
