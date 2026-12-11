// Tutor UI types. tutor.service.ts maps the implemented backend contract into these view models.
export type RoleChoice = { id: string; label: string; branchId: string };
export type Turn = {
  id: string;
  branchId: string;
  prompt: string;
  choices: RoleChoice[];
  completed?: boolean;
};
export type Scenario = { id: string; title: string; description: string; level?: string };
export type Feedback = {
  summary: string;
  explanation?: string;
  hints?: string[];
  source?: string;
  criterion?: string;
  rubricVersion?: string;
  referenceId?: string;
  turnKey?: string;
};
export type TutorMessage = {
  id: string;
  role: "user" | "tutor";
  content: string;
  createdAt: string;
  replyToId?: string;
  canEdit?: boolean;
  canDelete?: boolean;
  feedback?: Feedback;
  version?: number;
  context?: LearningContext | null;
  provenance?: { source: string; contextKind: string; rubricVersion: string | null } | null;
};
export type Chat = {
  createdAt?: string;
  id: string;
  title: string;
  scenarioId?: string;
  saveHistory: boolean;
  nextTurn?: Turn | null;
  version?: number;
  expiresAt?: string | null;
};
export type TutorNote = {
  id: string;
  chatId?: string | null;
  messageId?: string | null;
  phrase: string;
  pattern: string;
  personalExample?: string;
  sourceMessageVersion?: number | null;
  sourceChanged?: boolean | null;
};
export type LearningContext = { kind: "question" | "grammar" | "exercise" | "mistake" | "explain"; exerciseId?: string; answerId?: string; messageId?: string };
export type TutorPrivacy = { saveTutorHistory: boolean; useChatsForPersonalization: boolean; includePersonalDetails: boolean };
export type MessageContext = {
  learningContext?: LearningContext;
  expectedVersion?: number;
  topic?: string;
  turnId?: string;
  branchId?: string;
  choiceId?: string;
};
export type ChatDetail = { chat: Chat; messages: TutorMessage[]; nextCursor?: string | null };
export type SendResult = {
  restoredChat?: ChatDetail;
  userMessage: TutorMessage;
  tutorMessage: TutorMessage;
  feedback?: Feedback;
  nextTurn?: Turn | null;
  chat?: Chat;
};
export interface TutorService {
  status?(): Promise<{ available: boolean; provider: string }>;
  scenarios(): Promise<{ scenarios: Scenario[] }>;
  chats(cursor?: string): Promise<{ chats: Chat[]; nextCursor?: string | null }>;
  createChat(scenarioId?: string): Promise<{ chat: Chat }>;
  chat(chatId: string, cursor?: string): Promise<ChatDetail>;
  rename(chatId: string, title: string, expectedVersion?: number): Promise<{ chat: Chat }>;
  setChatSaving(chatId: string, saveHistory: boolean, expectedVersion?: number): Promise<{ chat: Chat }>;
  hint?(chatId: string, step: number): Promise<{ step: number; text: string; lastStep: boolean; chatVersion?: number; turnKey?: string }>;
  send(
    chatId: string,
    message: string,
    context?: MessageContext,
  ): Promise<SendResult>;
  editMessage(
    chatId: string,
    messageId: string,
    message: string,
    expectedVersion?: number,
  ): Promise<SendResult>;
  deleteMessage(chatId: string, messageId: string, expectedVersion?: number): Promise<unknown>;
  deleteChat(chatId: string): Promise<unknown>;
  clearHistory(): Promise<unknown>;
  notes(cursor?: string): Promise<{ notes: TutorNote[]; nextCursor?: string | null }>;
  noteSource?(noteId: string): Promise<{ source: Pick<TutorMessage, "id" | "content" | "version">; sourceChanged: boolean }>;
  saveNote(note: Omit<TutorNote, "id">): Promise<unknown>;
  editNote(noteId: string, note: Omit<TutorNote, "id">): Promise<unknown>;
  deleteNote(noteId: string): Promise<unknown>;
  privacy(): Promise<boolean>;
  setPrivacy(saveTutorHistory: boolean): Promise<unknown>;
  privacyPreferences?(): Promise<TutorPrivacy>;
  setPrivacyPreferences?(input: Partial<TutorPrivacy>): Promise<unknown>;
}
