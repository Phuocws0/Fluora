import { Directory, File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import { router, useLocalSearchParams } from "expo-router";
import { useState, useEffect, useRef, useCallback } from "react";
import { Image, Platform, View } from "react-native";
import { ActionState, Button, Card, Copy, Empty, Heading, ResourceState, confirmAction, ui, useAction, useResource } from "../../features/shared/feature-ui";
import { useFormBack } from "./use-form-back";
import { screenshotData, shareExport } from "./support-files";
import { profileService } from "./service";
import { font, garden, GardenCaption, GardenCard, GardenSubtitle, Page } from "./garden-ui";
import { PreferenceModal } from "../../components/PreferenceModal";
import { useAuth } from "../auth/AuthContext";
import { formatUiDate, translateCopy, LocalizedPressable as Pressable, LocalizedText as Text, LocalizedTextInput as TextInput, useAppLanguage } from "../i18n/i18n";

function go(section: string) { router.push({ pathname: "/settings/[section]", params: { section } }); }
function searchText(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d");
}

function Help() {
  const { language } = useAppLanguage();
  const articles = useResource(profileService.articles);
  const requests = useResource(profileService.requests);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [expanded, setExpanded] = useState<string | null>();
  const term = searchText(query);
  const visible = (articles.data ?? []).filter(article => {
    if (category !== "all" && article.category !== category) return false;
    const title = translateCopy(article.title, language);
    const body = translateCopy(article.body, language);
    return searchText(title + " " + body).includes(term);
  });
  const openId = expanded === undefined && !term && category === "all" ? visible[0]?.id : expanded;
  return <Page title="How can we help?" action={{ label: "Contact support", onPress: () => go("support") }}><GardenSubtitle>Find quick answers about your learning experience.</GardenSubtitle>
    <GardenCard><Text style={{ color: garden.ink, fontFamily: font.bold, fontSize: 12 }}>Search the help center</Text><TextInput style={{ color: garden.muted, fontFamily: font.body, fontSize: 16, minHeight: 32 }} accessibilityLabel="Search help articles" value={query} onChangeText={setQuery} placeholder="Try “offline”" /></GardenCard>
    <View style={{ flexDirection: "row", gap: 9, marginVertical: 16 }}>{["account", "learning", "practice"].map(c => <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: category === c }} onPress={() => setCategory(category === c ? "all" : c)} style={{ flex: 1, backgroundColor: garden.mint, borderRadius: 16, minHeight: 34, justifyContent: "center", paddingHorizontal: 8 }}><Text style={{ color: garden.forest, fontFamily: font.bold, fontSize: 12 }}>{c === "practice" ? "Practice" : c[0].toUpperCase() + c.slice(1)}</Text></Pressable>)}</View>
    <ResourceState resource={articles} />
    {!articles.loading && !articles.error && (visible.length ? visible.map((article) => <Pressable key={article.id} accessibilityRole="button" accessibilityState={{ expanded: openId === article.id }} onPress={() => setExpanded(openId === article.id ? null : article.id)} style={{ borderRadius: 16, backgroundColor: openId === article.id ? garden.mint : "white", padding: 14, minHeight: openId === article.id ? 116 : 52, marginBottom: 10 }}><Text style={{ color: garden.forest, fontFamily: font.bold, fontSize: 15 }}>{article.title}{openId !== article.id ? "  +" : ""}</Text>{(openId === article.id) && <Text style={{ color: garden.muted, fontFamily: font.body, fontSize: 13, lineHeight: 19, marginTop: 8 }}>{article.body}</Text>}</Pressable>) : <Empty text="No matching articles. Try another search or contact support." />)}
    <GardenCaption>YOUR REQUESTS</GardenCaption><ResourceState resource={requests} />
    {!requests.loading && !requests.error && (requests.data?.length ? requests.data.map(r => <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/settings/[section]", params: { section: "support", requestId: r.id } })} style={ui.card}><Text style={{ fontWeight: "700", color: "#20352B" }}>{r.status === "open" ? "Open" : "Closed"} · {formatUiDate(r.createdAt, language, { dateStyle: "medium" })}</Text><Text style={ui.text} numberOfLines={2} translate={false}>{r.message}</Text></Pressable>) : <Empty text="You have no support requests yet." />)}
  </Page>;
}
function RequestDetail({ id, back }: { id: string; back: () => void }) {
  const { language } = useAppLanguage();
  const resource = useResource(useCallback(() => profileService.request(id), [id]));
  const detail = resource.data;
  return <Page title="Support request" onBack={back}>
    <ResourceState resource={resource} />
    {detail && <GardenCard><Heading translate={false}>#{detail.id.slice(0, 8)}</Heading><Copy>{detail.status === "open" ? "Open" : "Closed"}</Copy>
      <Copy translate={false}>{formatUiDate(detail.createdAt, language, { dateStyle: "medium", timeStyle: "short" })}</Copy>
      <Copy translate={false}>{detail.message}</Copy>
      {detail.screenshot?.startsWith("data:image/") ? <Image accessibilityLabel="Attached screenshot" source={{ uri: detail.screenshot }} style={{ height: 200 }} resizeMode="contain" /> : detail.screenshot && <Copy translate={false}>{detail.screenshot}</Copy>}
    </GardenCard>}
  </Page>;
}

function Support() {
  const { language } = useAppLanguage();
  const resource = useResource(profileService.requests);
  const action = useAction();
  const { requestId } = useLocalSearchParams<{ requestId?: string }>();
  const [selected, setSelected] = useState<string | null>(requestId ?? null);
  const [sent, setSent] = useState<string | null>(null);
  const [issueCategory, setIssueCategory] = useState("learning");
  const [message, setMessage] = useState(""); const [screenshot, setScreenshot] = useState(""); const [attachedImage, setAttachedImage] = useState<string | null>(null); const [editing, setEditing] = useState<string | null>(null); const [validation, setValidation] = useState("");
  const clear = () => { setEditing(null); setIssueCategory("learning"); setMessage(""); setScreenshot(""); setAttachedImage(null); setValidation(""); };
  const hasDraft = Boolean(editing || message || screenshot || attachedImage || issueCategory !== "learning");
  const leave = useCallback(() => {
    if (selected) setSelected(null);
    else if (sent) setSent(null);
    else router.back();
  }, [selected, sent]);
  const [picking, setPicking] = useState(false);
  const pickerLock = useRef(false);
  const back = useFormBack(hasDraft && !selected && !sent, action.busy || picking, leave);
  const pickScreenshot = async (source: "camera" | "photos") => {
    if (pickerLock.current) return;
    pickerLock.current = true;
    setPicking(true);
    try {
      if (source === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        return setValidation("Camera access was denied. Choose a photo or paste a link.");
      }
      const pick = source === "camera" ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
      const result = await pick({ mediaTypes: ["images"], base64: true, quality: 0.85 });
      if (result.canceled) return;
      const asset = result.assets[0];
      try {
        setAttachedImage(screenshotData(asset?.base64));
        setScreenshot("");
        setValidation("");
      } catch (error) { setValidation((error as Error).message); }
      finally {
        // Remove only the native picker's cache copy. A gallery or document URI belongs to the user.
        if (asset?.uri?.startsWith("file://") && new File(asset.uri).parentDirectory.uri === new Directory(Paths.cache, "ImagePicker").uri) {
          try { const file = new File(asset.uri); if (file.exists) file.delete(); }
          catch { setValidation("Could not remove the temporary photo. Clear Fluora’s cache in device settings."); }
        }
      }
    } catch { setValidation(source === "camera" ? "Could not open the camera. Choose a photo or paste a link." : "Could not open your photos. Try again or paste a link."); }
    finally { pickerLock.current = false; setPicking(false); }
  };
  const save = async () => {
    const trimmed = message.trim();
    if (!trimmed || trimmed.length > 5000) return setValidation("Message must be 1–5000 characters.");
    if (screenshot.trim().length > 500) return setValidation("Screenshot reference must be 500 characters or fewer.");
    setValidation("");
    const image = attachedImage || screenshot.trim();
    const ok = await action.run(async () => { if (editing) await profileService.updateRequest(editing, trimmed, image || null, issueCategory); else {
      const result = await profileService.createRequest(trimmed, image || undefined, issueCategory);
      setSent(result.request.id);
    } }, editing ? "Request updated." : "Request sent.");
    if (ok) { clear(); await resource.refresh(); }
  };
  if (sent) return <Page title="Request sent." onBack={() => setSent(null)} action={{ label: "View request", onPress: () => { setSelected(sent); setSent(null); } }}>
    <GardenSubtitle>Your request was received.</GardenSubtitle><Copy translate={false}>#{sent.slice(0, 8)}</Copy></Page>;
  if (selected) return <RequestDetail key={selected} id={selected} back={() => setSelected(null)} />;
  return <Page title="We're here to listen" onBack={back} action={{ label: action.busy ? "Sending…" : editing ? "Save request" : "Send request", onPress: () => void save(), disabled: action.busy || picking }}><GardenSubtitle>Tell us what happened so we can help.</GardenSubtitle><ResourceState resource={resource} />
    <Text style={{ color: garden.forest, fontFamily: font.bold, fontSize: 12, marginBottom: 22 }}>1 / Describe     2 / Evidence     3 / Send</Text>
    <GardenCard><Text style={{ color: garden.ink, fontFamily: font.bold, fontSize: 12 }}>Issue category</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>{[{ id: "account", label: "Account" }, { id: "learning", label: "Learning" }, { id: "technical", label: "Technical" }, { id: "offline-downloads", label: "Offline downloads" }].map(category => <Pressable key={category.id} disabled={action.busy} accessibilityRole="radio" accessibilityState={{ selected: issueCategory === category.id }} onPress={() => setIssueCategory(category.id)} style={{ backgroundColor: issueCategory === category.id ? garden.mint : "white", padding: 7, borderRadius: 12 }}><Text style={{ color: garden.forest, fontFamily: font.bold, fontSize: 12 }}>{category.label}</Text></Pressable>)}</View></GardenCard>
    <GardenCard><Text style={{ color: garden.forest, fontFamily: font.bold, fontSize: 15 }}>What happened?</Text><TextInput style={{ color: garden.muted, fontFamily: font.body, fontSize: 14, minHeight: 100, textAlignVertical: "top", marginTop: 6 }} editable={!action.busy} multiline accessibilityLabel="Support message" value={message} maxLength={5000} onChangeText={setMessage} placeholder="Describe the issue..." /></GardenCard>
    <View style={{ backgroundColor: garden.blue, borderRadius: 16, padding: 14, marginVertical: 12 }}>
      <Pressable accessibilityRole="button" onPress={() => void pickScreenshot("photos")} disabled={action.busy || picking}><Text style={{ color: "#286CB5", fontFamily: font.bold, fontSize: 15 }}>＋ Attach a screenshot</Text></Pressable>
      <Text style={{ color: garden.muted, fontFamily: font.bold, fontSize: 12, marginTop: 6 }}>PNG / JPG · up to 5 MB</Text>
      <Button label="Take a photo" disabled={action.busy || picking} onPress={() => void pickScreenshot("camera")} />
      {attachedImage && <><Image source={{ uri: attachedImage }} style={{ width: 120, height: 90, borderRadius: 8, marginTop: 8 }} resizeMode="cover" /><Button label="Remove screenshot" disabled={action.busy || picking} onPress={() => setAttachedImage(null)} /></>}
    </View>
    <Copy>Or paste a screenshot link (optional)</Copy><TextInput editable={!action.busy && !picking} style={ui.input} accessibilityLabel="Screenshot link" value={screenshot} maxLength={500} onChangeText={v => { setScreenshot(v); if (v) setAttachedImage(null); }} placeholder="https://..." />
    <Text style={{ color: garden.muted, fontFamily: font.bold, fontSize: 12, marginVertical: 14 }}>Device details included · {Platform.OS} {String(Platform.Version)}</Text>
    {!!validation && <Text style={ui.error}>{validation}</Text>}<ActionState action={action} />
    {editing && <Button label="Discard edit" disabled={action.busy || picking} onPress={() => confirmAction("Discard changes?", "Your unsaved changes will be lost.", clear)} />}
    <GardenCaption>YOUR REQUESTS</GardenCaption>
    {!resource.loading && !resource.error && (resource.data?.length ? resource.data.map(r => <Card key={r.id}>
      <Text style={{ color: r.status === "open" ? "#236c19" : "#65766c", fontWeight: "800" }}>{r.status.toUpperCase()}</Text>
      <Text style={ui.text} translate={false}>{r.message}</Text><Text style={ui.small}>#{r.id.slice(0, 8)} · {formatUiDate(r.createdAt, language, { dateStyle: "medium", timeStyle: "short" })}</Text>
      <Button label="View request" disabled={action.busy || picking} onPress={() => setSelected(r.id)} />
      {r.status === "open" && <View style={ui.row}><Button label="Edit" disabled={action.busy || picking} onPress={() => {
        const edit = () => void action.run(async () => {
          const ticket = await profileService.request(r.id);
          if (ticket.status !== "open") throw new Error("Only open requests can be edited.");
          setEditing(ticket.id);
          setIssueCategory(ticket.deviceDetails?.issueCategory || "learning");
          setMessage(ticket.message);
          const embedded = ticket.screenshot?.startsWith("data:image/");
          setAttachedImage(embedded ? ticket.screenshot : null);
          setScreenshot(embedded ? "" : ticket.screenshot || "");
          setValidation("");
        }, "");
        if (hasDraft) confirmAction("Discard changes?", "Your unsaved changes will be lost.", edit);
        else edit();
      }} />
        <Button label="Cancel request" danger disabled={action.busy || picking} onPress={() => confirmAction("Cancel this request?", "The open support request will be deleted.", () => void action.run(async () => { await profileService.cancelRequest(r.id); if (editing === r.id) clear(); await resource.refresh(); }, "Request cancelled."))} /></View>}
    </Card>) : <Empty text="No support requests yet." />)}
  </Page>;
}
function Exports() {
  const { language } = useAppLanguage();
  const { user } = useAuth();
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [preview, setPreview] = useState(false);
  const resource = useResource(profileService.exports);
  const action = useAction();
  const download = async (id: string) => {
    await action.run(async () => {
      const current = await profileService.exportStatus(id);
      if (current.status !== "ready") throw new Error("This export is unavailable until its status is ready.");
      const payload = await profileService.downloadExport(id);
      if (!mounted.current || !user) return;
      const file = new File(Paths.cache, `fluora-export-${user.id}-${id}-${randomUUID()}.json`);
      await shareExport(file, payload, async uri => {
        if (!(await Sharing.isAvailableAsync())) throw new Error("File sharing is unavailable on this device.");
        if (mounted.current) await Sharing.shareAsync(uri, { mimeType: "application/json", dialogTitle: "Save your Fluora data copy" });
      });
    }, "Export file opened for saving or sharing.");
  };
  return <Page title="Your data copy" back><Text style={ui.text}>Request a personal copy of your Fluora data. Your export is generated when you download it.</Text>
    <ResourceState resource={resource} /><ActionState action={action} />
    <Button primary label={action.busy ? "Please wait…" : "Request export"} disabled={action.busy} onPress={() => setPreview(true)} />
    <PreferenceModal visible={preview} transparent animationType="fade" onRequestClose={() => setPreview(false)}>
      <View style={{ flex: 1, justifyContent: "center", backgroundColor: "#0006", padding: 20 }}><GardenCard>
        <Heading>Preview data export</Heading><Copy>Your JSON copy includes your profile, preferences, learning activity, community, tutor and support records.</Copy>
        <Copy>Anyone you share the file with can read its contents.</Copy>
        <Button label="Cancel" onPress={() => setPreview(false)} />
        <Button label="Request export" primary onPress={() => {
          setPreview(false);
          void action.run(async () => { await profileService.createExport(); await resource.refresh(); }, "Export requested.");
        }} />
      </GardenCard></View>
    </PreferenceModal>
    <Heading>EXPORT REQUESTS</Heading>
    {!resource.loading && !resource.error && (resource.data?.length ? resource.data.map(e => <Card key={e.id}>
      <Text style={{ color: "#20352B", fontWeight: "800" }}>Data copy · {formatUiDate(e.createdAt, language, { dateStyle: "medium" })}</Text>
      <Text style={{ color: e.status === "ready" ? "#236c19" : "#A35B00", fontWeight: "700" }}>Status: {e.status}</Text>
      <Text style={ui.small}>#{e.id.slice(0, 8)}</Text>
      {e.status !== "ready" && <Text style={ui.error}>This export is currently unavailable. Refresh its status or request a new copy.</Text>}
      <View style={ui.row}><Button label="Refresh status" onPress={() => void resource.refresh()} />
        {e.status === "ready" && <Button label="Download" disabled={action.busy} onPress={() => void download(e.id)} />}
        <Button label="Cancel" danger disabled={action.busy} onPress={() => confirmAction("Cancel export?", "This export request will be removed. A copy you already saved stays on your device.", () => void action.run(async () => { await profileService.cancelExport(e.id); await resource.refresh(); }, "Export request cancelled."))} />
      </View>
    </Card>) : <Empty text="You have not requested a data copy yet." />)}
  </Page>;
}
export { Help, Support, Exports };
