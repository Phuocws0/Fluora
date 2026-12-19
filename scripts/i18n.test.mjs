import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";
import { translateCopy, translateApiError, setTranslationLanguage } from "../mobile/features/i18n/translations.ts";

test("Vietnamese interface covers recording, practice, community and account actions", () => {
  const labels = [
    "Record and reflect", "Save my self-assessment", "Review my reflection",
    "Stop model voice", "Play my recording", "Full-sentence dictation",
    "Writing canvas", "Account drafts / versions", "Restore most recent saved session",
    "Your spaced review schedule", "View confidence", "Delete group?",
    "Your name and bio", "Send request", "Clear all tutor history?",
  ];
  for (const label of labels) {
    assert.notEqual(translateCopy(label, "vi"), label, label);
    assert.equal(translateCopy(label, "en"), label, label);
  }
});

test("dynamic interface translates surrounding copy and preserves exact learning content", () => {
  for (const [source, expected] of [
    ["Recording 0:03", "Bản ghi âm 0:03"],
    ["0.5 / 3.2 seconds", "0.5 / 3.2 giây"],
    ["REFERENCE AUDIO · playing", "ÂM THANH MẪU · đang phát"],
    ["Comments (12)", "Bình luận (12)"],
    ["Import 27 selected words", "Nhập 27 từ đã chọn"],
    ["Read A day at the market", "Đọc A day at the market"],
    ["Listen to I would like some tea.", "Nghe I would like some tea."],
    ["Target phrase (not transcribed): “I would like some tea.”", "Cụm từ mục tiêu (không được chép lại): “I would like some tea.”"],
    ["Your path: Everyday Conversations", "Lộ trình của bạn: Everyday Conversations"],
    ["Open unit 3", "Mở chương 3"],
    ["Review unit 1", "Ôn tập chương 1"],
    ["4 / 8 lessons · Continue unit 3", "4 / 8 bài học · Tiếp tục chương 3"],
    ["8 / 8 lessons · Course complete", "8 / 8 bài học · Đã hoàn thành khóa học"],
    ["Meaning of thought", "Nghĩa của thought"],
    ["Bound to My English draft · v4", "Gắn với My English draft · v4"],
    ["Rate vocabulary 3 of 4", "Đánh giá Từ vựng: 3/4"],
    ["Source: Exercise answer history", "Nguồn: Lịch sử trả lời bài tập"],
    ["Status: ready", "Trạng thái: sẵn sàng"],
    ["Choose speaking mode", "Chọn chế độ luyện nói"],
    ["Choose listening mode", "Chọn chế độ luyện nghe"],
    ["Choose subject I", "Chọn chủ ngữ I"],
    ["Self-rated 85/100; no transcript recorded.", "Tự đánh giá 85/100; không tạo bản chép lời."],
  ]) {
    assert.equal(translateCopy(source, "vi"), expected, source);
    assert.equal(translateCopy(source, "en"), source);
  }
  for (const content of [
    "I would like some tea.", "Yesterday I went to the market and bought a fresh apple.",
    "I usually take the train to work.", "Everyday Conversations", "ship", "sheep",
  ]) assert.equal(translateCopy(content, "vi"), content);
});

test("Vietnamese errors and language switching do not leak previous language", () => {
  try {
    setTranslationLanguage("vi");
    assert.equal(translateApiError("Invalid login", "INVALID_CREDENTIALS"), "Email hoặc mật khẩu không chính xác.");
    assert.equal(translateApiError("Your session changed. Please try again."), "Phiên đăng nhập đã thay đổi. Vui lòng thử lại.");
    setTranslationLanguage("en");
    assert.equal(translateApiError("Invalid login", "INVALID_CREDENTIALS"), "Invalid login");
  } finally { setTranslationLanguage("en"); }
});

async function sourceFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (["node_modules", "android", "assets", ".expo", "dist-check"].includes(entry.name)) continue;
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await sourceFiles(file));
    else if (file.endsWith(".tsx")) files.push(file);
  }
  return files;
}

test("static interface labels across mobile screens have Vietnamese coverage", async (context) => {
  const root = fileURLToPath(new URL("../mobile/", import.meta.url));
  const allowed = new Set(["Email", "Fluora", "FLUORA", "UTC", "· UTC", "B / 200 MiB", "[dev-mail]", "minh@example.com", "Minh Nguyễn", "https://..."]);
  const missing = [];
  let checked = 0;
  for (const file of await sourceFiles(root)) {
    const source = ts.createSourceFile(file, await readFile(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function isContent(node) {
      for (let parent = node.parent; parent; parent = parent.parent) {
        if (!ts.isJsxElement(parent)) continue;
        if (parent.openingElement.attributes.properties.some(p => ts.isJsxAttribute(p) && p.name.text === "translate" && p.initializer?.getText(source) === "{false}")) return true;
      }
      return false;
    }
    function visit(node) {
      const parent = node.parent;
      const uiAttribute = ts.isStringLiteral(node) && ts.isJsxAttribute(parent) &&
        ["label", "title", "placeholder", "accessibilityLabel", "accessibilityHint", "detail"].includes(parent.name.text);
      if ((ts.isJsxText(node) || uiAttribute) && !isContent(node)) {
        const value = node.text.trim().replace(/\s+/g, " ");
        if (/[A-Za-z]{3}/.test(value) && !allowed.has(value)) {
          checked++;
          const translated = translateCopy(value, "vi");
          if (translated === value || (value.startsWith("Choose ") && translated === "Chọn " + value.slice(7))) missing.push(`${path.relative(root, file)}: ${value}`);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  assert.ok(checked > 500, `Only ${checked} labels checked`);
  context.diagnostic(`${checked} static UI label occurrences checked; learning-content subtrees excluded.`);
  assert.deepEqual(missing, []);
});
