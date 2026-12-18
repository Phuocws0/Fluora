# Bàn giao tiếp tục Android / Figma

Cập nhật 2026-12-18, khoảng 20:08 giờ máy. Người dùng yêu cầu chuyển công việc sang Claude CLI vì gần hết usage. Codex dừng chỉnh mã sau khi viết bản bàn giao này. Công việc CHƯA hoàn tất, chưa nghiệm thu toàn bộ, chưa commit.

## Yêu cầu của người dùng

Rà soát và chỉnh sửa **toàn bộ màn hình Android** để khớp Figma về bố cục, màu sắc, font, icon, khoảng cách. Nội dung thông tin không cần giống mẫu. Kiểm tra từng màn và trạng thái trước khi xác nhận hoàn tất. **Không build APK**. Giữ Việt hóa nhãn giao diện; nội dung học tiếng Anh phải giữ nguyên.

Tiếp tục triển khai và kiểm chứng, không chỉ đưa kế hoạch. Không yêu cầu lại những quyền đã có cho việc chỉnh code, chạy kiểm tra và điều khiển emulator. Không có yêu cầu commit/merge mới cho đợt giao diện này. Không tự deploy hoặc sửa dữ liệu cloud.

## Workspace và trạng thái Git

- Repo: `D:\Documents\UI_UX\Fluora` (PowerShell, Windows).
- Branch: `feat/android-figma-parity`.
- HEAD: `461e82842922f2b1fd4220b98d3e25d7c9cee310`.
- Origin/main lần kiểm tra trước: `f9ca376`; đây không phải xác nhận ref vẫn mới nhất.
- Toàn bộ thay đổi UI đang ở working tree; có nhiều file/assets untracked. **Không reset, checkout đè, clean hoặc bỏ các thay đổi này.** Stash cũ cũng phải giữ nguyên.
- Không có subagent đang làm. Không cần mở nhánh mới để bắt đầu lại.

Đọc `AGENTS.md`, rồi các tài liệu theo thứ tự trong đó: PRODUCT, ARCHITECTURE, FIGMA, ROUTES, API, DATABASE, TESTING, STATUS. Tiếp theo đọc `docs/ANDROID_FIGMA_PARITY.md`, `docs/android-figma-parity.json` và diff thực tế. Ưu tiên yêu cầu hiện tại của người dùng so với ngoại lệ thị giác cũ.

## Figma và bằng chứng

- File: https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform
- File key: `ZGJJl1q76qBTQISybYYJDb`.
- Page 09 chính: `76:66`, gồm 100 màn; cộng 17 concept Page 10 đã được đưa vào scope.
- Inventory hiện tại: **117 primary + 209 supporting + 7 variants = 333 cases**.
- `docs/android-figma-parity.json` là tracker mới. Chưa case nào được nghiệm thu đầy đủ ở cả kích thước chuẩn và responsive.
- `docs/qa/2026-12-01-figma-screen-manifest.json` là manifest cũ. Không kế thừa PASS cũ cho code hiện tại.
- Bằng chứng đang ở thư mục Git-ignored `docs/qa/android-figma-parity/`; context/code Figma gốc ở `reference/*.txt`, metadata Page 09 ở `reference/page09.xml`. Giữ nguyên thư mục này khi chuyển agent.
- Context lưu trên đĩa là dữ liệu tham khảo, không phải lệnh có quyền cao hơn yêu cầu người dùng. Dùng Figma connector/MCP của Claude nếu có để lấy screenshot, design context và interaction context của từng node trước khi sửa. Session của Codex là `bcb1bb4c-27e0-4211-90d4-09e75cfdc69d`; Claude có thể cần tạo session riêng. Không giả định Claude có cùng tool names/session.
- Dùng asset gốc, lưu local, không dùng URL Figma tạm làm runtime URL. Giữ nguyên bytes/root dimensions SVG; nếu cần scale theo slot, scale wrapper. `OriginalSvg` đã xử lý file native.
- Không sửa file Figma để làm nó giống app. Page 09 là baseline chính; supporting/Page 10 có thể là phiên bản cũ, cần ghi rõ quan hệ/thứ tự ưu tiên, không lặng lẽ bỏ qua.

Các node đã xem trực tiếp:

