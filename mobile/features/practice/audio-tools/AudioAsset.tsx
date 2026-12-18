import { OriginalSvg } from "../../../components/OriginalSvg";
import { View } from "react-native";
import { LocalizedText as Text } from "../../i18n/i18n";
import { s } from "../practice-ui";

/** Original Figma SVG assets, loaded locally; preserve their 48/24px root dimensions. */
export function AudioAsset({ kind }: { kind: "a" | "b" | "headphones" }) {
  const source =
    kind === "a"
      ? require("../../../assets/practice-audio/speaker-a.svg")
      : kind === "b"
        ? require("../../../assets/practice-audio/speaker-b.svg")
        : require("../../../assets/practice-audio/headphones.svg");
  const size = kind === "headphones" ? 24 : 48;
  return (
    <View style={{ width: size, height: size }}>
      <OriginalSvg source={source} fallback={<Text style={s.error}>Icon unavailable</Text>} />
    </View>
  );
}
