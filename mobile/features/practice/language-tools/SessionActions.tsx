import { View } from "react-native";
import { LocalizedText as Text } from "../../i18n/i18n";
import { ActionState, Button, ResourceState, garden, s } from "../practice-ui";
import type { useToolSession } from "./useToolSession";
export function SessionActions({
  state,
  reset,
  restore,
}: {
  state: ReturnType<typeof useToolSession>;
  reset: () => void;
  restore: (input: Record<string, unknown>) => void;
}) {
  const result = state.session?.result;
  return (
    <>
      <ActionState action={state.action} />
      {result && (
        <View
          style={{
            borderRadius: 18,
            padding: 16,
            backgroundColor: result.correct === false ? "#FFF0EF" : garden.mint,
            marginVertical: 12,
          }}
        >
          <Text style={s.cardTitle}>
            {result.correct === true
              ? "Correct · saved result"
              : result.correct === false
                ? "Try again · saved attempt"
                : "Reference practice saved"}
          </Text>
          {result.expected !== undefined && (
            <Text style={s.body} translate={false}>
              {typeof result.expected === "string"
                ? result.expected
                : result.expected
                    .map((row) => `${row.word}: ${row.category}`)
                    .join(" · ")}
            </Text>
          )}
          {result.total !== undefined && (
            <Text style={s.body}>
              Practice total: {result.total} {result.currency}
            </Text>
          )}
          {result.instructions && (
            <Text style={s.body} translate={false}>
              {result.destination}: {result.instructions}
            </Text>
          )}
          {result.departure && result.arrival && (
            <Text style={s.body} translate={false}>
              {result.departure.name} {result.departure.time} →{" "}
              {result.arrival.name} {result.arrival.time}
            </Text>
          )}
          <Text style={s.caption}>
            Source: {result.source} · Stored in your account
          </Text>
        </View>
      )}
      <Button
        label="Reset current practice"
        disabled={state.action.busy}
        onPress={() => {
          reset();
          state.invalidate();
        }}
      />
      <ResourceState resource={state.history} />
      {state.latest && (
        <Button
          label="Restore most recent saved session"
          disabled={state.action.busy}
          onPress={() => {
            const input = state.restore();
            if (input) restore(input);
          }}
        />
      )}
      <Text style={s.caption}>
        Inputs stay in this session until Check / Save. Reset does not delete
        saved attempts. Restoring uses your account's recent sessions for this
        reference version.
      </Text>
    </>
  );
}
