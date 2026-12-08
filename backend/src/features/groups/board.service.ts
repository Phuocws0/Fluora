import { prisma } from "../../db/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../http/errors.js";
import { userSummarySelect } from "../community/user-summary.js";
import { withGroupMutation, loadGroupForMember, type GroupAccess } from "./access.js";

export const TASK_LANES = ["todo", "doing", "done"] as const;
export const NOTE_COLORS = ["yellow", "green", "blue", "pink"] as const;

export type TaskLane = (typeof TASK_LANES)[number];
export type TaskUpdate = { title?: string; lane?: TaskLane; order?: number; expectedVersion?: number };
export type NoteInput = { text: string; x?: number; y?: number; color?: (typeof NOTE_COLORS)[number] };

const taskSelect = {
  id: true,
  version: true,
  title: true,
  lane: true,
  order: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: userSummarySelect },
} satisfies Prisma.GroupPlanTaskSelect;

const noteSelect = {
  id: true,
  version: true,
  text: true,
  x: true,
  y: true,
  color: true,
  authorId: true,
  createdAt: true,
  updatedAt: true,
  author: { select: userSummarySelect },
} satisfies Prisma.WhiteboardNoteSelect;

type TaskRow = Prisma.GroupPlanTaskGetPayload<{ select: typeof taskSelect }>;
type NoteRow = Prisma.WhiteboardNoteGetPayload<{ select: typeof noteSelect }>;

function toTask({ createdById, ...task }: TaskRow, userId: string, access: GroupAccess) {
  const canEdit = createdById === userId || access.isOwner;
  return { ...task, canEdit, canDelete: canEdit };
}

function toNote({ authorId, ...note }: NoteRow, userId: string, access: GroupAccess) {
  return { ...note, canEdit: authorId === userId, canDelete: authorId === userId || access.isOwner };
}

function assertVersion(actual: number, expected?: number) {
  if (expected !== undefined && actual !== expected) throw new HttpError(409, "STALE_VERSION", "This item changed on another device. Close and reopen the editor to load the latest version.");
}
async function normalizeLane(db: Prisma.TransactionClient, groupId: string, lane: string, movedId?: string, position?: number) {
  const rows = await db.groupPlanTask.findMany({ where: { groupId, lane }, orderBy: [{ order: "asc" }, { id: "asc" }], select: { id: true, order: true } });
  const ids = rows.filter(r => r.id !== movedId).map(r => r.id);
  if (movedId) ids.splice(Math.min(position ?? ids.length, ids.length), 0, movedId);
  for (const [order,id] of ids.entries()) {
    if (rows.find(r => r.id === id)?.order !== order) await db.groupPlanTask.update({ where: { id }, data: { order, version: { increment: 1 } } });
  }
}

export async function listTasks(userId: string, groupId: string) {
  const access = await loadGroupForMember(groupId, userId);
  const rows = await prisma.groupPlanTask.findMany({ where: { groupId }, orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: taskSelect });
  const laneIndex = (lane: string) => TASK_LANES.indexOf(lane as TaskLane);
  rows.sort((a, b) => laneIndex(a.lane) - laneIndex(b.lane));
  return { tasks: rows.map((row) => toTask(row, userId, access)) };
}

export async function createTask(userId: string, groupId: string, input: { title: string; lane: TaskLane }) {
  return withGroupMutation(groupId, async db => {
    const access = await loadGroupForMember(groupId,userId,db);
    await normalizeLane(db,groupId,input.lane);
    const order = await db.groupPlanTask.count({ where: { groupId, lane: input.lane } });
    const task = await db.groupPlanTask.create({ data: { ...input, groupId, createdById: userId, order }, select: taskSelect });
    return { task: toTask(task,userId,access) };
  });
}

