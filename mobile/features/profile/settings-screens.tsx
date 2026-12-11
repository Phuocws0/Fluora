import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentRef } from "react";
import { Image, View } from "react-native";
import { ActionState, Button, Card, Copy, Empty, Heading, ResourceState, confirmAction, ui, useAction, useResource } from "../../features/shared/feature-ui";
import { Learner, Settings, WeeklyDay, profileService } from "../../features/profile/service";
import { authErrorMessage } from "../auth/auth-error";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../../services/api";
import { completedDownloadBytes } from "../practice/download-usage";
import { useDownloads } from "../practice/use-downloads";
import { STORAGE_LIMIT } from "../practice/offline.storage";
import { eraseDownloads } from "../practice/downloads";
import { font, garden, GardenCaption, GardenCard, GardenSubtitle, Page } from "./garden-ui";
import { formatUiDate, LocalizedAlert as Alert, LocalizedPressable as Pressable, LocalizedSwitch as Switch, LocalizedText as Text, LocalizedTextInput as TextInput, useAppLanguage } from "../i18n/i18n";

import { useFormBack } from "./use-form-back";
import { COMPANIONS } from "./companions";
import { breakClock } from "./learning-preferences";

const ink = "#20352B";
const green = "#236C19";

function go(section: string) { router.push({ pathname: "/settings/[section]", params: { section } }); }

function Tile({ title, detail, section }: { title: string; detail: string; section: string; icon?: React.ComponentProps<typeof Ionicons>["name"] }) {
  return <Pressable onPress={() => go(section)} accessibilityRole="button" accessibilityHint={detail} style={{ backgroundColor: "white", borderRadius: 16, minHeight: 50, paddingHorizontal: 14, marginBottom: 8, flexDirection: "row", alignItems: "center" }}>
    <Text style={{ color: green, fontFamily: font.bold, fontSize: 15, lineHeight: 22, flex: 1 }}>{title}</Text>
  </Pressable>;
}

function Toggle({ title, detail, value, onChange }: { title: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  return <View style={{ backgroundColor: "white", borderRadius: 16, padding: 16, minHeight: 76, marginVertical: 7, flexDirection: "row", alignItems: "center", gap: 10 }}>
    <View style={{ flex: 1 }}><Text style={{ color: ink, fontFamily: font.bold, fontSize: 15, lineHeight: 22 }}>{title}</Text><Text style={{ color: garden.muted, fontFamily: font.bold, fontSize: 12, lineHeight: 18 }}>{detail ?? (value ? "On" : "Off")}</Text></View>
    <Switch accessibilityLabel={title} value={value} onValueChange={onChange} trackColor={{ true: garden.green, false: garden.line }} />
  </View>;
}

function Choice<T extends string>({ title, value, choices, onChange }: { title: string; value: T; choices: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void }) {
  return <View style={{ marginVertical: 12 }}><Text style={ui.heading}>{title}</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{choices.map(c =>
    <Pressable key={c.value} disabled={c.disabled} onPress={() => onChange(c.value)} accessibilityRole="radio" accessibilityState={{ selected: value === c.value, disabled: c.disabled }}
      style={{ borderWidth: 1, borderColor: value === c.value ? green : "#DCE7D8", backgroundColor: value === c.value ? "#E8F8DF" : "white", borderRadius: 15, paddingVertical: 11, paddingHorizontal: 14 }}>
      <Text style={{ color: c.disabled ? garden.muted : ink, fontWeight: "700" }}>{c.label}</Text>
    </Pressable>)}</View></View>;
}

function minuteChoices(current: number | null, presets: number[]) {
  const values = current !== null && !presets.includes(current) ? [...presets, current].sort((a, b) => a - b) : presets;
  return [{ value: "none", label: "None" }, ...values.map(value => ({ value: String(value), label: `${value} min` }))];
}

function TextSizePicker({ value, onChange }: { value: Settings["textSize"]; onChange: (value: Settings["textSize"]) => void }) {
  const sizes: { value: Settings["textSize"]; label: string }[] = [
    { value: "default", label: "100%" },
    { value: "large", label: "120%" },
    { value: "extra_large", label: "140%" },
  ];
  return <View style={{ marginVertical: 18 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={ui.heading}>Lesson & reading text size</Text><Text style={[ui.heading, { color: green }]}>{sizes.find(size => size.value === value)?.label}</Text></View>
    <View style={{ height: 36, justifyContent: "center" }}>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: garden.line, position: "absolute", left: 0, right: 0 }} />
      <View style={{ height: 8, borderRadius: 4, backgroundColor: garden.green, position: "absolute", left: 0, width: value === "default" ? "17%" : value === "large" ? "50%" : "84%" }} />
      <View style={{ flexDirection: "row" }}>{sizes.map(size => <Pressable key={size.value} accessibilityRole="radio" accessibilityLabel={`Text size ${size.label}`} accessibilityState={{ selected: value === size.value }} onPress={() => onChange(size.value)} style={{ flex: 1, alignItems: "center", justifyContent: "center", height: 36 }}>
        <View style={{ height: 28, width: 28, borderRadius: 14, backgroundColor: value === size.value ? garden.forest : "transparent" }} />
    </Pressable>)}</View>
    </View>
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: garden.muted, fontFamily: font.bold, fontSize: 12 }}>A</Text><Text style={{ color: garden.muted, fontFamily: font.heavy, fontSize: 24 }}>A</Text></View>
  </View>;
}

