import { sendWithIntent } from "./send-intent";
import { deleteJson, getJson, patchJson, postJson } from "../../services/api";
import type {
  Chat,
  ChatDetail,
  Feedback,
  Scenario,
  SendResult,
  TutorMessage,
  TutorNote,
  TutorService,
  Turn,
} from "./tutor.types";

type ApiTurn = {
  key: string;
  tutorLine: string;
  choices: Array<{ key: string; label: string }>;
};

type ApiChat = {
  createdAt: string;
  version: number;
  expiresAt: string | null;
  id: string;
  title: string;
  saved: boolean;
  status: "active" | "completed";
  scenario: { id: string } | null;
  currentTurn: ApiTurn | null;
};

type ApiFeedback = {
  source?: string; criterion?: string; rubricVersion?: string; referenceId?: string; turnKey?: string;
  verdict: "correct" | "almost" | "try_again";
  correction: string | null;
  explanation: string;
};

type ApiMessage = {
  canEdit?: boolean; canDelete?: boolean;
  version: number;
  context: TutorMessage["context"];
  provenance: TutorMessage["provenance"];
  id: string;
  role: "learner" | "tutor";
  body: string;
  replyToId: string | null;
  feedback: ApiFeedback | null;
  createdAt: string;
};

type ApiNote = {
  sourceMessageVersion: number | null; sourceChanged: boolean | null;
  id: string;
  chatId: string | null;
  messageId: string | null;
  phrase: string;
  pattern: string;
  personalExample: string | null;
};

type ApiChatDetail = { chat: ApiChat; messages: ApiMessage[]; nextCursor?: string | null };

type ApiSendResult = {
  replayed?: boolean;
  chat: ApiChat;
  userMessage: ApiMessage;
  tutorMessage: ApiMessage;
  feedback: ApiFeedback | null;
};

const id = encodeURIComponent;

function mapTurn(turn: ApiTurn): Turn {
  return {
    id: turn.key,
    branchId: turn.key,
    prompt: turn.tutorLine,
    choices: turn.choices.map((choice) => ({
      id: choice.key,
      label: choice.label,
      branchId: choice.key,
    })),
  };
}

function mapChat(chat: ApiChat): Chat {
  const scenarioId = chat.scenario?.id;
  const nextTurn = chat.currentTurn
    ? mapTurn(chat.currentTurn)
    : scenarioId && chat.status === "completed"
      ? { id: "completed", branchId: "completed", prompt: "", choices: [], completed: true }
      : undefined;
  return {
    id: chat.id,
    title: chat.title,
    createdAt: chat.createdAt,
    ...(scenarioId ? { scenarioId } : {}),
    saveHistory: chat.saved,
    version: chat.version, expiresAt: chat.expiresAt,
    ...(nextTurn ? { nextTurn } : {}),
  };
}

function mapFeedback(feedback: ApiFeedback | null): Feedback | undefined {
  if (!feedback) return undefined;
  const summary =
    feedback.verdict === "correct"
      ? "That's correct."
      : feedback.verdict === "almost"
        ? "Almost there."
        : "Try again.";
  return {
    summary: feedback.correction ? `${summary} ${feedback.correction}` : summary,
    explanation: feedback.explanation,
    source: feedback.source, criterion: feedback.criterion, rubricVersion: feedback.rubricVersion,
    referenceId: feedback.referenceId, turnKey: feedback.turnKey,
  };
}

function mapMessage(message: ApiMessage): TutorMessage {
  return {
    id: message.id,
    role: message.role === "learner" ? "user" : "tutor",
    content: message.body,
    createdAt: message.createdAt,
    version: message.version, context: message.context, provenance: message.provenance,
    canEdit: message.canEdit, canDelete: message.canDelete,
    ...(message.replyToId ? { replyToId: message.replyToId } : {}),
    ...(message.feedback ? { feedback: mapFeedback(message.feedback) } : {}),
  };
}

function mapChatDetail(result: ApiChatDetail): ChatDetail {
  const chat = mapChat(result.chat);
  const messages = result.messages.map(mapMessage).reverse();
  const latestLearnerMessageId = [...messages].reverse().find((message) => message.role === "user")?.id;
  return {
    chat, nextCursor: result.nextCursor,
    messages: messages.map((message) =>
      message.role === "user" && chat.scenarioId
        ? { ...message, canEdit: message.canEdit ?? message.id === latestLearnerMessageId, canDelete: message.canDelete ?? message.id === latestLearnerMessageId }
        : message,
    ),
  };
}

function mapNote(note: ApiNote): TutorNote {
  return {
    id: note.id,
    chatId: note.chatId,
    messageId: note.messageId,
    sourceMessageVersion: note.sourceMessageVersion, sourceChanged: note.sourceChanged,
    phrase: note.phrase,
    pattern: note.pattern,
    personalExample: note.personalExample ?? undefined,
  };
}