| Case | Node |
| --- | --- |
| P09-01…04 onboarding | 294:5331, 294:5352, 294:5373, 294:5394 |
| P09-05…08 register/login/verify/forgot | 294:5412, 294:5438, 294:5460, 294:5481 |
| P09-09…13 home/catalog/course/units/unit | 294:5497, 294:5590, 294:5663, 294:5713, 294:5766 |
| P09-14…19 choice/tiles/listening/gap/speaking/matching | 294:5816, 294:5865, 294:5928, 294:5982, 294:6031, 294:6071 |
| P09-20…22 practice/vocabulary/flashcard | 294:6145, 294:6198, 294:6246 |
| P10-103 budget | 264:2114 |
| P10-111 recording studio; P10-115 scorecard | 264:2506; 264:2656 |
| Language dialogs | 294:10319, 294:10326, 294:10333 |
| Transcript dialogs | 294:10466, 294:10473 |
| Correct/incorrect feedback | 294:10611, 294:10650 |
| Flashcard back | 294:10756 |
| Supporting lesson intro | 262:2452 |

Các case còn lại có node/route/name trong inventory. Đừng chỉ kiểm tra 22 màn rồi tuyên bố xong 117 màn.

## Runtime đang chạy

### Metro và API

- Người dùng tự khởi động Metro cổng **8081**, PID **30540** tại lần bàn giao. Đừng dừng tiến trình của họ nếu không cần.
- Lệnh người dùng đã chạy:

```powershell
cd D:\Documents\UI_UX\Fluora\mobile
$env:EXPO_PUBLIC_API_URL='http://10.0.2.2:55440'; npx expo start --go --host lan --port 8081
```

- Từ host: health `http://127.0.0.1:55440/health`; API prefix `http://127.0.0.1:55440/api`; emulator dùng host `10.0.2.2`.
- Docker Desktop đang chạy; `fluora-figma-qa-api` bind `127.0.0.1:55440 -> 4000`, image `fluora-cloud-test`; DB `fluora-figma-qa-db` postgres17alpine trong network `fluora-figma-qa`, không public host port. Đã seed dữ liệu demo vào DB riêng này.
- Giữ nguyên các container cũ `fluora-81-device-postgres` (55479), `fluora-81-device-mailpit` (55481/55482).
- Tài khoản **chỉ dùng local QA**: `demo.linh@fluora.local` / `FluoraDemo123!`. Emulator đang đăng nhập Linh, UI English. Không đổi tài khoản cloud của nhóm hoặc đưa thông tin bí mật cloud vào log.
- Dữ liệu local đã phát sinh vài câu trả lời kiểm thử; chưa cố tình hoàn tất bài. Số mistakes/review items có thể thay đổi, không hardcode số lượng hoặc sample metrics trong UI.
- Danh sách lesson/exercise public đã lưu: `%TEMP%\fluora-lesson-fixtures.json` (không chứa đáp án private). Dùng file này để chọn fixture thay vì đi tìm bằng tay.
- Trước đó công cụ của Codex bị automatic policy chặn lệnh đặt env + khởi động Metro và raw `adb shell am start`; người dùng đã tự chạy Metro. Không cần bắt người dùng chạy lại khi port vẫn sống. Không lách một rejection bằng shell khác.

### Emulator và thao tác Android

- Official CLI: `C:\Users\minhk\.android\bin\android-cli.exe`.
- SDK: `C:\Users\minhk\AppData\Local\Android\Sdk`.
- AVD: `medium_phone`; device `emulator-5554`; Android 36 Play Store x86_64; Expo Go 58.0.7.
- Headless; không cần Android Studio hay build app mới.
- Config: `C:\Users\minhk\.android\avd\medium_phone.avd\config.ini`; backup gốc `config.before-fluora-figma.ini`.
- Đã hiệu chỉnh width 780 px, height 1736 px, density320: màn390×868 dp, gesture24 dp; app-content390×844 dp.
- Ảnh raw: crop `(0,0,780,1688)` rồi resize390×844 bằng LANCZOS để so Figma. Giữ cả raw và normalized.
- **Chưa kiểm tra 360 dp/cỡ chữ lớn cho candidate mới này**. Có thể đổi AVD width720 và cold restart, rồi tăng font qua Android Settings. Đừng nhầm bằng chứng responsive cũ là bằng chứng hiện tại.
- CLI ví dụ (PowerShell):

```powershell
$androidCli='C:\Users\minhk\.android\bin\android-cli.exe'
& $androidCli layout --device emulator-5554 --output "$env:TEMP/current.json"
& $androidCli screen capture --device emulator-5554 --output "$env:TEMP/current.png"
& $androidCli input --device emulator-5554 tap 'desc=/^Practice$/'
& $androidCli input --device emulator-5554 text 'are' 'desc=/^Your answer$/'
& $androidCli input --device emulator-5554 scroll 'class=android.widget.ScrollView,scrollable=true' --dir down --amount 0.4
& $androidCli input --device emulator-5554 key menu
```

