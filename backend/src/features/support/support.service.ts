import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../db/prisma.js";

export type DeviceDetails = Record<string, string>;

export class SupportConflictError extends Error {}

const articles = [
  { id: "getting-started", category: "learning", title: "Getting started", body: "Choose a course, open a unit, and complete its lessons in order." },
  { id: "offline", category: "practice", title: "Offline lessons", body: "Downloaded lessons are stored on your device. Open Downloads in Practice to manage them." },
  { id: "account", category: "account", title: "Account help", body: "Open Profile to update your settings or contact support." },
];

export function listArticles(category?: string, query?: string) {
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  return { articles: articles.filter(article => (!category || article.category === category) && (!query || normalize(`${article.title} ${article.body}`).includes(normalize(query)))) };
}

export async function listRequests(userId: string) {
  return { requests: await prisma.supportRequest.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }) };
}

export async function listRequestSummaries(userId: string) {
  const requests = await prisma.supportRequest.findMany({
    where: { userId },
    select: { id: true, message: true, status: true, createdAt: true, updatedAt: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return { requests };
}

export function getRequest(userId: string, id: string) {
  return prisma.supportRequest.findFirst({ where: { id, userId } });
}

export async function createRequest(userId: string, input: { message: string; screenshot?: string; deviceDetails: DeviceDetails }) {
  return { request: await prisma.supportRequest.create({ data: { userId, ...input } }) };
}

export async function updateRequest(userId: string, id: string, input: { message?: string; screenshot?: string | null; deviceDetails?: DeviceDetails }) {
  const existing = await prisma.supportRequest.findFirst({ where: { id, userId }, select: { status: true } });
  if (!existing) return null;
  if (existing.status !== "open") throw new SupportConflictError("Only open requests can be edited.");
  const [request] = await prisma.supportRequest.updateManyAndReturn({ where: { id, userId, status: "open" }, data: input });
  if (!request) throw new SupportConflictError("The request is no longer open.");
  return { request };
}

export async function deleteRequest(userId: string, id: string) {
  const existing = await prisma.supportRequest.findFirst({ where: { id, userId }, select: { status: true } });
  if (!existing) return null;
  if (existing.status !== "open") throw new SupportConflictError("Only open requests can be cancelled.");
  const result = await prisma.supportRequest.deleteMany({ where: { id, userId, status: "open" } });
  if (!result.count) throw new SupportConflictError("The request is no longer open.");
  return { deleted: true };
}

export async function createExport(userId: string) {
  const job = await prisma.dataExportRequest.create({ data: { userId } });
  return { exportId: job.id, status: job.status };
}

export async function listExports(userId: string) {
  return { exports: await prisma.dataExportRequest.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }) };
}

export async function getExport(userId: string, id: string) {
  const job = await prisma.dataExportRequest.findFirst({ where: { id, userId } });
  return job ? { export: job } : null;
}

export async function deleteExport(userId: string, id: string) {
  const result = await prisma.dataExportRequest.deleteMany({ where: { id, userId } });
  return result.count ? { deleted: true } : null;
}

export async function downloadExport(userId: string, id: string) {
  return prisma.$transaction(async tx => {
    const job = await tx.dataExportRequest.findFirst({ where: { id, userId } });
    if (!job) return null;
    if (job.status !== "ready") throw new SupportConflictError("The export is not ready.");
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        username: true,
        profileSetupCompleted: true,
        termsAcceptedVersion: true,
        termsAcceptedAt: true,
        privacyAcceptedVersion: true,
        privacyAcceptedAt: true,
        bio: true,
        avatarUrl: true,
        emailVerifiedAt: true,
        createdAt: true,
        updatedAt: true,
        settings: true,
        leagueState: true,
        leagueMemberships: { include: { cohort: { select: { periodStart: true, tierKey: true, sequence: true, settledAt: true } } } },
        weeklySummaryDeliveries: { select: { periodStart: true, status: true, attemptedAt: true, acceptedAt: true, errorCode: true } },
        dataExportRequests: { orderBy: { createdAt: "asc" } },
        enrollments: { orderBy: { createdAt: "asc" } },
        writingDrafts: { orderBy: { createdAt: "asc" }, include: { versions: { orderBy: { version: "asc" } } } },
        practiceSessions: { orderBy: { createdAt: "asc" } },
        placementAttempts: { orderBy: { createdAt: "asc" } },
        supportRequests: { orderBy: { createdAt: "asc" } },
        vocabularySets: {
          orderBy: { createdAt: "asc" },
          include: { cards: { orderBy: { createdAt: "asc" } } },
        },
        bookmarks: { orderBy: { createdAt: "asc" } },
        readingProgress: { orderBy: { createdAt: "asc" } },
        reviewItems: {
          orderBy: { createdAt: "asc" },
            include: { outcomes: { orderBy: { createdAt: "asc" }, select: { id: true, itemId: true, correct: true, createdAt: true } } },
        },
        answers: { orderBy: { createdAt: "asc" } },
        lessonCompletions: { orderBy: { completedAt: "asc" } },
        plannerEntries: { orderBy: { createdAt: "asc" } },
        learningEvidence: {
          orderBy: { createdAt: "asc" },
          include: { goal: { select: { slug: true, title: true, skill: true, description: true } } },
        },
        missionCompletions: {
          orderBy: { completedAt: "asc" },
          include: { mission: { select: { slug: true, title: true, description: true } } },
        },
        misconceptionStates: true,
        sentFriendRequests: { orderBy: { createdAt: "asc" } },
        receivedFriendRequests: { orderBy: { createdAt: "asc" } },
        notifications: { orderBy: { createdAt: "asc" } },
        groupMemberships: {
          orderBy: { joinedAt: "asc" },
          include: { group: { select: { id: true, name: true, goal: true, topic: true, visibility: true, createdAt: true } } },
        },
        groupPosts: {
          orderBy: { createdAt: "asc" },
          include: { group: { select: { id: true, name: true } } },
        },
        groupComments: { orderBy: { createdAt: "asc" } },
        challengeParticipations: {
          orderBy: { joinedAt: "asc" },
          include: { challenge: { select: { id: true, title: true, metric: true, target: true, startsAt: true, endsAt: true } } },
        },
        hostedRooms: {
          orderBy: { createdAt: "asc" },
          include: {
            group: { select: { id: true, name: true } },
            polls: {
              orderBy: { createdAt: "asc" },
              include: { choices: { orderBy: { order: "asc" } } },
            },
          },
        },
        roomParticipations: { orderBy: { joinedAt: "asc" } },
        roomMessages: { orderBy: { createdAt: "asc" } },
        pollVotes: {
          orderBy: { createdAt: "asc" },
          include: {
            poll: { select: { id: true, question: true } },
            choice: { select: { id: true, label: true, order: true } },
          },
        },
        peerReviewComments: {
          orderBy: { createdAt: "asc" },
          include: { submission: { select: { id: true, slug: true, title: true } } },
        },
        planTasks: {
          orderBy: { createdAt: "asc" },
          include: { group: { select: { id: true, name: true } } },
        },
        whiteboardNotes: {
          orderBy: { createdAt: "asc" },
          include: { group: { select: { id: true, name: true } } },
        },
        questClaims: {
          orderBy: { claimedAt: "asc" },
          include: { quest: { select: { slug: true, title: true, metric: true, target: true, rewardGems: true } } },
        },
        achievements: {
          orderBy: { earnedAt: "asc" },
          include: { achievement: { select: { slug: true, title: true, description: true, metric: true, target: true } } },
        },
        redemptions: {
          orderBy: { createdAt: "asc" },
          include: { reward: { select: { slug: true, name: true, description: true, kind: true, fulfillment: true } } },
        },
        walletTransactions: { orderBy: { createdAt: "asc" } },
        tutorConversations: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            version: true,
            kind: true,
            title: true,
            saved: true,
            status: true,
            currentTurnKey: true,
            lastActivityAt: true,
            createdAt: true,
            updatedAt: true,
            scenario: { select: { slug: true, title: true } },
            messages: {
              orderBy: { createdAt: "asc" },
              select: { id: true, version: true, role: true, body: true, context: true, feedback: true, provenance: true, turnKey: true, replyToId: true, editedAt: true, createdAt: true },
            },
          },
        },
        tutorNotes: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!user) return null;
    return { version: 4, generatedAt: new Date().toISOString(), semantics: { snapshot: "download_time", recordings: "device_only", retention: "until_cancelled_or_account_deleted" }, user };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}