function mapSendResult(result: ApiSendResult): SendResult {
  const turn = result.chat.currentTurn
    ? mapTurn(result.chat.currentTurn)
    : result.chat.scenario && result.chat.status === "completed"
      ? { id: "completed", branchId: "completed", prompt: "", choices: [], completed: true }
      : null;
  return {
    userMessage: mapMessage(result.userMessage),
    tutorMessage: mapMessage(result.tutorMessage),
    feedback: mapFeedback(result.feedback),
    nextTurn: turn,
    chat: mapChat(result.chat),
  };
}

export const tutorApi: TutorService = {
  status: () => getJson<{ available: boolean; provider: string }>("/tutor/status"),
  scenarios: async () => {
    const result = await getJson<{ scenarios: Scenario[] }>("/tutor/role-plays");
    return result;
  },
  chats: async (cursor) => {
    const result = await getJson<{ chats: ApiChat[]; nextCursor?: string | null }>(`/tutor/chats?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    return { chats: result.chats.map(mapChat), nextCursor: result.nextCursor };
  },
  createChat: async (scenarioId) => {
    const result = await postJson<{ chat: ApiChat }>("/tutor/chats", scenarioId ? { scenarioId } : {});
    return { chat: mapChat(result.chat) };
  },
  chat: async (chatId, cursor): Promise<ChatDetail> => {
    const result = await getJson<ApiChatDetail>(`/tutor/chats/${id(chatId)}?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    return mapChatDetail(result);
  },
  rename: async (chatId, title, expectedVersion) => {
    const result = await patchJson<{ chat: ApiChat }>(`/tutor/chats/${id(chatId)}`, { title, expectedVersion });
    return { chat: mapChat(result.chat) };
  },
  setChatSaving: async (chatId, saveHistory, expectedVersion) => {
    const result = await patchJson<{ chat: ApiChat }>(`/tutor/chats/${id(chatId)}`, { saved: saveHistory, expectedVersion });
    return { chat: mapChat(result.chat) };
  },
  hint: (chatId, step) =>
    getJson<{ step: number; text: string; lastStep: boolean; chatVersion?: number; turnKey?: string }>(
      `/tutor/chats/${id(chatId)}/hints?step=${step}`,
    ),
  send: async (chatId, message, context) => {
    const topic = context?.topic?.trim();
    const content = topic && !context?.turnId ? `Context: ${topic}\n\n${message}` : message;
    if (content.length > 1000) throw new Error("The topic and message together must fit within 1000 characters.");
    const input = { message: content, ...(context?.learningContext ? { context: context.learningContext } : {}) };
    return sendWithIntent(chatId, JSON.stringify(input), async clientMutationId => {
      const result = await postJson<ApiSendResult>(`/tutor/chats/${id(chatId)}/messages`,
        { ...input, clientMutationId, expectedVersion: context?.expectedVersion }, 75000);
      const mapped = mapSendResult(result);
      // Another device may have advanced the conversation since this turn committed.
      // Keep the retry key until the authoritative conversation has been loaded.
      if (result.replayed) return { ...mapped, restoredChat: await tutorApi.chat(chatId) };
      return mapped;
    });
  },
  editMessage: async (chatId, messageId, message, expectedVersion) => {
    const result = await patchJson<ApiSendResult>(
      `/tutor/chats/${id(chatId)}/messages/${id(messageId)}`,
      { message, expectedVersion },
      75000,
    );
    return mapSendResult(result);
  },
  deleteMessage: (chatId, messageId, expectedVersion) =>
    deleteJson(`/tutor/chats/${id(chatId)}/messages/${id(messageId)}`, { expectedVersion }),
  deleteChat: (chatId) => deleteJson(`/tutor/chats/${id(chatId)}`),
  clearHistory: () => deleteJson("/tutor/chats", { confirm: true }),
  notes: async (cursor) => {
    const result = await getJson<{ notes: ApiNote[]; nextCursor?: string | null }>(`/tutor/notes?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    return { notes: result.notes.map(mapNote), nextCursor: result.nextCursor };
  },
  noteSource: noteId => getJson(`/tutor/notes/${id(noteId)}/source`),
  saveNote: (note) => postJson("/tutor/notes", note),
  editNote: (noteId, note) => {
    const { phrase, pattern, personalExample } = note;
    return patchJson(`/tutor/notes/${id(noteId)}`, { phrase, pattern, personalExample });
  },
  deleteNote: (noteId) => deleteJson(`/tutor/notes/${id(noteId)}`),
  privacy: async () =>
    (await getJson<{ settings: { saveTutorHistory: boolean } }>("/users/me/settings")).settings.saveTutorHistory,
  privacyPreferences: async () => (await getJson<{ settings: import("./tutor.types").TutorPrivacy }>("/users/me/settings")).settings,
  setPrivacyPreferences: input => patchJson("/users/me/settings", input),
  setPrivacy: (saveTutorHistory) => patchJson("/users/me/settings", { saveTutorHistory }),
};
