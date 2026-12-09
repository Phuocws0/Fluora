import type { Request, Response } from "express";
import { currentUserId } from "../../http/auth.js";
import { readBody, readInt, readOptionalText, readQueryText, readText, readUuidParam } from "../../http/validation.js";
import * as service from "./sessions.service.js";

const id = (request: Request) => readUuidParam(request.params.draftId, "draftId");
export async function sessions(request: Request, response: Response) {
  response.json(await service.listSessions(currentUserId(response), readQueryText(request.query, "toolId", {max: 30}), readQueryText(request.query, "mode", {max: 30}), readQueryText(request.query, "contentVersion", {max: 6})));
}
export async function session(request: Request, response: Response) { response.json(await service.getSession(currentUserId(response), readUuidParam(request.params.sessionId, "sessionId"))); }
export async function createSession(request: Request, response: Response) {
  const body = readBody(request.body, ["toolId", "contentVersion", "input"]);
  response.status(201).json(await service.createSession(currentUserId(response), readText(body, "toolId", { max: 30 }), readInt(body, "contentVersion", { min: 1, max: 100000 }), body.input));
}
export async function deleteSession(request: Request, response: Response) { response.json(await service.deleteSession(currentUserId(response), readUuidParam(request.params.sessionId, "sessionId"))); }
export async function drafts(_request: Request, response: Response) { response.json(await service.listDrafts(currentUserId(response))); }
export async function draft(request: Request, response: Response) { response.json(await service.getDraft(currentUserId(response), id(request))); }
export async function createDraft(request: Request, response: Response) {
  const body = readBody(request.body, ["title", "text", "clientDraftId"]);
  response.status(201).json(await service.createDraft(currentUserId(response), readText(body, "title", { max: 120 }), readText(body, "text", { min: 0, max: 5000 }), body.clientDraftId === undefined ? undefined : readUuidParam(body.clientDraftId, "clientDraftId")));
}
export async function reviseDraft(request: Request, response: Response) {
  const body = readBody(request.body, ["expectedVersion", "text", "title"]);
  response.status(201).json(await service.reviseDraft(currentUserId(response), id(request), readInt(body, "expectedVersion", { min: 1, max: 100000 }), readText(body, "text", { min: 0, max: 5000 }), readOptionalText(body, "title", { max: 120 })));
}
export async function reviewDraft(request: Request, response: Response) {
  const body = readBody(request.body, ["version", "source", "rubric"]);
  response.json(await service.reviewDraft(currentUserId(response), id(request), readInt(body, "version", { min: 1, max: 100000 }), { source: body.source, ...(body.rubric === undefined ? {} : { rubric: body.rubric }) }));
}
export async function deleteDraft(request: Request, response: Response) { response.json(await service.deleteDraft(currentUserId(response), id(request))); }
export async function comprehension(request: Request, response: Response) {
  response.status(201).json(await service.answerComprehension(currentUserId(response), readUuidParam(request.params.storyId, "storyId"), request.body));
}
