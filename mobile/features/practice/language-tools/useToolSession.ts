import { useCallback, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { useAction, useResource } from "../practice-ui";
import { practiceApi } from "../practice.service";
import type { Tool, ToolSession } from "../practice.types";

export function useToolSession(tool: Tool, mode: string) {
  const { token } = useAuth();
  const action = useAction(),
    [session, setSession] = useState<ToolSession | null>(null);
  const history = useResource(
    useCallback(
      async () => (token && tool.contentVersion ? practiceApi.toolSessions(token, {toolId: tool.id, mode, contentVersion: tool.contentVersion}) : []),
      [token, tool.id, tool.contentVersion, mode],
    ),
  );
  const latest = history.data?.find(
    (row) =>
      row.toolId === tool.id &&
      row.input.mode === mode &&
      row.contentVersion === tool.contentVersion,
  );
  const invalidate = () => {
    setSession(null);
    action.reset();
  };
  const save = (input: Record<string, unknown>) =>
    void action.run(async () => {
      if (!token || !tool.contentVersion)
        throw new Error("Sign in and reload the current reference content.");
      const result = await practiceApi.saveToolSession(
        tool.id,
        tool.contentVersion,
        { ...input, mode },
        token,
      );
      setSession(result.session);
      await history.refresh();
    }, "Result saved to your account.");
  const restore = () => {
    if (!latest) return null;
    setSession(latest);
    action.reset();
    return latest.input;
  };
  return { action, history, latest, session, invalidate, save, restore };
}