function General() {
  const { logout, refreshSession } = useAuth();
  const resource = useResource(profileService.settings);
  const action = useAction();
  const reset = () => confirmAction("Reset all preferences?", "This will discard your changes and restore default preferences. Course language, starting level and onboarding stay as they are.", () => void action.run(async () => { await profileService.resetSettings(); await refreshSession(); await resource.refresh(); }, "Preferences reset."));
  const signOut = () => confirmAction("Sign out of Fluora?", "You will need to sign in again to access your account.", () => void action.run(async () => {
    try { await logout(); } finally { router.replace("/(auth)/welcome"); }
  }, "Signed out."));

  return <Page title="Make learning your own" eyebrow="" activeTab="Profile"><GardenSubtitle>Manage your account and learning preferences.</GardenSubtitle><ResourceState resource={resource} />
    <GardenCaption>ACCOUNT</GardenCaption>
    <Tile icon="person-outline" title="Profile & identity" detail="Your name and bio" section="edit-profile" />
    <Tile icon="shield-checkmark-outline" title="Sign-in & devices" detail="Password, sessions and account deletion" section="security" />
    <Tile icon="language-outline" title="App language" detail="Language used in Fluora" section="language" />
    <GardenCaption>LEARNING EXPERIENCE</GardenCaption>
    <Tile icon="notifications-outline" title="Reminders" detail="Choose what reaches you" section="notifications" />
    <Tile icon="accessibility-outline" title="Accessibility" detail="Text size, motion and captions" section="accessibility" />
    <Tile icon="eye-outline" title="Privacy & sharing" detail="Your progress and tutor history" section="privacy" />

    <Tile icon="flag-outline" title="Goals & commitment" detail="Daily target, promise and Flo companion" section="goals" />
    <Tile icon="leaf-outline" title="Focus mode" detail="A quieter lesson view" section="focus" />
    <Tile icon="cellular-outline" title="Low bandwidth" detail="Use less data" section="low-bandwidth" />
    <Tile icon="heart-outline" title="Wellbeing" detail="Set a break reminder" section="wellbeing" />
    <GardenCaption>HELP & DATA</GardenCaption>
    <Tile icon="help-circle-outline" title="Help center" detail="Articles and support" section="help" />
    <Tile icon="download-outline" title="Export my data" detail="Download a personal JSON copy" section="exports" />
    <ActionState action={action} />
    <View style={{ marginTop: 16, gap: 10 }}>
      <Button label="Reset preferences" danger disabled={action.busy || resource.loading} onPress={reset} />
      <Button label="Sign out" disabled={action.busy} onPress={signOut} />
    </View>
  </Page>;
}

