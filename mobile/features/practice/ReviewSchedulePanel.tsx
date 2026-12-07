import { View } from "react-native";
import {
  LocalizedPressable as Pressable,
  LocalizedText as Text,
} from "../i18n/i18n";
import type { ReviewItem } from "./practice.types";
import { reviewWindow, reviewWindows } from "./review-schedule";
import { s } from "./practice-ui";

export function ReviewSchedulePanel({
  items,
  selected,
  select,
  now,
}: {
  items: ReviewItem[];
  selected: string;
  select: (id: string) => void;
  now: Date;
}) {
  return (
    <View
      style={{
        backgroundColor: "#EAF8DE",
        borderRadius: 24,
        padding: 18,
        marginVertical: 16,
      }}
    >
      <Text style={s.cardTitle}>Your spaced review schedule</Text>
      <Text style={s.caption}>
        Actual next review dates · UTC · Each item appears once. Future
        intervals describe date ranges, not extra copies.
      </Text>
      {reviewWindows.map((window, index) => {
        const count = items.filter(
          (item) => reviewWindow(item.nextReviewAt, now) === window.id,
        ).length;
        return (
          <Pressable
            key={window.id}
            accessibilityRole="button"
            accessibilityState={{ selected: selected === window.id }}
            onPress={() => select(window.id)}
            style={{
              minHeight: 64,
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              paddingVertical: 8,
              borderBottomWidth: index === reviewWindows.length - 1 ? 0 : 1,
              borderBottomColor: "#D1E7C3",
            }}
          >
            <View
              style={{
                width: 16,
                height: 16,
                borderRadius: 8,
                backgroundColor: selected === window.id ? "#236C19" : "#A8CF8D",
              }}
            />
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{window.label}</Text>
              <Text style={s.caption}>{window.detail}</Text>
            </View>
            <Text style={s.cardTitle}>{count}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
