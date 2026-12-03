import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useWindowDimensions } from "react-native";
import { font, gardenTabBarHeight, GARDEN_TAB_BAR } from "../../features/profile/garden-ui";
import { LocalizedText as Text, t, useAppLanguage } from "../../features/i18n/i18n";

const ACTIVE = "#236c19";
const MUTED = "#65766c";

export default function TabLayout() {
  useAppLanguage();
  const { fontScale } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: ACTIVE,
        tabBarInactiveTintColor: MUTED,
        tabBarActiveBackgroundColor: "#eaf8de",
        tabBarLabel: ({ children, color }) => <Text numberOfLines={2} style={{ color, fontFamily: font.bold, fontSize: 10, lineHeight: 14, textAlign: "center" }}>{children}</Text>,
        tabBarIconStyle: { height: 24 },
        tabBarItemStyle: { borderRadius: 14, marginHorizontal: 2, marginVertical: 2 },
        tabBarStyle: {
          backgroundColor: "#ffffff",
          borderTopWidth: 0,
          borderRadius: 20,
          height: gardenTabBarHeight(fontScale),
          marginBottom: GARDEN_TAB_BAR.bottomMargin,
          marginHorizontal: 24,
          paddingHorizontal: 4,
          position: "absolute",
          paddingBottom: 0,
          paddingTop: 0,
          shadowColor: "#236c19",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
          elevation: 4,
        },
      }}
    >
      <Tabs.Screen
        name="learn"
        options={{
          title: t("Learn"),
          tabBarIcon: ({ color }) => <Ionicons name="home-outline" color={typeof color === "string" ? color : MUTED} size={20} />,
        }}
      />
      <Tabs.Screen
        name="practice"
        options={{
          title: t("Practice"),
          tabBarIcon: ({ color }) => <Ionicons name="book-outline" color={typeof color === "string" ? color : MUTED} size={20} />,
        }}
      />
      <Tabs.Screen
        name="tutor"
        options={{
          title: t("Tutor"),
          tabBarIcon: ({ color }) => (
            <Ionicons name="chatbubble-ellipses-outline" color={typeof color === "string" ? color : MUTED} size={20} />
          ),
        }}
      />
      <Tabs.Screen
        name="league"
        options={{
          title: t("League"),
          tabBarIcon: ({ color }) => <Ionicons name="trophy-outline" color={typeof color === "string" ? color : MUTED} size={20} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("Profile"),
          tabBarIcon: ({ color }) => <Ionicons name="person-outline" color={typeof color === "string" ? color : MUTED} size={20} />,
        }}
      />
    </Tabs>
  );
}