/** Members can move/reorder; creator or owner can rename/delete. */
export async function updateTask(userId: string, groupId: string, taskId: string, input: TaskUpdate) {
  return withGroupMutation(groupId, async db => {
    const access = await loadGroupForMember(groupId,userId,db);
    const task = await db.groupPlanTask.findFirst({ where: { id: taskId, groupId } });
    if (!task) throw new HttpError(404,"NOT_FOUND","Task not found.");
    assertVersion(task.version,input.expectedVersion);
    if (input.title !== undefined && task.createdById !== userId && !access.isOwner) throw new HttpError(403,"AUTHOR_ONLY","Only the task creator or the group owner can rename it.");
    const lane = input.lane ?? task.lane;
    await db.groupPlanTask.update({ where: { id: taskId }, data: { title: input.title, lane, version: { increment: 1 } } });
    if (lane !== task.lane) await normalizeLane(db,groupId,task.lane);
    if (input.order !== undefined || lane !== task.lane) await normalizeLane(db,groupId,lane,taskId,input.order);
    return { task: toTask(await db.groupPlanTask.findUniqueOrThrow({ where: { id: taskId }, select: taskSelect }),userId,access) };
  });
}
export async function deleteTask(userId: string, groupId: string, taskId: string, expectedVersion?: number) {
  return withGroupMutation(groupId, async db => {
    const access = await loadGroupForMember(groupId,userId,db);
    const task = await db.groupPlanTask.findFirst({ where: { id: taskId, groupId } });
    if (!task) throw new HttpError(404,"NOT_FOUND","Task not found.");
    if (task.createdById !== userId && !access.isOwner) throw new HttpError(403,"AUTHOR_ONLY","Only the task creator or the group owner can delete it.");
    assertVersion(task.version, expectedVersion);
    await db.groupPlanTask.delete({ where: { id: taskId } });
    await normalizeLane(db,groupId,task.lane);
    return { deleted: true };
  });
}

export async function listNotes(userId: string, groupId: string) {
  const access = await loadGroupForMember(groupId, userId);
  const rows = await prisma.whiteboardNote.findMany({ where: { groupId }, orderBy: { createdAt: "asc" }, select: noteSelect });
  return { notes: rows.map((row) => toNote(row, userId, access)) };
}

export async function createNote(userId: string, groupId: string, input: NoteInput) {
  return withGroupMutation(groupId, async db => {
    const access = await loadGroupForMember(groupId,userId,db);
    const note = await db.whiteboardNote.create({ data: { ...input, groupId, authorId: userId }, select: noteSelect });
    return { note: toNote(note,userId,access) };
  });
}
export async function updateNote(userId: string, groupId: string, noteId: string, input: Partial<NoteInput> & { expectedVersion?: number }) {
  return withGroupMutation(groupId, async db => {
    const access = await loadGroupForMember(groupId,userId,db);
    const note = await db.whiteboardNote.findFirst({ where: { id: noteId, groupId } });
    if (!note) throw new HttpError(404,"NOT_FOUND","Note not found.");
    if (note.authorId !== userId) throw new HttpError(403,"AUTHOR_ONLY","Only the author can edit or move this note.");
    const { expectedVersion, ...fields } = input;
    assertVersion(note.version,expectedVersion);
    const updated = await db.whiteboardNote.update({ where: { id: noteId }, data: { ...fields, version: { increment: 1 } }, select: noteSelect });
    return { note: toNote(updated,userId,access) };
  });
}
export async function deleteNote(userId: string, groupId: string, noteId: string, expectedVersion?: number) {
  return withGroupMutation(groupId, async db => {
    const access = await loadGroupForMember(groupId,userId,db);
    const note = await db.whiteboardNote.findFirst({ where: { id: noteId, groupId } });
    if (!note) throw new HttpError(404,"NOT_FOUND","Note not found.");
    if (note.authorId !== userId && !access.isOwner) throw new HttpError(403,"AUTHOR_ONLY","Only the author or owner can delete this note.");
    assertVersion(note.version, expectedVersion);
    await db.whiteboardNote.delete({ where: { id: noteId } });
    return { deleted: true };
  });
}