function EditProfile() {
  const { refreshSession } = useAuth();
  const resource = useResource(profileService.profile);
  const action = useAction();
  const photoInput = useRef<ComponentRef<typeof TextInput>>(null);
  type ProfileEdits = Partial<Record<"displayName" | "username" | "bio" | "avatarUrl", string>>;
  const [edits, setEdits] = useState<ProfileEdits>({});
  const [validation, setValidation] = useState("");
  const profile = resource.data;
  const name = edits.displayName ?? profile?.displayName ?? "";
  const username = edits.username ?? profile?.username ?? "";
  const bio = edits.bio ?? profile?.bio ?? "";
  const avatar = edits.avatarUrl ?? profile?.avatarUrl ?? "";
  const dirty = Object.keys(edits).length > 0;
  const change = (key: keyof ProfileEdits, value: string) => {
    setValidation("");
    setEdits(current => {
      const next = { ...current, [key]: value };
      if (value === (profile?.[key] ?? "")) delete next[key];
      return next;
    });
  };
  const back = useFormBack(dirty, action.busy);
  const save = async () => {
    if (edits.displayName !== undefined && (!name.trim() || name.trim().length > 50)) return setValidation("Display name must be 1–50 characters.");
    if (!/^[a-z0-9_.-]{3,50}$/i.test(username.trim())) return setValidation("Username must be 3–50 letters, numbers, dots, underscores or hyphens.");
    if (bio.trim().length > 160) return setValidation("Bio must be 160 characters or fewer.");
    if (avatar.trim() && (!/^https?:\/\/\S+$/i.test(avatar.trim()) || avatar.trim().length > 500)) return setValidation("Photo URL must be a valid http(s) link.");
    setValidation("");
    await action.run(async () => {
      await profileService.updateProfile({
        ...(edits.displayName !== undefined && { displayName: name.trim() }),
        ...(edits.username !== undefined && { username: username.trim().toLowerCase() }),
        ...(edits.bio !== undefined && { bio: bio.trim() || null }),
        ...(edits.avatarUrl !== undefined && { avatarUrl: avatar.trim() || null }),
      });
      setEdits({});
      await refreshSession();
      await resource.refresh();
    }, "Profile saved.");
  };
  return <Page title="Make it yours" onBack={back} action={{ label: action.busy ? "Saving…" : "Save changes", onPress: () => void save(), disabled: action.busy || !profile || !dirty }}><GardenSubtitle>Your name and avatar help friends find you.</GardenSubtitle><ResourceState resource={resource} />
    {resource.data && <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 20, marginBottom: 30 }}>
        {avatar ? <Image source={{ uri: avatar }} style={{ width: 68, height: 68, borderRadius: 34 }} /> : <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: garden.mint, alignItems: "center", justifyContent: "center" }}><Text style={{ color: green, fontFamily: font.bold, fontSize: 18 }} translate={false}>{(name || resource.data.email).slice(0, 1).toUpperCase()}</Text></View>}
        <View style={{ flex: 1 }}><Text translate={!name} style={{ color: ink, fontFamily: font.heavy, fontSize: 24, lineHeight: 32 }}>{name || "Learner"}</Text><Pressable accessibilityRole="button" onPress={() => photoInput.current?.focus()} style={{ backgroundColor: garden.mint, borderRadius: 16, padding: 8, marginTop: 6, maxWidth: 160 }}><Text style={{ color: green, fontFamily: font.bold, fontSize: 12 }}>Change photo link</Text></Pressable></View>
      </View>
      <GardenCard><Text style={{ color: ink, fontFamily: font.bold, fontSize: 12 }}>Display name</Text><TextInput style={{ color: garden.muted, fontFamily: font.body, fontSize: 16, minHeight: 32 }} accessibilityLabel="Display name" maxLength={50} value={name} editable={!action.busy} onChangeText={value => change("displayName", value)} /></GardenCard>
      <GardenCard><Text style={{ color: ink, fontFamily: font.bold, fontSize: 12 }}>Username</Text><TextInput style={{ color: garden.muted, fontFamily: font.body, fontSize: 16, minHeight: 32 }} accessibilityLabel="Username" autoCapitalize="none" autoCorrect={false} maxLength={50} value={username} editable={!action.busy} onChangeText={value => change("username", value)} /><Text style={{ color: garden.muted, fontFamily: font.body, fontSize: 12 }}>3–50 letters, numbers, dots, underscores or hyphens. Your username is unique.</Text></GardenCard>
      <GardenCard><Text style={{ color: ink, fontFamily: font.bold, fontSize: 12 }}>Email address</Text><Text style={{ color: garden.muted, fontFamily: font.body, fontSize: 16, marginTop: 4 }} translate={false}>{resource.data.email}</Text></GardenCard>
      <GardenCard tint={garden.blue}><Text style={{ color: green, fontFamily: font.bold, fontSize: 15 }}>ABOUT ME</Text><TextInput style={{ color: garden.muted, fontFamily: font.body, fontSize: 14, minHeight: 70, textAlignVertical: "top", marginTop: 8 }} accessibilityLabel="About me" multiline maxLength={160} value={bio} editable={!action.busy} onChangeText={value => change("bio", value)} placeholder="What are you learning for?" /></GardenCard>
      <GardenCaption>PHOTO LINK</GardenCaption><TextInput ref={photoInput} style={ui.input} accessibilityLabel="Photo URL" maxLength={500} autoCapitalize="none" keyboardType="url" value={avatar} editable={!action.busy} onChangeText={value => change("avatarUrl", value)} placeholder="https://..." />
      {dirty && <Button label="Cancel changes" disabled={action.busy} onPress={() => {
        setEdits({}); setValidation(""); action.reset();
      }} />}
      {!!validation && <Text style={ui.error}>{validation}</Text>}<ActionState action={action} />
    </>}
  </Page>;
}

function Analytics() {
  const { language } = useAppLanguage();
  const resource = useResource(profileService.weeklyAnalytics);
  const progress = useResource(profileService.progress);
  const days = resource.data ?? [];
  const totalXp = days.reduce((sum, d) => sum + d.xp, 0);
  const totalAnswers = days.reduce((sum, d) => sum + d.answers, 0);
  const peakXp = Math.max(1, ...days.map(day => day.xp));

  return <Page title="Look how far you've grown!" action={{ label: "View daily goal", onPress: () => go("goals") }}>
    <GardenSubtitle>THIS WEEK · YOUR LAST 7 DAYS</GardenSubtitle>
    <ResourceState resource={resource} />
    {!resource.loading && !resource.error && <>
      <View style={{ height: 200, backgroundColor: garden.mint, borderRadius: 24, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 12 }}>
        {days.map(day => <View key={day.date} style={{ width: 32, alignItems: "center", gap: 8 }}>
          <View style={{ width: 24, height: Math.max(4, Math.round(144 * day.xp / peakXp)), borderRadius: 8, backgroundColor: garden.green }} />
          <Text style={{ color: green, fontFamily: font.bold, fontSize: 12 }}>{formatUiDate(day.date + "T12:00:00", language, { weekday: "narrow" })}</Text>
        </View>)}
      </View>
      <GardenCard><Text style={{ color: ink, fontFamily: font.heavy, fontSize: 18 }}>{totalXp} XP</Text><Text style={{ color: garden.muted, fontFamily: font.body, fontSize: 14 }}>Earned this week</Text></GardenCard>
      <GardenCard><Text style={{ color: ink, fontFamily: font.heavy, fontSize: 18 }}>{totalAnswers} answers</Text><Text style={{ color: garden.muted, fontFamily: font.body, fontSize: 14 }}>Practice completed this week</Text></GardenCard>
      <GardenCard><Text style={{ color: ink, fontFamily: font.heavy, fontSize: 18 }}>{progress.data?.completedLessons ?? "—"} lessons</Text><Text style={{ color: garden.muted, fontFamily: font.body, fontSize: 14 }}>Total completed lessons</Text></GardenCard>
      <GardenCaption>DAILY BREAKDOWN</GardenCaption>
      {days.length ? days.map(day => <View key={day.date} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8 }}><Text style={{ color: ink, fontFamily: font.bold }}>{formatUiDate(day.date + "T12:00:00", language, { weekday: "short", month: "short", day: "numeric" })}</Text><Text style={{ color: green, fontFamily: font.bold }}>{day.xp} XP</Text></View>) : <Empty text="No learning activity recorded in the past 7 days." />}
    </>}
  </Page>;
}

