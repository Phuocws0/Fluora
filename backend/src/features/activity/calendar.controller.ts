import type { Request, Response } from "express";
import { currentUserId } from "../../http/auth.js";
import { readQueryText } from "../../http/validation.js";
import { calendar } from "./calendar.service.js";

export async function getCalendar(request: Request, response: Response) {
  response.json(await calendar(currentUserId(response), readQueryText(request.query, "end", { max: 10 }), readQueryText(request.query, "days", { max: 3 })));
}
