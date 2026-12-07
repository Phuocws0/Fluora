import { useAssets } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { View } from "react-native";
const assets = {
  full: [require("../../../assets/language-tools/rubric-full.svg"), 27],
  empty: [require("../../../assets/language-tools/rubric-empty.svg"), 27],
  center: [require("../../../assets/language-tools/map-center.svg"), 120],
  blue: [require("../../../assets/language-tools/map-blue.svg"), 88],
  mint: [require("../../../assets/language-tools/map-mint.svg"), 88],
  pinBlue: [require("../../../assets/language-tools/pin-blue.svg"), 34],
  pinGreen: [require("../../../assets/language-tools/pin-green.svg"), 34],
  stopFirst: [require("../../../assets/language-tools/stop-first.svg"), 30],
  stopMiddle: [require("../../../assets/language-tools/stop-middle.svg"), 30],
  stopLast: [require("../../../assets/language-tools/stop-last.svg"), 30],
} as const;
export function ToolAsset({ kind }: { kind: keyof typeof assets }) {
  const [module, size] = assets[kind];
  const [loaded] = useAssets([module]);
  return (
    <View style={{ width: size, height: size }}>
      {loaded?.[0] && <SvgUri uri={loaded[0].localUri ?? loaded[0].uri} />}
    </View>
  );
}
