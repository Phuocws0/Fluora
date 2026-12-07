import { Switch, View } from "react-native";
import type { useSpeechPrompt } from "../../learning/audio/useSpeechPrompt";
import { LocalizedText as Text } from "../../i18n/i18n";
import { Button, Choice, garden, s } from "../practice-ui";

export type StudySpeech = ReturnType<typeof useSpeechPrompt>;
export function SpeechControls({
  speech,
  rate,
  rates,
  setRate,
  captions,
  setCaptions,
  pauses,
  setPauses,
  replay,
  compact = false,
}: {
  speech: StudySpeech;
  rate: string;
  rates: number[];
  setRate: (value: string) => void;
  captions: boolean;
  setCaptions: (value: boolean) => void;
  pauses: boolean;
  setPauses: (value: boolean) => void;
  replay: () => void;
  compact?: boolean;
}) {
  return (
    <View style={{ gap: 8, marginVertical: 12 }}>
      <View
        style={{ backgroundColor: garden.blue, padding: 16, borderRadius: 18 }}
      >
        <Text style={s.cardTitle}>DEVICE VOICE · {speech.status}</Text>
        <Text style={s.caption}>
          Installed text-to-speech voice. Duration and seek are unavailable for
          this source.
        </Text>
        {speech.wordRange && speech.isSpeaking && (
          <Text style={s.caption}>
            Engine word position: character {speech.wordRange.start + 1}
          </Text>
        )}
      </View>
      <View style={s.wrap}>
        <Button label="Replay" onPress={replay} />
        <Button
          label="Stop playback"
          disabled={!speech.isSpeaking}
          onPress={speech.stop}
        />
      </View>
      <Choice
        value={rate}
        onChange={(value) => {
          speech.stop();
          setRate(value);
        }}
        options={rates.map((value) => ({
          id: String(value),
          label: `${value}×`,
        }))}
      />
      {!compact && (
        <>
          <View
            style={{
              backgroundColor: garden.blue,
              borderRadius: 18,
              padding: 16,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Transcript captions</Text>
              <Text style={s.caption}>
                Explicitly reveal the reference text
              </Text>
            </View>
            <Switch
              accessibilityLabel="Show transcript captions"
              value={captions}
              onValueChange={setCaptions}
            />
          </View>
          <View
            style={{
              borderWidth: 1,
              borderColor: garden.line,
              borderRadius: 18,
              padding: 16,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Text style={[s.label, { flex: 1 }]}>Pause between sentences</Text>
            <Switch
              accessibilityLabel="Pause between sentences"
              value={pauses}
              onValueChange={(value) => {
                speech.stop();
                setPauses(value);
              }}
            />
          </View>
        </>
      )}
      {!!speech.error && (
        <Text accessibilityRole="alert" style={s.error}>
          {speech.error}
        </Text>
      )}
    </View>
  );
}
