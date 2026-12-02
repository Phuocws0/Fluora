import type { Request, Response } from "express";
import { currentUserId } from "../../http/auth.js";
import { readBody, readOptionalBoolean, readUuidParam, requireSomeField } from "../../http/validation.js";
import * as service from "./enrollment.service.js";

export async function list(request: Request, response: Response) {
  response.json(await service.listEnrollments(currentUserId(response)));
}
export async function create(request: Request, response: Response) {
  const body = readBody(request.body, ["courseId", "pathId"]);
  const courseId = readUuidParam(body.courseId, "courseId");
  const pathId = body.pathId == null ? null : readUuidParam(body.pathId, "pathId");
  response.status(201).json(await service.createEnrollment(currentUserId(response), courseId, pathId));
}
export async function update(request: Request, response: Response) {
  const id = readUuidParam(request.params.enrollmentId, "enrollmentId");
  const body = readBody(request.body, ["selected", "pathId"]);
  requireSomeField(body);
  const selected = readOptionalBoolean(body, "selected");
  const pathId = body.pathId === undefined ? undefined : body.pathId === null ? null : readUuidParam(body.pathId, "pathId");
  response.json(await service.updateEnrollment(currentUserId(response), id, { selected, pathId }));
}
export async function remove(request: Request, response: Response) {
  response.json(await service.deleteEnrollment(currentUserId(response), readUuidParam(request.params.enrollmentId, "enrollmentId")));
}