type EditableKey =
  | "appLanguage"
  | "textSize"
  | "reducedMotion"
  | "captions"
  | "focusMode"
  | "lowBandwidth"
  | "wellbeingTimerMinutes"
  | "progressVisibility"
  | "discoverable"
  | "saveTutorHistory"
  | "useChatsForPersonalization"
  | "includePersonalDetails"
  | "reminderEnabled"
  | "reminderTime"
  | "timezone"
  | "notifyPromotionalNews"
  | "notifyWeeklySummaryEmail"
  | "notifyFriendActivity"
  | "notifyFriendRequests"
  | "notifyRewards"
  | "notifyReminders"
  | "dailyGoalMinutes"
  | "dailyTimeBudgetMinutes"
  | "learningPromise"
  | "floCompanion";

function OfflineUsage({ owner }: { owner: string }) {
  const { language } = useAppLanguage();
  const { entries, error, loading } = useDownloads(owner);
  if (error) return <Text accessibilityRole="alert" style={ui.error}>{error}</Text>;
  if (loading) return <Copy>Loading downloads…</Copy>;
  const bytes = completedDownloadBytes(entries);
  const percent = Math.min(100, bytes * 100 / STORAGE_LIMIT);
  return <GardenCard>
    <Heading>Downloaded content on this device</Heading>
    <Copy translate={false}>{new Intl.NumberFormat(language).format(bytes)} B / 200 MiB</Copy>
    <View accessible={false} style={{ height: 8, borderRadius: 4, backgroundColor: garden.mint }}>
      <View style={{ width: `${percent}%`, height: 8, borderRadius: 4, backgroundColor: green }} />
    </View>
    <Copy>Storage used by this account’s completed downloads. Network data savings are not measured.</Copy>
  </GardenCard>;
}

function BreakTime({ owner, minutes }: { owner: string; minutes: number }) {
  const seconds = useSyncExternalStore(breakClock.subscribe, () => breakClock.remaining(owner, minutes));
  if (!minutes) return <Text>Off</Text>;
  return <>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</>;
}

