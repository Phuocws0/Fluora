import { Redirect, Slot } from "expo-router";
import { ActivityIndicator } from "react-native";
import { useAuth } from "../../features/auth/AuthContext";

export default function CommunityLayout() {
  const { isLoading, user } = useAuth();
  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!user) return <Redirect href="/(auth)/login" />;
  return <Slot key={user.id} />;
}
