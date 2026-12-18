import { StyleSheet, View } from "react-native";
import { OriginalSvg } from "../../components/OriginalSvg";

const icons = {
  people: require("../../assets/onboarding/motivation-people.svg"),
  career: require("../../assets/onboarding/motivation-career.svg"),
  explore: require("../../assets/onboarding/motivation-explore.svg"),
  curiosity: require("../../assets/onboarding/motivation-curiosity.svg"),
};

/** Original Figma circles (30 dp) and goal illustrations (20 dp), in their design slots. */
export function MotivationIllustration({ kind }: { kind: keyof typeof icons }) {
  const circle = kind === "people" || kind === "explore"
    ? require("../../assets/onboarding/motivation-circle-green.svg")
    : require("../../assets/onboarding/motivation-circle-blue.svg");
  return <View style={styles.circle} accessible={false}>
    <OriginalSvg source={circle} />
    <View style={styles.icon}><OriginalSvg source={icons[kind]} /></View>
  </View>;
}

const styles = StyleSheet.create({
  circle: { width: 30, height: 30, marginBottom: 4 },
  icon: { position: "absolute", left: 5, top: 5, width: 20, height: 20 },
});