function Preferences({ section }: { section: string }) {
  const { refreshSession, user } = useAuth();
  const resource = useResource(profileService.settingsWithCapabilities);
  const action = useAction();
  const [draft, setDraft] = useState<Settings | null>(null);
  const [confirmedLanguage, setConfirmedLanguage] = useState<Settings["appLanguage"] | null>(null);
  const [error, setError] = useState("");
  const previous = useRef<Settings | null>(null);
  useEffect(() => {
    if (!resource.data) return;
    const latest = resource.data.settings;
    const baseline = previous.current;
    previous.current = latest;
    setDraft(current => {
      if (!baseline || !current) return latest;
      const edits = Object.entries(current).filter(([key, value]) => value !== baseline[key as keyof Settings]);
      return { ...latest, ...Object.fromEntries(edits) };
    });
  }, [resource.data]);
  const set = <K extends EditableKey>(key: K, value: Settings[K]) => setDraft(d => d ? { ...d, [key]: value } : d);

  const fields: Record<string, EditableKey[]> = {
    language: ["appLanguage"],
    accessibility: ["textSize", "reducedMotion", "captions"],
    "large-type": ["textSize"],
    focus: ["focusMode"],
    "low-bandwidth": ["lowBandwidth"],
    wellbeing: ["wellbeingTimerMinutes"],
    privacy: ["progressVisibility", "discoverable", "saveTutorHistory", "useChatsForPersonalization", "includePersonalDetails"],
    notifications: ["reminderEnabled", "reminderTime", "notifyFriendActivity", "notifyFriendRequests", "notifyRewards", "notifyReminders", "notifyPromotionalNews", "notifyWeeklySummaryEmail", "timezone"],
    goals: ["dailyGoalMinutes", "dailyTimeBudgetMinutes", "learningPromise", "floCompanion"],
  };

  const titles: Record<string, string> = {
    language: "Choose your app language",
    accessibility: "Learn more comfortably",
    "large-type": "Larger text preview",
    focus: "Focus mode",
    "low-bandwidth": "Low-bandwidth mode",
    wellbeing: "Wellbeing timer",
    privacy: "Your data belongs to you",
    notifications: "Just the right reminders",
    goals: "Goals & commitment",
  };

  const subtitles: Record<string, string> = {
    accessibility: "Adjust the experience to suit your needs.",
    "large-type": "See how lesson text will appear.",
    privacy: "You're in control of what you share.",
    notifications: "Choose when you'd like a little nudge.",
    "low-bandwidth": "Download content and save data.",
    wellbeing: "Rest briefly before continuing.",
    focus: "A calmer lesson view with fewer distractions.",
  };

  const saved = resource.data?.settings;
  const capabilities = resource.data?.capabilities.settings;
  const dirty = !!draft && !!saved && fields[section]?.some(k => draft[k] !== saved[k]);

  const save = async () => {
    if (!draft || !saved || !fields[section]) return;
    if (section === "notifications" && draft.reminderEnabled && !draft.reminderTime) return setError("Choose a reminder time before saving.");
    if (section === "notifications" && draft.reminderTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.reminderTime)) return setError("Use HH:MM for reminder time.");
    if (section === "notifications" && draft.timezone) {
      try { new Intl.DateTimeFormat("en", { timeZone: draft.timezone }); }
      catch { return setError("Enter a valid IANA time zone."); }
    }
    if (section === "goals") {
      if (draft.dailyGoalMinutes !== null && (!Number.isInteger(draft.dailyGoalMinutes) || draft.dailyGoalMinutes < 1 || draft.dailyGoalMinutes > 240)) return setError("Daily goal must be 1–240 minutes.");
      if (draft.dailyTimeBudgetMinutes !== null && (!Number.isInteger(draft.dailyTimeBudgetMinutes) || draft.dailyTimeBudgetMinutes < 1 || draft.dailyTimeBudgetMinutes > 240)) return setError("Time budget must be 1–240 minutes.");
      if (draft.learningPromise && draft.learningPromise.trim().length > 200) return setError("Learning promise must be 200 characters or fewer.");
    }
    setError("");
    const patch = Object.fromEntries(fields[section].filter(k => section === "language" || draft[k] !== saved[k]).map(k => [k, draft[k]])) as Partial<Settings>;
    const applied = await action.run(async () => {
      const updated = await profileService.updateSettings(patch);
      previous.current = updated;
      setDraft(updated);
      await refreshSession();
      await resource.refresh();
    }, "Preferences saved.");
    if (applied && section === "language") setConfirmedLanguage(draft.appLanguage);
  };

  const clearTutor = () => confirmAction("Clear tutor chat history?", "All past Flo conversations will be permanently deleted. This cannot be undone.", () => void action.run(async () => {
    await profileService.clearTutorChats();
  }, "Tutor chat history cleared."));

  const back = useFormBack(dirty, action.busy);

  if (section === "language" && confirmedLanguage) {
    return <Page title="You're all set!" footer="none" onBack={() => setConfirmedLanguage(null)}
      action={{ label: "Continue", onPress: () => router.replace("/(tabs)/profile") }}>
      <Image source={require("../../assets/fluora-flo-sprout.png")} accessible={false}
        style={{ width: 128, height: 128, alignSelf: "center" }} resizeMode="contain" />
      <GardenSubtitle>{confirmedLanguage === "vi" ? "Fluora will use Vietnamese across the app." : "Fluora will use English across the app."}</GardenSubtitle>
      <GardenCard tint={garden.mint}><Text translate={false} style={ui.heading}>{confirmedLanguage === "vi" ? "Tiếng Việt" : "English"}</Text><Copy>App language</Copy></GardenCard>
      <Pressable accessibilityRole="button" onPress={() => setConfirmedLanguage(null)}>
        <GardenCard tint={garden.mint}><Text style={ui.heading}>Change it anytime</Text><Copy>Settings → App language</Copy></GardenCard>
      </Pressable>
    </Page>;
  }
  const saveLabel = section === "language" ? (draft?.appLanguage === "vi" ? "Use Vietnamese" : "Use English") : "Save preferences";
  return <Page title={titles[section] || "Preferences"} footer={["language", "low-bandwidth", "wellbeing"].includes(section) ? "none" : "local"} eyebrow={section === "low-bandwidth" || section === "wellbeing" ? "ACCESSIBILITY" : "YOUR PERSONAL SPACE"} onBack={back} action={{ label: action.busy ? "Saving…" : saveLabel, onPress: () => void save(), disabled: action.busy || !saved || !draft || (!dirty && section !== "language") || (section === "wellbeing" && draft?.wellbeingTimerMinutes !== null && (!Number.isInteger(draft?.wellbeingTimerMinutes) || (draft?.wellbeingTimerMinutes ?? 0) < 5 || (draft?.wellbeingTimerMinutes ?? 0) > 180)) }}>
    {subtitles[section] && <GardenSubtitle>{subtitles[section]}</GardenSubtitle>}<ResourceState resource={resource} />
    {draft && saved && <>
      {section === "language" && <>
        <GardenSubtitle>Your course language stays the same. Only the app interface changes.</GardenSubtitle>
        {(["en", "vi"] as const).map(code => (
          <Pressable key={code} accessibilityRole="radio" accessibilityState={{ selected: draft.appLanguage === code }}
            disabled={action.busy} onPress={() => set("appLanguage", code)}
            style={{ minHeight: 56, marginBottom: 16, padding: 12, justifyContent: "center", alignItems: "center",
              borderRadius: 16, borderWidth: 1, borderColor: garden.line, backgroundColor: draft.appLanguage === code ? garden.mint : "white" }}>
            <Text translate={false} style={{ fontFamily: font.bold, color: draft.appLanguage === code ? green : ink, fontSize: 16 }}>
              {code === "en" ? "English" : "Tiếng Việt"}
            </Text>
          </Pressable>
        ))}
      </>}

      {section === "accessibility" || section === "large-type" ? <>
        <GardenCaption>LIVE PREVIEW</GardenCaption>
        <View style={{ backgroundColor: "#EAF8DE", borderRadius: 16, padding: 14, minHeight: 152 }}>
          <Text style={{ fontFamily: "Nunito_800ExtraBold", color: green, fontSize: draft.textSize === "extra_large" ? 28 : draft.textSize === "large" ? 24 : 20, fontWeight: "800", lineHeight: draft.textSize === "extra_large" ? 37 : 32 }}>A little, every day.</Text>
          <Text style={{ fontFamily: "Nunito_700Bold", color: ink, fontSize: draft.textSize === "extra_large" ? 22 : draft.textSize === "large" ? 18 : 16, fontWeight: "700", lineHeight: draft.textSize === "extra_large" ? 30 : 25 }}>This is how lesson text will appear.</Text>
        </View>
        <TextSizePicker value={draft.textSize} onChange={v => set("textSize", v)} />
        {section === "accessibility" && <>
          <Toggle title="Reduced motion" detail="Fewer animated effects" value={draft.reducedMotion} onChange={v => set("reducedMotion", v)} />
          <Toggle title="Listening captions" detail="Show captions with audio lessons" value={draft.captions} onChange={v => set("captions", v)} />
        </>}
      </> : null}

      {section === "focus" && <><GardenCard tint={garden.mint}><Text style={{ fontSize: 20, fontFamily: font.heavy, color: ink }}>What did you learn today?</Text><Text style={ui.text}>A quieter view for your lessons.</Text></GardenCard><Toggle title="Focus mode" value={draft.focusMode} onChange={v => set("focusMode", v)} /></>}

      {section === "low-bandwidth" && <><GardenCaption>DATA SAVER</GardenCaption><Text style={{ color: green, fontFamily: font.heavy, fontSize: 32, lineHeight: 40 }}>{draft.lowBandwidth ? "Data saver on" : "Standard"}</Text>{user && <OfflineUsage key={user.id} owner={user.id} />}
        <GardenCard tint={garden.mint}><Text style={{ color: green, fontFamily: font.bold }}>Text-first lessons · {draft.lowBandwidth ? "ON" : "OFF"}</Text></GardenCard>
        <GardenCard><Text style={{ color: green, fontFamily: font.bold }}>Defer large media · {draft.lowBandwidth ? "ON" : "OFF"}</Text></GardenCard>
        <Toggle title="Low-bandwidth mode" detail="Prefer lighter lesson content" value={draft.lowBandwidth} onChange={v => set("lowBandwidth", v)} />
      </>}

      {section === "wellbeing" && <><GardenCaption>A HEALTHY PAUSE</GardenCaption><View style={{ alignSelf: "center", minWidth: 204, minHeight: 204, borderRadius: 102, backgroundColor: garden.mint, alignItems: "center", justifyContent: "center", marginVertical: 28 }}><View style={{ minWidth: 134, minHeight: 134, borderRadius: 67, backgroundColor: "white", alignItems: "center", justifyContent: "center" }}><Text style={{ color: green, fontFamily: font.heavy, textAlign: "center", fontSize: 38 }}><BreakTime owner={user?.id ?? ""} minutes={saved?.wellbeingTimerMinutes ?? 0} /></Text></View></View><Text style={{ color: ink, fontFamily: font.heavy, textAlign: "center", fontSize: 21 }}>Break reminder</Text><View style={{ flexDirection: "row", gap: 14, marginVertical: 28 }}><Text style={{ flex: 1, textAlign: "center", backgroundColor: garden.blue, color: "#286CB5", borderRadius: 16, padding: 8, fontFamily: font.bold, fontSize: 12 }}>Breathe in · 4 sec</Text><Text style={{ flex: 1, textAlign: "center", backgroundColor: garden.mint, color: green, borderRadius: 16, padding: 8, fontFamily: font.bold, fontSize: 12 }}>Breathe out · 6 sec</Text></View><Text style={{ color: garden.muted, fontFamily: font.body, textAlign: "center", marginBottom: 18 }}>Return when you feel ready.</Text>
        <Copy>Time remaining uses your saved interval. Save changes to restart the timer.</Copy>
        <Choice title="Break reminder" value={String(draft.wellbeingTimerMinutes ?? "off")} choices={["off", "5", "15", "30", "60"].map(v => ({ value: v, label: v === "off" ? "Off" : v + " min" }))} onChange={v => set("wellbeingTimerMinutes", v === "off" ? null : Number(v))} />
        <Copy>Custom interval (5–180 minutes)</Copy><Copy>The reminder appears after this much foreground time in Fluora. It pauses while the app is in the background.</Copy><TextInput style={ui.input} accessibilityLabel="Custom break interval" keyboardType="number-pad" value={draft.wellbeingTimerMinutes === null ? "" : String(draft.wellbeingTimerMinutes)} onChangeText={v => { if (/^\d{0,3}$/.test(v)) set("wellbeingTimerMinutes", v ? Number(v) : null); }} />
      </>}

      {section === "privacy" && <><GardenCaption>WHO CAN SEE YOUR LEARNING?</GardenCaption>
        <View style={{ flexDirection: "row", gap: 9, marginBottom: 22 }}>{([{ value: "private", label: "Only me", detail: "Private" }, { value: "friends", label: "Friends", detail: "Connected" }, { value: "public", label: "Everyone", detail: "Public" }] as const).map(option => <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ selected: draft.progressVisibility === option.value }} onPress={() => set("progressVisibility", option.value)} style={{ flex: 1, minHeight: 100, backgroundColor: draft.progressVisibility === option.value ? garden.mint : "#F7FAF6", borderRadius: 16, padding: 12 }}><Text style={{ color: green, fontFamily: font.bold, fontSize: 15 }}>{option.label}</Text><Text style={{ color: garden.muted, fontFamily: font.bold, fontSize: 12, marginTop: 8 }}>{option.detail}</Text></Pressable>)}</View>
        <GardenCaption>DATA PERMISSIONS</GardenCaption>
        <GardenCard>
          {[
            ["Progress", "Store · Learning progress is saved to your account.", "Share · The audience selected above can see your progress."],
            ["Voice samples", "Store · Recordings stay on this device.", "Share · Audio upload and sharing are unavailable."],
            ["AI chats", "Store · Unsaved chats expire after 60 minutes of inactivity.", "Share · Raw transcripts are private."],
          ].map(([category, store, share]) => <View key={category} style={{ paddingVertical: 8 }}>
            <Heading>{category}</Heading>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <View style={{ flexGrow: 1, flexBasis: 120 }}><Copy>{store}</Copy></View>
              <View style={{ flexGrow: 1, flexBasis: 120 }}><Copy>{share}</Copy></View>
            </View>
          </View>)}
        </GardenCard>
        <Toggle title="Find me in discovery" value={draft.discoverable} onChange={v => set("discoverable", v)} />
        <Toggle title="Save tutor history" detail="Keep past AI tutor conversations" value={draft.saveTutorHistory} onChange={v => set("saveTutorHistory", v)} />
        <Toggle title="Use chats for personalization" detail="Use earlier messages from this conversation." value={draft.useChatsForPersonalization} onChange={v => set("useChatsForPersonalization", v)} />
        <Toggle title="Include personal details" detail="Allow Flo to use your name, starting level and learning language." value={draft.includePersonalDetails} onChange={v => set("includePersonalDetails", v)} />
        <View style={{ marginTop: 12, marginBottom: 8 }}><Button label="Clear tutor chat history" danger disabled={action.busy} onPress={clearTutor} /></View>
        <Tile icon="download-outline" title="Export my data" detail="Get a personal copy" section="exports" />
      </>}

      {section === "notifications" && <>
        <Copy>Study reminders and promotional news appear inside Fluora. Device push is unavailable.</Copy>
        <Toggle title="Daily study reminder" value={draft.reminderEnabled} onChange={v => set("reminderEnabled", v)} />
        {draft.reminderEnabled && <><Copy>Reminder time (HH:MM)</Copy><TextInput style={ui.input} accessibilityLabel="Reminder time" value={draft.reminderTime || ""} onChangeText={v => set("reminderTime", v || null)} placeholder="19:00" /></>}
        {draft.reminderEnabled && <><Copy>Reminder time zone</Copy><TextInput style={ui.input} accessibilityLabel="Reminder time zone" autoCapitalize="none" autoCorrect={false} placeholder="UTC" value={draft.timezone ?? ""} onChangeText={v => set("timezone", v.trim() || null)} /></>}
        <Toggle title="Promotional news" detail="Announcements appear in your in-app inbox." value={draft.notifyPromotionalNews} onChange={v => set("notifyPromotionalNews", v)} />
        <Toggle title="Weekly summary email" detail={capabilities?.notifyWeeklySummaryEmail === "implemented" ? "Weekly summaries go to the local demo mailbox." : "The local demo mailbox is not configured."} value={draft.notifyWeeklySummaryEmail} onChange={v => set("notifyWeeklySummaryEmail", v)} />
        <Button label="View delivery status" onPress={() => router.push("/community/notifications")} />
        <Toggle title="Friend activity" value={draft.notifyFriendActivity} onChange={v => set("notifyFriendActivity", v)} />
        <Toggle title="Friend requests" value={draft.notifyFriendRequests} onChange={v => set("notifyFriendRequests", v)} />
        <Toggle title="Rewards" value={draft.notifyRewards} onChange={v => set("notifyRewards", v)} />
        <Toggle title="Learning reminders" value={draft.notifyReminders} onChange={v => set("notifyReminders", v)} />
      </>}

      {section === "goals" && <><Text style={ui.text}>Set your personal learning targets and companion.</Text>
        <Choice title="Daily learning goal" value={String(draft.dailyGoalMinutes ?? "none")} choices={minuteChoices(draft.dailyGoalMinutes, [5, 10, 15, 20, 30, 45, 60])} onChange={v => set("dailyGoalMinutes", v === "none" ? null : Number(v))} />
        <Choice title="Daily time budget" value={String(draft.dailyTimeBudgetMinutes ?? "none")} choices={minuteChoices(draft.dailyTimeBudgetMinutes, [5, 10, 15, 20, 30, 60])} onChange={v => set("dailyTimeBudgetMinutes", v === "none" ? null : Number(v))} />
        <Choice title="Flo Companion" value={draft.floCompanion ?? "none"} choices={[{ value: "none", label: "None" }, ...COMPANIONS.map(c => ({ value: c.id, label: c.name })), ...(draft.floCompanion && !COMPANIONS.some(c => c.id === draft.floCompanion) ? [{ value: draft.floCompanion, label: `Current: ${draft.floCompanion}` }] : [])]} onChange={v => set("floCompanion", v === "none" ? null : v)} />
        <Copy>Learning promise</Copy><TextInput style={ui.input} accessibilityLabel="Learning promise" maxLength={200} value={draft.learningPromise ?? ""} onChangeText={v => set("learningPromise", v.trim() ? v : null)} placeholder="E.g. Practice 15 minutes before breakfast" />
      </>}

      {section === "wellbeing" && draft.wellbeingTimerMinutes !== null && (!Number.isInteger(draft.wellbeingTimerMinutes) || draft.wellbeingTimerMinutes < 5 || draft.wellbeingTimerMinutes > 180) && <Text style={ui.error}>Choose 5–180 minutes.</Text>}
      {dirty && <Button label="Cancel changes" disabled={action.busy} onPress={() => {
        setDraft(saved); setError(""); action.reset();
      }} />}
      {!!error && <Text style={ui.error}>{error}</Text>}<ActionState action={action} />
    </>}
  </Page>;
}