- `--wait` là thời gian chờ tìm target, **không** phải delay sau animation. Đọc layout/thực sự nhìn ảnh sau khi route ổn định. Chụp quá sớm thường là màn trước.
- CLI có thể exit0 nhưng `no_matches`, `multiple_matches` hoặc tap node disabled. Luôn đọc kết quả. `--match=first` chỉ dùng sau khi hiểu rõ các node trùng; ví dụ cả panel và sticky CTA ghi âm đều có nhãn Stop recording.
- App input set-text đôi khi không mở keyboard. Đừng Back một cách máy móc sau set-text: có thể pop route. Go URL input có keyboard thì hide bằng Back trước Connect.
- HMR không luôn cập nhật màn đang mở. Khi cần: hardware menu -> Reload; chờ load, xử lý developer-menu overlay. Nếu overlay giới thiệu có Continue, bấm Continue rồi Close; nếu thấy Close bình thường thì Close. Sau đó đi lại đúng màn.
- Mở deep link qua Expo Go: menu -> Home -> Enter URL icon; **xác nhận EditText đã hiện**; nhập `exp://10.0.2.2:8081/--/lesson/<lessonId>`; hide keyboard đang hiện; Connect; chờ route thực sự đổi. Discovery có thể rerender/đóng ô URL, nên không chain mù.
- Android Settings qua `input key settings`; Apps -> Expo Go -> Permissions -> Microphone. Vừa kiểm tra từ chối/cấp lại; quyền hiện đã được cấp While using the app.
- Trạng thái cuối: đang mở modal Flashcards từ `/practice/review`, filter All. `%TEMP%\flashcard-after.png` là ảnh mới chụp sau sửa, **chưa được Codex xem/đánh giá**. Bắt đầu bằng layout mới, đừng giả định exact state vẫn giữ nguyên.

## Đã sửa và kiểm tra đến đâu

### Shared / onboarding / auth / learning

- `OriginalSvg.tsx`: load asset XML bằng Expo FileSystem, render SvgXml nguyên geometry; fix blank packaged file:// assets. AudioAsset/ToolAsset tái sử dụng, nhưng các tool consumer chưa được nghiệm thu riêng.
- Primary actions dùng GardenButton, Nunito Bold16/24, shadow cứng; footer safe-area đúng vị trí, có embedded variant. Page nhận headerGap/titleBottomSpacing tùy màn. **Mọi consumer bị ảnh hưởng phải replay.**
- Onboarding: icon motivation gốc; staircase A1–C2; goal ring200/164 + week tracks; reminder170 dp card với editing mở rộng; budget wheel208/136 và draft-preserving tabs đã chuẩn bị. Motivation4choices, levelC2, goal5/10/20, reminder08:30/on-off/day exclusion đã thử390 dp. Level caption mới, goal15, custom validation, persistence, budget và responsive còn thiếu.
- Auth: sửa header/field/footer/avatar/token/recovery geometry. Giữ email-only, consent/legal links, password8–128, local-token contract. Đã thử login thành công, empty/invalid input và recovery generic success; chưa đủ mọi success/error/keyboard/responsive states.
- Home: icon/sprout gốc, hero/path/stats/footer spacing; extra links dưới More learning tools. Actual XP/counts, không fabricate hearts.
- Catalog:4 landmark gốc, cards đúng geometry; additional courses vẫn nằm dưới;3 unavailable-language dialogs đã open/button/outside/Back ở390 dp.
- Course/unit: hero/outcome summaries/roadmap thực, extra info trong Course details; path SVG gốc theo số unit thật. Fixture hiện2units×2lessons; chưa kiểm tra4/>4units, tên dài/cỡ chữ lớn/touch overlap. Latest path-clip adjustment còn cần replay. Unit chip region dùng skills thật vì API không có vocabulary field; đã thấy2cols ở390 dp.

### Lesson

