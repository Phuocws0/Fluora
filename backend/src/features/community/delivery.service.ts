import nodemailer from "nodemailer";
import { prisma } from "../../db/prisma.js";
import { currentWeek } from "../league/periods.js";
import { notify } from "./notifications.service.js";

const WEEK = 7 * 86400000;
import { mailSettings } from "./mail-config.js";

/** Each curated campaign snapshots the consenting recipients once; opt-in doesn't replay old news. */
export async function dispatchCampaigns(now = new Date()): Promise<void> {
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('fluora-news-dispatch'))`;
    const campaigns = await tx.promotionalCampaign.findMany({ where: { dispatchedAt: null, publishedAt: { lte: now } }, orderBy: { publishedAt: "asc" }, take: 10 });
    for (const campaign of campaigns) {
      const recipients = await tx.userSettings.findMany({ where: { notifyPromotionalNews: true }, select: { userId: true } });
      for (const { userId } of recipients) await notify({ userId, type: "promotional_news", title: campaign.title, body: campaign.body, data: { campaignId: campaign.id }, dedupeKey: `campaign:${campaign.id}` }, tx);
      await tx.promotionalCampaign.update({ where: { id: campaign.id }, data: { dispatchedAt: now } });
    }
  }, { timeout: 20000 });
}

/** Once-per-user/finished-UTC-week. SMTP I/O never holds a wallet or database transaction. */
export async function sendWeeklySummaries(now = new Date()): Promise<void> {
  const config = mailSettings();
  if (!config.configured) return;
  const periodStart = new Date(currentWeek(now).startsAt.getTime()-WEEK);
  const periodEnd = new Date(periodStart.getTime()+WEEK);
  const recipients = await prisma.user.findMany({ where: { emailVerifiedAt: { not: null }, settings: { is: { notifyWeeklySummaryEmail: true } } }, select: { id: true } });
  // A crashed process may have submitted SMTP before recording acceptance. Never blind resend.
  await prisma.weeklySummaryDelivery.updateMany({ where: { status: "sending", attemptedAt: { lt: new Date(now.getTime()-120000) } }, data: { status: "unknown", errorCode: "INTERRUPTED_SUBMISSION" } });
  for (const { id: userId } of recipients) {
    const claimed = await prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`weekly-mail:${userId}`}))`;
      const existing = await tx.weeklySummaryDelivery.findUnique({ where: { userId_periodStart: { userId, periodStart } } });
      if (existing && (existing.status !== "failed" || (existing.attemptedAt && now.getTime()-existing.attemptedAt.getTime() < 60000))) return null;
      return tx.weeklySummaryDelivery.upsert({ where: { userId_periodStart: { userId, periodStart } }, create: { userId, periodStart, status: "sending", attemptedAt: now }, update: { status: "sending", attemptedAt: now, errorCode: null } });
    });
    if (!claimed) continue;
    // Recheck permission after claiming; the generated content is bounded and never logged.
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerifiedAt: true, settings: { select: { notifyWeeklySummaryEmail: true } } } });
    if (!user?.emailVerifiedAt || !user.settings?.notifyWeeklySummaryEmail) {
      await prisma.weeklySummaryDelivery.updateMany({ where: { id: claimed.id }, data: { status: "cancelled", errorCode: "CONSENT_REVOKED" } });
      continue;
    }
    const aggregate = await prisma.lessonCompletion.aggregate({ where: { userId, completedAt: { gte: periodStart, lt: periodEnd } }, _sum: { xpEarned: true }, _count: { id: true } });
    const transporter = nodemailer.createTransport({ host: config.host, port: config.port, secure: false, ignoreTLS: true, connectionTimeout: 3000, greetingTimeout: 3000, socketTimeout: 5000, logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true });
    try {
      const info = await transporter.sendMail({ from: "Fluora demo <no-reply@fluora.local>", to: user.email, messageId: `<weekly-${claimed.id}@fluora.local>`, subject: `Your Fluora week: ${periodStart.toISOString().slice(0,10)}`, text: `Fluora weekly summary (local demo inbox)\nUTC period: ${periodStart.toISOString()} to ${periodEnd.toISOString()}\nLessons completed: ${aggregate._count.id}\nXP earned: ${aggregate._sum.xpEarned ?? 0}\nThis is a local SMTP preview, not proof of Internet delivery.` });
      const accepted = info.accepted.length > 0;
      await prisma.weeklySummaryDelivery.updateMany({ where: { id: claimed.id }, data: { status: accepted ? "accepted_by_smtp" : "failed", acceptedAt: accepted ? new Date() : null, errorCode: accepted ? null : "RECIPIENT_REJECTED" } });
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "UNKNOWN";
      const command = typeof error === "object" && error !== null && "command" in error ? String(error.command) : "";
      const definitelyNotSent = ["ECONNECTION", "EDNS", "EAUTH", "EENVELOPE"].includes(code) || (command === "CONN" && ["ESOCKET", "ETIMEDOUT"].includes(code));
      await prisma.weeklySummaryDelivery.updateMany({ where: { id: claimed.id }, data: { status: definitelyNotSent ? "failed" : "unknown", errorCode: definitelyNotSent ? "SMTP_UNAVAILABLE" : "SMTP_OUTCOME_UNKNOWN" } });
    } finally { transporter.close(); }
  }
}

export async function deliveryStatus(userId: string) {
  const { configured, channel } = mailSettings();
  const deliveries = await prisma.weeklySummaryDelivery.findMany({ where: { userId }, orderBy: { periodStart: "desc" }, take: 12, select: { id: true, periodStart: true, status: true, attemptedAt: true, acceptedAt: true, errorCode: true } });
  const preferences = await prisma.userSettings.findUnique({ where: { userId }, select: { notifyWeeklySummaryEmail: true } });
  return { configured, channel, enabled: preferences?.notifyWeeklySummaryEmail ?? false, deliveries };
}

export function startNotificationJobs(): () => void {
  if (process.env.NOTIFICATION_JOBS_ENABLED === "false") return () => {};
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await dispatchCampaigns(); await sendWeeklySummaries(); }
    catch { console.warn("Notification jobs could not complete; check database availability."); }
    finally { running = false; }
  };
  const first = setTimeout(() => void tick(), 1000);
  const interval = setInterval(() => void tick(), 60000);
  first.unref(); interval.unref();
  return () => { clearTimeout(first); clearInterval(interval); };
}
