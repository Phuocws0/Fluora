import { useState } from "react";
import { View } from "react-native";
import type { useReferenceAudio } from "./useReferenceAudio";
import { LocalizedText as Text, LocalizedPressable as Pressable, LocalizedSwitch as Switch, translateCopy, useAppLanguage } from "../../i18n/i18n";
import { Button, Choice, garden, s } from "../practice-ui";

export type StudySpeech = ReturnType<typeof useReferenceAudio>;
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
  const [width, setWidth] = useState(1);
  const { language } = useAppLanguage();
  const timestamp = (seconds: number) => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, "0")}`;
  const peak = Math.max(0.001, ...speech.waveform);
  return (
    <View style={{ gap: 8, marginVertical: 12 }}>
      <View
        style={{ backgroundColor: garden.blue, padding: 16, borderRadius: 18 }}
      >
        <Text style={s.cardTitle}>REFERENCE AUDIO · {speech.status}</Text>
        <Text style={s.caption}>
          Synthesized English recording · {timestamp(speech.currentTime)} / {timestamp(speech.duration)}
        </Text>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel="Reference audio position"
          accessibilityValue={{min: 0, max: speech.duration, now: speech.currentTime}}
          accessibilityActions={[{name: "increment", label: translateCopy("Forward five seconds", language)}, {name: "decrement", label: translateCopy("Back five seconds", language)}]}
          onAccessibilityAction={event => void speech.seek(speech.currentTime + (event.nativeEvent.actionName === "increment" ? 5 : -5))}
          disabled={!speech.loaded}
          onLayout={event => setWidth(Math.max(1, event.nativeEvent.layout.width))}
          onPress={event => void speech.seek(event.nativeEvent.locationX / width * speech.duration)}
          style={{height: 64, flexDirection: "row", alignItems: "center", gap: 2}}
        >
          {speech.waveform.map((level, index) => <View key={index} style={{flex: 1, height: Math.max(2, level / peak * 52), borderRadius: 2, backgroundColor: index / speech.waveform.length <= speech.currentTime / (speech.duration || 1) ? garden.green : garden.line}} />)}
        </Pressable>
        <Text style={s.caption}>Tap the measured waveform to seek.</Text>
      </View>
      <View style={s.wrap}>
        <Button label="Replay" onPress={replay} />
        <Button label={speech.isSpeaking ? "Pause" : "Resume"} disabled={!speech.loaded} onPress={speech.isSpeaking ? speech.pause : speech.resume} />
        <Button
          label="Stop playback"
          disabled={!speech.isSpeaking}
          onPress={speech.stop}
        />
      </View>
      <Choice
        value={rate}
        onChange={(value) => {
          speech.changeRate(Number(value));
          setRate(value);
        }}
        options={rates.map((value) => ({
          id: String(value),
          label: `${value}×`,
        }))}
      />
      {!compact && (
        <>
          <View style={{flexDirection: "row", alignItems: "center", padding: 16, gap: 12}}>
            <View style={{flex: 1}}><Text style={s.label}>Voice clarity</Text><Text style={s.caption}>Enhance consonant presence · replays the recording</Text></View>
            <Switch accessibilityLabel="Enhance voice clarity" value={speech.clarity} onValueChange={speech.setClarity} />
          </View>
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
                speech.setSentencePauses(value);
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