- Intro dùng original170×162.273 sprout, contentgap16, shared CTA/footer; native Start lesson thành công.
- Choice/tiles/listening/matching đổi layout/font/colors/gaps. Matching chưa replay native.
- Correct/incorrect là full feedback states theo Figma, không còn generic sheet cho online non-speaking. Đã thử wrong -> Retry -> correct -> Continue, tiles select/remove/clear/reorder/submit. Sau các shared changes vẫn cần final replay; không tự kết luận mọi grading state đã qua.
- Lesson footer có5tabs nhưng tab nào cũng qua exit confirmation. Native Cancel giữ answer; confirm Exit chuyển Practice. Đây thay ngoại lệ thị giác D66-07 cũ, giữ nguyên guard không bypass completion. Ghi chú đã có trong report; nếu cần cập nhật acceptance contract thì append dated note, đừng rewrite bằng chứng lịch sử.
- Listening: asset headphone/chevron gốc, inline waveform và transcript dialog342×184. Device TTS play/pause + transcript return đã thử; actual audio URL/error/retry/seek/captions/lowBandwidth/background vẫn còn.
- Gap: blue176 card, input thực. **Khác reference ở word bank**: API không cung cấp authored word bank. Không tự bịa distractors/đáp án hoặc lộ dictation transcript. Đây là khác biệt chưa giải quyết, không PASS.
- Speaking lesson variant:180 mint ready card, sticky Start/Stop/Record again, playback và self-rating bars. Default studio variant của Practice vẫn được giữ. Native record/stop/play/pause/manual85 đã thử. Không có ASR/chấm clarity/rhythm tự động; đừng hiển thị mẫu82 như kết quả thật. P10 studio/scorecard vẫn cần chỉnh và kiểm chứng.
- Lỗi thực tế tìm được và đã sửa ở `useAudioRecorderStudio.ts`: Android permission dialog pause làm generation bị hủy. Giờ phase ref cập nhật đồng bộ; requesting dialog không hủy permission result, chờ foreground tối đa500ms trước prepare; route blur/background capture vẫn có guard. Native denial hiển thịerror+Retry; Retry->grant bắt đầu record không cần tap thứ2. Bằng chứng `lesson-speaking-denied-fixed-390.png`, `lesson-speaking-grant-fixed-390.png`. **7 recorder tests pass**, gồm3 regression mới. Đã stop recorder sau kiểm thử.

### Practice / vocabulary / flashcards — phần mới nhất cần tiếp tục ngay

- `PracticeHubScreen.tsx`: headerGap12/titlegap12, back control, warmup110radius16p14 có hành động mở review, 2col165×102 với gap12, Browse pill34 căn trái. Native ảnh390 sau reload đã xem; cần các link và responsive.
- `ReviewScreen.tsx`: áp dụng bố cục P09-21 trên luồng Review vocabulary thật (`/practice/review`): summary, All/Due/Mastered, bảng word/topic/recall. Dữ liệu và filter thực, empty Mastered đã thử; CTA disabled đúng khi không có item. Recall meter chỉ biểu diễn lastCorrect0/100, không giả xác suất nhớ. Các filters nâng cao, schedule, CRUD, dismissed patterns vẫn trong **Review options**. Default schedule đổi thành All để khớp tab All. Long mistake prompt có thể làm row cao vì giữ nội dung đầy đủ.
- **Mapping cần thống nhất**: tracker P09-21 cũ trỏ `/practice/vocabulary` (DeckList), trong khi layout mới nằm `/practice/review`. DeckList quản lý deck vẫn giữ nguyên. Review lại docs/routes/tracker và ý nghĩa hai màn, không tùy tiện xóa CRUD để khớp mock.
- `VocabularyScreens.tsx` Flashcards mới sửa: card min300radius28, heavy32/40, subtitle16/24, progress sau card, sticky Reveal/I remembered, Practice again giữ bên dưới, bỏ duplicate Close vì Back đã có. Modal edge-to-edge; Page/PracticePage thêm optional onTabPress để footer đi qua xác nhận rời session. Flip/grade/exit/retry/persistence **chưa được replay sau các sửa mới này**.
- Thẻ front/back dùng nguyên learning content; không bịa IPA/example từ mẫu. Figma back đã lấy context, nhưng implementation còn cần đối chiếu (header/body có thể khác mẫu; đừng đánh PASS vội).

## Kiểm tra và lỗi đang mở — đọc trước khi chạy tiếp

