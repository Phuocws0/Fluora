import { Router } from "express";
import { requireUser } from "../../http/auth.js";
import * as controller from "./tutor.controller.js";
import { HttpError, sendError } from "../../http/errors.js";
import type { ErrorRequestHandler } from "express";

const tutorRouter = Router();
const chat = "/tutor/chats/:chatId";
const note = "/tutor/notes/:noteId";

tutorRouter.get("/tutor/status", requireUser, controller.getStatus);
tutorRouter.get("/tutor/role-plays", requireUser, controller.listRolePlays);

tutorRouter.get("/tutor/chats", requireUser, controller.listChats);
tutorRouter.post("/tutor/chats", requireUser, controller.createChat);
tutorRouter.delete("/tutor/chats", requireUser, controller.clearChats);
tutorRouter.get(chat, requireUser, controller.getChat);
tutorRouter.patch(chat, requireUser, controller.updateChat);
tutorRouter.delete(chat, requireUser, controller.deleteChat);

tutorRouter.post(`${chat}/messages`, requireUser, controller.sendMessage);
tutorRouter.patch(`${chat}/messages/:messageId`, requireUser, controller.updateMessage);
tutorRouter.delete(`${chat}/messages/:messageId`, requireUser, controller.deleteMessage);
tutorRouter.get(`${chat}/hints`, requireUser, controller.getHint);

tutorRouter.get("/tutor/notes", requireUser, controller.listNotes);
tutorRouter.post("/tutor/notes", requireUser, controller.createNote);
tutorRouter.get(`${note}/source`, requireUser, controller.getNoteSource);
tutorRouter.get(note, requireUser, controller.getNote);
tutorRouter.patch(note, requireUser, controller.updateNote);
tutorRouter.delete(note, requireUser, controller.deleteNote);

// Prisma diagnostics can embed query data. Keep private chat text out of the server log.
const tutorFailure: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (error instanceof HttpError || response.headersSent) { next(error); return; }
  const name = error instanceof Error ? error.name : "unknown error";
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (["P2003", "P2025"].includes(code)) { sendError(response, 404, "NOT_FOUND", "This tutor record no longer exists."); return; }
  const frames = error instanceof Error ? error.stack?.split("\n").filter(line => /^\s+at /.test(line)).slice(0, 3).join("\n") : "";
  console.error("Tutor request failed:", name, /^P\d{4}$/.test(code) ? code : "", frames);
  if (name.startsWith("Prisma")) sendError(response, 503, "TUTOR_STORAGE_UNAVAILABLE", "Could not save this tutor change. Refresh and try again.");
  else sendError(response, 500, "INTERNAL_SERVER_ERROR", "Could not complete this tutor request.");
};
tutorRouter.use(tutorFailure);

export { tutorRouter };
