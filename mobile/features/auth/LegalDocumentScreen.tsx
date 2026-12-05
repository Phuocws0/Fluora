import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "../../components/ScreenContainer";
import { LocalizedPressable as Pressable, LocalizedText as Text, useAppLanguage } from "../i18n/i18n";
import { TERMS_VERSION, PRIVACY_VERSION, legalDocuments } from "./legal-content";

export function LegalDocumentScreen({ kind }: { kind: "terms" | "privacy" }) {
  const router = useRouter();
  const { language } = useAppLanguage();
  const document = legalDocuments[language][kind];
  const version = kind === "terms" ? TERMS_VERSION : PRIVACY_VERSION;
  return <ScreenContainer contentTopPadding={20}>
    <Pressable accessibilityRole="button" accessibilityLabel={language === "vi" ? "Quay lại" : "Back"} onPress={() => router.back()} style={styles.back}>
      <Text style={styles.backText}>{language === "vi" ? "‹  Quay lại" : "‹  Back"}</Text>
    </Pressable>
    <Text style={styles.title}>{document.title}</Text>
    <Text style={styles.version}>{language === "vi" ? `Bản demo · ${version}` : `Demo copy · ${version}`}</Text>
    <Text style={styles.intro}>{document.intro}</Text>
    {document.sections.map((section) => <View key={section.heading} style={styles.section}>
      <Text style={styles.heading}>{section.heading}</Text>
      <Text style={styles.body}>{section.body}</Text>
    </View>)}
    <Text style={styles.note}>{language === "vi"
      ? "Nội dung này được soạn cho bản demo Fluora, không phải tư vấn pháp lý."
      : "This copy was written for the Fluora demo and is not legal advice."}</Text>
  </ScreenContainer>;
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", paddingVertical: 8, marginBottom: 12 },
  backText: { color: "#236c19", fontFamily: "Nunito_700Bold", fontSize: 15 },
  title: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 28, lineHeight: 36 },
  version: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, marginTop: 4 },
  intro: { color: "#34483d", fontFamily: "Nunito_400Regular", fontSize: 16, lineHeight: 24, marginTop: 18, marginBottom: 8 },
  section: { marginTop: 18 },
  heading: { color: "#20352b", fontFamily: "Nunito_800ExtraBold", fontSize: 17, lineHeight: 24 },
  body: { color: "#53665b", fontFamily: "Nunito_400Regular", fontSize: 14, lineHeight: 22, marginTop: 5 },
  note: { color: "#65766c", fontFamily: "Nunito_700Bold", fontSize: 12, lineHeight: 18, marginTop: 24 },
});