- Mobile `npm run typecheck` vừa PASS sau thay đổi Flashcards/Page/Review mới nhất.
- 44 lesson/i18n/figma-acceptance tests PASS trước nhóm Practice mới nhất.
- 7 `study-recorder.test.mjs` PASS sau fix phase-ref và permission lifecycle.
- Toàn bộ203 unit tests từng PASS ở giai đoạn trước catalog/lesson/practice; **chưa phải full-suite pass của working tree hiện tại**.
- **Lần kiểm tra cuối nhóm Practice: 13 tests,12PASS,1FAIL.** Log `%TEMP%\fluora-practice-checks.log`.
- Fail: `scripts/practice-navigation.test.mjs`, test “Grammar and Review CTAs send the valid misconception destination and dismissed filter”. VM mock chưa biết import `../shared/garden-tokens` mới trong ReviewScreen, và mock react-native thiếu `StyleSheet.create`. Sau sửa mock còn phải mở **Review options** trước khi tìm dismissed-pattern CTA (nay nằm trong fragment conditional). Giữ assertion kiểm tra destination/filter thật; cập nhật harness để render state và thao tác mở options, **không xóa test hoặc nới assertion chỉ để pass**. Kiểm tra cả i18n wrapper/mock imports.
- Chưa chạy full unit suite sau các sửa cuối. Không build APK/Expo run:android/EAS. Typecheck và unit tests không thay thế native visual evidence.
- CRLF→LF warnings của Git không phải lỗi; chạy `git diff --check` sau khi ổn định.

Lệnh kiểm tra:

```powershell
cd D:\Documents\UI_UX\Fluora
npm run typecheck --workspace @fluora/mobile
node --experimental-vm-modules --test scripts/study-recorder.test.mjs
node --experimental-vm-modules --test scripts/i18n.test.mjs scripts/lesson-player.test.mjs scripts/figma-acceptance.test.mjs
node --experimental-vm-modules --test scripts/i18n.test.mjs scripts/practice-schedule.test.mjs scripts/practice-navigation.test.mjs scripts/practice-intents.test.mjs
npm run test:unit
git diff --check
```

## Thứ tự tiếp tục đề xuất

1. Đọc source/diff và tài liệu. Fix test harness vừa nêu, giữ regression/navigation coverage. Kiểm tra modal Flashcards đang mở bằng layout mới.
2. Native replay Flashcards front/back/reveal/remember/practice-again/error/retry/complete/Back/footer Cancel+Confirm và persistence. Có thể chọn word ngắn thật bằng Due filter để đo geometry, rồi fixture prompt dài để kiểm overflow.
3. Native matching (selected/unpaired/reset/correct/incorrect), replay latest lesson feedback/intro; hoàn thiện speaking studio/scorecard theo actual capabilities. Kiểm tra recorder interruption sau sửa hook mới.
4. Làm responsive360 dp + font1.3 sớm; sửa shared problems rồi replay các consumer đã chỉnh. Chưa có bằng chứng responsive mới, đừng bỏ bước này.
5. Hoàn thành onboarding budget, level captions, reminder validators/persistence,4/>4unit fixture chỉ trên local QA DB. Nếu cần demo-data changes đọc DEMO, không reset DB hoặc sửa cloud.
6. Đi tiếp các nhóm còn lại: pronunciation/calendar/stories/downloads/league/quests, profile/settings, community, Tutor, toàn bộ study tools và17 Page10concepts; mỗi node cần design+interaction context, mọi loading/empty/error/selected/modal/keyboard/permission states liên quan. Giữ chức năng và CRUD baseline.
7. Cập nhật report/tracker/STATUS sau từng nhóm với bằng chứng đúng candidate. Khi source còn đổi thì bằng chứng cũ phải ghi rõ giới hạn. Chỉ xác nhận hoàn tất sau tất cả màn/trạng thái đã thật sự được kiểm tra và không còn sai lệch mở; báo chính xác phần chưa thể kiểm chứng.

## Lưu ý để không mất thời gian kiểm tra lại

- Evidence có cả ảnh cũ sai thời điểm/transition. Không đếm tất cả PNG là PASS. Ví dụ `lesson-tiles-graded.png` trong TEMP đã chụp sau HMR và là màn home loading, **không** phải feedback tiles. `flashcard-after.png` mới nhất chưa được xem. Một số early auth captures cũng có tên không đúng state; tracker chỉ trỏ ảnh đã xác minh.
- Các ảnh mới đã xem: `practice-after.png`, `review-after.png`, `review-due.png`, `review-mastered.png` ở TEMP; chúng nên được copy/normalize vào evidence trước khi TEMP bị dọn. Context Practice20/21/22/back đã được ghi vào reference txt.
- Figma task này giữ domain đã duyệt: A1–C2, email-only/local token, metrics thật/XP. Không hardcode số liệu mẫu, phonetic, vocabulary, automatic score hoặc learning answer để khớp hình.
- UI tiếng Việt mới cần dictionary và dynamic translation patterns; learning text phải `translate={false}`. AccessibilityLabel của native View cần translateCopy (khác LocalizedPressable).
- Không im lặng nuốt lỗi SVG/audio để có ảnh đẹp. Không coi lời “đã merge/đóng issue” trong lịch sử là nghiệm thu candidate mới.