function Security() {
  const { logout, user } = useAuth();
  const { language } = useAppLanguage();
  const resource = useResource(profileService.profile);
  const sessions = useResource(profileService.sessions);
  const action = useAction();
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [validation, setValidation] = useState("");

  const changePassword = async () => {
    if (resource.data?.hasPassword && !currentPassword) return setValidation("Enter your current password.");
    if (newPassword.length < 8 || newPassword.length > 128) return setValidation("New password must be 8–128 characters.");
    setValidation("");
    confirmAction("Change password?", "Other devices will be signed out.", async () => {
      const updated = await action.run(async () => {
        try {
          await profileService.changePassword(currentPassword, newPassword);
        } catch (cause) {
          throw new Error(authErrorMessage(cause, "change"));
        }
      }, "Password changed. Other devices were signed out.");
      if (updated) {
        setCurrentPassword("");
        setNewPassword("");
        await sessions.refresh();
      }
    });
  };

  const signOut = () => confirmAction("Sign out of Fluora?", "You will need to sign in again to access your account.", () => void action.run(async () => {
    try { await logout(); } finally { router.replace("/(auth)/welcome"); }
  }, "Signed out."));

  return <Page title="Keep your account safe" footer="none" action={{ label: action.busy ? "Updating…" : "Change password", onPress: () => void changePassword(), disabled: action.busy || !resource.data }}><GardenSubtitle>Manage your sign-in details and connected devices.</GardenSubtitle><ResourceState resource={resource} />
    {resource.data && <><View style={{ flexDirection: "row", alignItems: "center", gap: 20, marginTop: 8, marginBottom: 24 }}><View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: garden.mint, alignItems: "center", justifyContent: "center" }}><Text style={{ color: green, fontFamily: font.heavy, fontSize: 32 }}>✓</Text></View><View style={{ flex: 1 }}><Text style={{ color: green, fontFamily: font.heavy, fontSize: 24 }}>Account protected</Text><Text style={{ color: garden.muted, fontFamily: font.bold, fontSize: 12 }} translate={false}>{resource.data.hasPassword ? "Password set" : "Google sign-in"} · {resource.data.email}</Text></View></View>
      <GardenCaption>SIGNED-IN SESSIONS</GardenCaption><ResourceState resource={sessions} />
      {!sessions.loading && !sessions.error && (sessions.data?.length ? sessions.data.map(s => <GardenCard key={s.id} tint={s.current ? garden.mint : "white"}>
        <Text style={{ color: green, fontFamily: font.bold, fontSize: 15 }}>{s.deviceName || s.userAgent || "Device"}{s.current ? " · Active now" : ""}</Text>
        <Text style={{ color: garden.muted, fontFamily: font.bold, fontSize: 12, marginTop: 6 }}>Last used {formatUiDate(s.lastUsedAt, language, { dateStyle: "medium", timeStyle: "short" })}</Text>
        {!s.current && <Button label="Sign out device" danger disabled={action.busy} onPress={() => confirmAction("Sign out this device?", "This session will be revoked.", () => void action.run(async () => { await profileService.revokeSession(s.id); await sessions.refresh(); }, "Device signed out."))} />}
      </GardenCard>) : <Empty text="No active sessions." />)}
      <GardenCaption>CHANGE PASSWORD</GardenCaption>
      {resource.data.hasPassword && <TextInput accessibilityLabel="Current password" secureTextEntry style={ui.input} value={currentPassword} onChangeText={setCurrentPassword} placeholder="Current password" />}
      <TextInput accessibilityLabel="New password" secureTextEntry style={ui.input} value={newPassword} onChangeText={setNewPassword} placeholder="New password (8–128 characters)" />
      {!!validation && <Text style={ui.error}>{validation}</Text>}
      <View style={{ marginTop: 12, marginBottom: 12 }}>
        <Button label="Sign out this account" disabled={action.busy} onPress={signOut} />
      </View>
      <Heading>Delete account</Heading><Copy>This permanently removes your account and personal data. Enter your email to confirm.</Copy>
      <TextInput accessibilityLabel="Confirm email" autoCapitalize="none" keyboardType="email-address" style={ui.input} value={email} onChangeText={setEmail} placeholder={resource.data.email} />
      <ActionState action={action} />
      <Button label="Delete my account" danger disabled={action.busy || email.trim().toLowerCase() !== resource.data.email.toLowerCase()} onPress={() => confirmAction("Permanently delete account?", "Your account and personal data will be deleted. This cannot be undone.", () => void action.run(async () => {
        await profileService.deleteAccount(email.trim());
        try { if (user) await eraseDownloads(user.id); } catch {
          Alert.alert("Account deleted", "Some local download files could not be removed. Clear Fluora's app storage in your device settings to remove remaining files.");
        }
        // The deleted account returns 401 to logout; AuthContext still clears local state.
        try { await logout(); } catch (cause) {
          if (!(cause instanceof ApiError && cause.status === 401)) throw cause;
        } finally { router.replace("/(auth)/welcome"); }
      }, "Account deleted."))} />
    </>}
  </Page>;
}

export { General, EditProfile, Preferences, Security, Analytics };
