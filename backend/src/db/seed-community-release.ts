import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";
import { hashPassword } from "../features/identity/credentials.js";
import { pairKey } from "../features/community/visibility.js";
import { currentWeek, currentDay } from "../features/league/periods.js";
import { leagueContext } from "../features/league/league.service.js";

type DemoPerson = { key: string; id: string };
/** Only named local fixtures are refreshed. Ordinary learners and presenter edits stay intact. */
export async function seedCommunityRelease(users: DemoPerson[], idFor: (key: string) => string, password: string, answerFor: (exercise: Prisma.ExerciseGetPayload<{include: {options: true}}>) => Prisma.InputJsonObject) {
  const showcase = users.find(u => u.key === "showcase")!;
  const minh = users.find(u => u.key === "minh")!;
  const linh = users.find(u => u.key === "linh")!;
  const an = users.find(u => u.key === "an")!;
  const privateUser = users.find(u => u.key === "private")!;
  const now = new Date(), week = currentWeek(now);
  const previousStart = new Date(week.startsAt.getTime()-7*86400000);
  const lessons = await prisma.lesson.findMany({ orderBy: [{ unit: { course: { order: "asc" } } }, { unit: { order: "asc" } }, { order: "asc" }], include: { exercises: { include: { options: true } } } });
  // Two actual completed lessons supply the previous-season result and weekly email.
  for (const [i,lesson] of lessons.slice(0,2).entries()) await prisma.lessonCompletion.updateMany({ where: { userId: showcase.id, lessonId: lesson.id }, data: { completedAt: new Date(previousStart.getTime()+(i+1)*86400000) } });
  // Seven distinct recent UTC days give the dedicated presentation account a
  // real derived streak, while the first two lessons retain last-season history.
  const today = currentDay(now).startsAt;
  const timeInDay = Math.max(0, now.getTime() - today.getTime() - 120000);
  for (const [i,lesson] of lessons.slice(2,9).entries()) await prisma.lessonCompletion.updateMany({ where: { userId: showcase.id, lessonId: lesson.id }, data: { completedAt: new Date(today.getTime() - (6-i)*86400000 + timeInDay) } });
  // Adoption of this dedicated fixture only: seed the first season before any membership exists.
  // Never reinitialize an account that has already participated in a season.
  if (!await prisma.leagueMembership.count({ where: { userId: showcase.id } })) {
    await prisma.leagueState.upsert({ where: { userId: showcase.id }, create: { userId: showcase.id, tierKey: "seedling" }, update: { tierKey: "seedling" } });
    const old = await prisma.leagueCohort.upsert({ where: { periodStart_tierKey_sequence: { periodStart: previousStart, tierKey: "seedling", sequence: 1000 } }, create: { periodStart: previousStart, tierKey: "seedling", sequence: 1000 }, update: {} });
    await prisma.leagueMembership.create({ data: { userId: showcase.id, cohortId: old.id, periodStart: previousStart } });
  }
  for (const lesson of lessons.slice(0,9)) {
    const completion = await prisma.lessonCompletion.findUniqueOrThrow({ where: { userId_lessonId: { userId: showcase.id,lessonId: lesson.id } } });
    await prisma.userAnswer.updateMany({ where: { userId: showcase.id, id: { in: lesson.exercises.map(ex => idFor(`showcase:answer:${ex.id}`)) } }, data: { createdAt: new Date(completion.completedAt.getTime()-1000) } });
  }
  const ctx = await leagueContext(showcase.id,now);
  const hash = await hashPassword(password);
  const weekly = await prisma.lessonCompletion.aggregate({ where: { userId: showcase.id, completedAt: { gte: week.startsAt, lte: now } }, _sum: { xpEarned: true } });
  const showcaseXp = weekly._sum.xpEarned ?? 0;
  const lessonXp = lessons.map(lesson => 10 + lesson.exercises.length * 2);
  let strongerCount = 0, strongerXp = 0;
  while (strongerCount < lessons.length && strongerXp <= showcaseXp) strongerXp += lessonXp[strongerCount++]!;
  let weakerCount = 0, weakerXp = 0;
  while (weakerCount < 2 && weakerXp + (lessonXp[weakerCount] ?? Infinity) < showcaseXp) weakerXp += lessonXp[weakerCount++]!;

  // Showcase +29 period-scoped synthetic learners =30, even after tier rollover.
  for (let i=0; i<29; i++) {
    const email = `demo.league.${week.key}.${String(i+1).padStart(2,"0")}@fluora.local`;
    const peer = await prisma.user.upsert({ where: { email }, create: { email, displayName: `Garden learner ${String(i+1).padStart(2,"0")} (demo)`, username: `league_${week.key.replace(/[^a-z0-9]/g, "_")}_${String(i+1).padStart(2,"0")}`, passwordHash: hash, emailVerifiedAt: now, settings: { create: { progressVisibility: "public", onboardingCompletedAt: now } } }, update: {} });
    await prisma.leagueState.upsert({ where: { userId: peer.id }, create: { userId: peer.id, tierKey: ctx.cohort.tierKey }, update: {} });
    await prisma.$transaction(async tx => {
      // Respect an existing cohort's ordinary members and concurrent first visits.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('fluora-weekly-league-v1'))`;
      const existing = await tx.leagueMembership.findUnique({ where: { userId_periodStart: { userId: peer.id, periodStart: week.startsAt } } });
      if (!existing && await tx.leagueMembership.count({ where: { cohortId: ctx.cohort.id } }) < 30) {
        await tx.leagueMembership.create({ data: { userId: peer.id, cohortId: ctx.cohort.id, periodStart: week.startsAt } });
      }
    });
    const completedCount = i < 8 ? strongerCount : Math.min(weakerCount, i%2+1);
    for (const [j,lesson] of lessons.slice(0,completedCount).entries()) {
      const completedAt = new Date(Math.max(week.startsAt.getTime(),now.getTime()-(i*120+j)*1000));
      for (const exercise of lesson.exercises) {
        const id = idFor(`cohort:${peer.id}:answer:${exercise.id}`);
        await prisma.userAnswer.upsert({ where: { id }, create: { id,userId: peer.id,exerciseId: exercise.id,answer: answerFor(exercise),isCorrect: true,score: exercise.type === "speaking" ? 80 : 100,feedback: "Seeded completed practice example.",createdAt: new Date(completedAt.getTime()-1000) }, update: { createdAt: new Date(completedAt.getTime()-1000) } });
      }
      await prisma.lessonCompletion.upsert({ where: { userId_lessonId: { userId: peer.id, lessonId: lesson.id } }, create: { userId: peer.id, lessonId: lesson.id, xpEarned: 10+lesson.exercises.length*2, completedAt: new Date(Math.max(week.startsAt.getTime(),now.getTime()-(i*120+j)*1000)) }, update: { completedAt: new Date(Math.max(week.startsAt.getTime(),now.getTime()-(i*120+j)*1000)) } });
    }
  }
  for (const [other,status,direction] of [[minh,"accepted","out"],[linh,"pending","in"],[an,"pending","out"],[privateUser,"declined","out"]] as const) {
    const from = direction === "in" ? other.id : showcase.id, to = direction === "in" ? showcase.id : other.id;
    await prisma.friendRequest.upsert({ where: { pairKey: pairKey(from,to) }, create: { requesterId: from, addresseeId: to, pairKey: pairKey(from,to), status, respondedAt: status === "accepted" ? now : null }, update: {} });
  }
  for (const groupIndex of [0,1]) {
    const groupId = idFor(`group:${groupIndex}`);
    await prisma.groupMembership.upsert({ where: { groupId_userId: { groupId, userId: showcase.id } }, create: { groupId, userId: showcase.id }, update: {} });
    const roomId = idFor(`group:${groupIndex}:room`);
    await prisma.roomParticipant.upsert({ where: { roomId_userId: { roomId,userId: showcase.id } }, create: { roomId,userId: showcase.id }, update: {} });
    const challenge = await prisma.groupChallenge.findUnique({ where: { groupId } });
    if (challenge) await prisma.challengeParticipant.upsert({ where: { challengeId_userId: { challengeId: challenge.id,userId: showcase.id } }, create: { challengeId: challenge.id,userId: showcase.id }, update: {} });
    for (const [i,lane] of ["todo","doing","done"].entries()) {
      const id = idFor(`showcase:task:${groupIndex}:${i}`);
      await prisma.groupPlanTask.upsert({ where: { id }, create: { id,groupId,createdById: showcase.id,title: ["Ask a new question","Practise with a buddy","Review the week"][i]!,lane,order: 1 }, update: {} });
      const noteId = idFor(`showcase:note:${groupIndex}:${i}`);
      await prisma.whiteboardNote.upsert({ where: { id: noteId }, create: { id: noteId,groupId,authorId: showcase.id,text: ["Keep practising a little every day.","Could you explain that again?","Share one useful phrase."][i]!,x: 70+i*140,y: 90+i*80,color: ["pink","blue","green"][i]! }, update: {} });
    }
  }
  // Earn the sample balance from source review outcomes, then snapshot real quest awards.
  const review = await prisma.reviewItem.findFirstOrThrow({ where: { userId: showcase.id } });
  const quest = await prisma.quest.findUniqueOrThrow({ where: { slug: "daily-review" } });
  for (let day=1;day<=14;day++) {
    const at = new Date(currentDay(now).startsAt.getTime()-day*86400000+3600000);
    const periodKey = at.toISOString().slice(0,10);
    for (let j=0;j<quest.target;j++) {
      const id = idFor(`showcase:source-review:${periodKey}:${j}`);
      await prisma.reviewOutcome.upsert({ where: { id }, create: { id,itemId: review.id,correct: true,createdAt: at }, update: {} });
    }
    const claim = await prisma.questClaim.upsert({ where: { userId_questId_periodKey: { userId: showcase.id,questId: quest.id,periodKey } }, create: { userId: showcase.id,questId: quest.id,periodKey,rewardGems: quest.rewardGems,claimedAt: at }, update: {} });
    await prisma.walletTransaction.upsert({ where: { questClaimId: claim.id }, create: { userId: showcase.id,questClaimId: claim.id,amount: claim.rewardGems,reason: "quest_reward",createdAt: claim.claimedAt }, update: {} });
  }
  for (const [key,slug,status] of [["frame","profile-frame","fulfilled"],["pending","streak-freeze","pending"],["refund","streak-freeze","cancelled"]] as const) {
    const reward = await prisma.reward.findUniqueOrThrow({ where: { slug } });
    const id = idFor(`showcase:redemption:${key}`);
    const redemption = await prisma.rewardRedemption.upsert({ where: { id }, create: { id,userId: showcase.id,rewardId: reward.id,costGems: reward.costGems,status,cancelledAt: status === "cancelled" ? now : null }, update: {} });
    await prisma.walletTransaction.upsert({ where: { redemptionId_reason: { redemptionId: id,reason: "redemption" } }, create: { userId: showcase.id,redemptionId: id,reason: "redemption",amount: -redemption.costGems }, update: {} });
    if (redemption.status === "cancelled") await prisma.walletTransaction.upsert({ where: { redemptionId_reason: { redemptionId: id,reason: "refund" } }, create: { userId: showcase.id,redemptionId: id,reason: "refund",amount: redemption.costGems }, update: {} });
  }
  await prisma.promotionalCampaign.upsert({ where: { slug: "community-season-v1" }, create: { slug: "community-season-v1",title: "Grow together this week",body: "Join the weekly League and practise with your study group.",publishedAt: now }, update: {} });
  // Fixture news/read states; changing opt-in later does not cause the seed to re-enable it.
  if ((await prisma.userSettings.findUnique({ where: { userId: showcase.id } }))?.notifyReminders) for (const [i,title] of ["Welcome to your demo garden","Your weekly learning plan is ready","A new study room is open"].entries()) {
    const dedupeKey = `demo:showcase:welcome:${i}`;
    await prisma.notification.upsert({ where: { userId_dedupeKey: { userId: showcase.id,dedupeKey } }, create: { userId: showcase.id,dedupeKey,type: "study_reminder",title,body: "Sample notification for the local showcase account.",readAt: i === 0 ? now : null }, update: {} });
  }
}
