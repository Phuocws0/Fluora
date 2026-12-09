import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { practiceApi } from "../practice.service";
import { readDraft, writeDraft } from "../offline.storage";
import { useAction, useResource } from "../practice-ui";
import type { WritingDraft } from "../practice.types";
import { practiceMutation } from "../mutation-intent";
import {
  boundWritingVersion,
  bufferForVersion,
  freshWritingBuffer,
  parseWritingBuffer,
  writingSaveVersion,
  type WritingBuffer,
} from "./writing-state";

export function useWritingWorkspace() {
  const { user, token } = useAuth();
  const [buffer, setBuffer] = useState(freshWritingBuffer),
    [draft, setDraft] = useState<WritingDraft | null>(null),
    [ready, setReady] = useState(false),
    [localError, setLocalError] = useState(""),
    [restoreFailed, setRestoreFailed] = useState(false);
  const action = useAction();
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const library = useResource(
    useCallback(
      async () => (token ? practiceApi.writingDrafts(token) : []),
      [token],
    ),
  );
  const persist = (next: WritingBuffer) => {
    setBuffer(next);
    try {
      if (!user) throw new Error("Sign in to keep a private buffer.");
      writeDraft(user.id, "writing-workspace", next);
      setLocalError("");
    } catch (cause) {
      setLocalError(
        cause instanceof Error
          ? cause.message
          : "Could not save on this device.",
      );
    }
  };
  useEffect(() => {
    let alive = true;
    setReady(false);
    setRestoreFailed(false);
    setLocalError("");
    let loadedLocal = false;
    void (async () => {
      try {
        if (!user || !token) return;
        const saved = await readDraft(user.id, "writing-workspace");
        const legacy =
          saved === null ? await readDraft(user.id, "writing") : null;
        const next =
          saved === null
            ? freshWritingBuffer(typeof legacy === "string" ? legacy : "")
            : parseWritingBuffer(saved);
        if (!alive) return;
        setBuffer(next);
        loadedLocal = true;
        if (next.draftId) {
          const loaded = await practiceApi.writingDraft(next.draftId, token);
          if (alive) setDraft(loaded);
        }
      } catch (cause) {
        if (alive) {
          setRestoreFailed(!loadedLocal);
          setLocalError(
            cause instanceof Error
              ? cause.message
              : "Could not restore this workspace.",
          );
        }
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user?.id, token, restoreAttempt]);
  const select = async (id: string, selectedVersion?: number) => {
    if (!token) throw new Error("Sign in again.");
    const loaded = await practiceApi.writingDraft(id, token);
    const version = loaded.versions?.find(
      (row) => row.version === (selectedVersion ?? loaded.version),
    );
    if (!version) throw new Error("This writing version is unavailable.");
    setDraft(loaded);
    setRestoreFailed(false);
    persist(bufferForVersion(loaded, version));
  };
  const version = boundWritingVersion(draft, buffer);
  const save = (asCopy = false) =>
    action.run(async () => {
      if (!user || !token) throw new Error("Sign in again.");
      if (!buffer.title.trim()) throw new Error("Give this writing a title.");
      if (!asCopy && buffer.draftId && !draft)
        throw new Error(
          "Reload your account draft or explicitly save a new copy.",
        );
      if (asCopy || !buffer.draftId) {
        const created = await practiceMutation(
          user.id,
          "writing-create",
          [buffer.title.trim(), buffer.text],
          (key) =>
            practiceApi.createWritingDraft(
              buffer.title.trim(),
              buffer.text,
              token,
              key,
            ),
        );
        const current = created.versions?.find(
          (row) => row.version === created.version,
        );
        if (!current) throw new Error("Reload the newly saved writing.");
        setDraft(created);
        persist(bufferForVersion(created, current));
      } else {
        const saved = await practiceApi.reviseWritingDraft(
          buffer.draftId,
          writingSaveVersion(draft!, buffer),
          buffer.text,
          buffer.title.trim(),
          token,
        );
        const loaded = await practiceApi.writingDraft(buffer.draftId, token);
        setDraft(loaded);
        persist({ ...bufferForVersion(loaded, saved), editBaseVersion: saved.version });
      }
      await library.refresh();
    }, "This writing version was saved to your account.");
  const review = (source: "guided_sample" | "self_assessment") =>
    action.run(async () => {
      if (!token || !draft || !version)
        throw new Error(
          "Save this exact text as an account version before saving its review.",
        );
      await practiceApi.reviewWritingDraft(
        draft.id,
        version.version,
        source === "guided_sample"
          ? { source }
          : { source, rubric: buffer.rubric },
        token,
      );
      const loaded = await practiceApi.writingDraft(draft.id, token);
      setDraft(loaded);
      const refreshed = loaded.versions?.find(
        (row) => row.version === version.version,
      );
      if (refreshed)
        persist({
          ...bufferForVersion(loaded, refreshed),
          editBaseVersion: buffer.editBaseVersion,
          revision: buffer.revision,
        });
    }, "Review saved for this exact writing version.");
  const remove = () =>
    action.run(async () => {
      if (!draft || !token) return;
      await practiceApi.deleteWritingDraft(draft.id, token);
      setDraft(null);
      persist(freshWritingBuffer());
      await library.refresh();
    }, "Account draft and its versions removed.");
  return {
    buffer,
    draft,
    version,
    ready: ready && !restoreFailed,
    retryRestore: () => setRestoreAttempt((value) => value + 1),
    localError,
    library,
    action,
    persist,
    select,
    save,
    review,
    remove,
    newLocal: (text = "", title = "My writing") => {
      setRestoreFailed(false);
      setDraft(null);
      persist({ ...freshWritingBuffer(text), title });
      action.reset();
    },
  };
}
