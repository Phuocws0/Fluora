import { prisma } from "../../db/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../http/errors.js";

const include = { course: { select: { id: true, title: true, isPublished: true } }, path: { select: { id: true, title: true, isPublished: true } } } satisfies Prisma.EnrollmentInclude;
type Row = Prisma.EnrollmentGetPayload<{ include: typeof include }>;
function present(row: Row) {
  return { ...row, available: row.course.isPublished && (!row.path || row.path.isPublished) };
}
const missing = () => new HttpError(404, "NOT_FOUND", "Enrollment or published learning content not found.");

async function validateContent(tx: Prisma.TransactionClient, courseId: string, pathId: string | null) {
  const course = await tx.course.findFirst({ where: { id: courseId, isPublished: true }, select: { id: true } });
  if (!course) throw missing();
  if (pathId && !await tx.learningPath.findFirst({ where: { id: pathId, courseId, isPublished: true }, select: { id: true } })) throw missing();
}

export async function listEnrollments(userId: string) {
  const rows = await prisma.enrollment.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, include });
  return { enrollments: rows.map(present) };
}

export async function createEnrollment(userId: string, courseId: string, pathId: string | null) {
  return prisma.$transaction(async tx => {
    // Serialize selection changes across devices; the partial unique index is the final guard.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
    await validateContent(tx, courseId, pathId);
    if (await tx.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } })) throw new HttpError(409, "ALREADY_ENROLLED", "Select the existing enrollment instead.");
    await tx.enrollment.updateMany({ where: { userId, selected: true }, data: { selected: false } });
    return { enrollment: present(await tx.enrollment.create({ data: { userId, courseId, pathId }, include })) };
  });
}

export async function updateEnrollment(userId: string, id: string, input: { selected?: boolean; pathId?: string | null }) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
    const row = await tx.enrollment.findFirst({ where: { id, userId } });
    if (!row) throw missing();
    if (input.selected === true || input.pathId !== undefined) await validateContent(tx, row.courseId, input.pathId === undefined ? row.pathId : input.pathId);
    if (input.selected === true) await tx.enrollment.updateMany({ where: { userId, selected: true }, data: { selected: false } });
    return { enrollment: present(await tx.enrollment.update({ where: { id }, data: input, include })) };
  });
}

export async function deleteEnrollment(userId: string, id: string) {
  const result = await prisma.enrollment.deleteMany({ where: { id, userId } });
  if (!result.count) throw missing();
  return { deleted: true };
}
