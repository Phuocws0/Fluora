# QA #67 — auth, onboarding và placement

**Nhánh:** `feat/issue-67-auth-onboarding`

**Base đã tích hợp:** PR #86 merge tại `0af4a4f`

**Thiết bị:** Android + Expo Go, API cục bộ và PostgreSQL dùng riêng cho QA

**Ảnh Figma:** 48 node tại `issue-67/figma/`; **ảnh app:** 72 capture tại `issue-67/android/`.

Bảng dưới ghép từng node Figma với capture runtime gần nhất theo đúng trạng thái. Đây là bằng chứng trạng thái/hành vi; chưa tạo overlay pixel cho tất cả node và không dùng bảng này làm tuyên bố pixel parity. Các frame overlay tĩnh ở Figma không nhất thiết là trạng thái runtime có thể capture nguyên dạng. Ảnh bổ sung sau merge cho các trạng thái loading nằm trong bảng.

## Bằng chứng theo node

| Node | Trạng thái | Figma | Capture app / kết quả |
|---|---|---|---|
| 294-5331 | Motivation | [Figma](issue-67/figma/294-5331.png) · [overlay](issue-67/overlays/294-5331.png) | [390dp](issue-67/android/motivation.png), [360dp chữ lớn](issue-67/android/motivation-360-large-vi.png) |
| 294-5352 | Starting level | [Figma](issue-67/figma/294-5352.png) · [overlay](issue-67/overlays/294-5352.png) | [390dp](issue-67/android/level.png), [360dp chữ lớn](issue-67/android/level-360-large-vi.png) |
| 294-5373 | Daily goal | [Figma](issue-67/figma/294-5373.png) · [overlay](issue-67/overlays/294-5373.png) | [390dp](issue-67/android/goal.png), [360dp chữ lớn](issue-67/android/goal-360-large-vi.png) |
| 294-5394 | Study reminder | [Figma](issue-67/figma/294-5394.png) · [overlay](issue-67/overlays/294-5394.png) | [390dp](issue-67/android/reminder.png), [360dp chữ lớn](issue-67/android/reminder-360-large-vi.png) |
| 294-5412 | Create account | [Figma](issue-67/figma/294-5412.png) · [overlay](issue-67/overlays/294-5412.png) | [390dp](issue-67/android/register.png), [360dp](issue-67/android/register-clean-360-large-vi.png) |
| 294-5438 | Sign in | [Figma](issue-67/figma/294-5438.png) · [overlay](issue-67/overlays/294-5438.png) | [390dp](issue-67/android/login-current-390.png), [360dp chữ lớn](issue-67/android/login-360-large-vi.png) |
| 294-5460 | Verify email | [Figma](issue-67/figma/294-5460.png) | [expired token](issue-67/android/verify-expired.png), [verified](issue-67/android/verified.png); normal verification form capture unavailable |
| 294-5481 | Forgot password | [Figma](issue-67/figma/294-5481.png) · [overlay](issue-67/overlays/294-5481.png) | [form](issue-67/android/forgot.png), [keyboard](issue-67/android/forgot-keyboard.png), [sent](issue-67/android/reset-sent.png) |
| 294-7825 | App language | [Figma](issue-67/figma/294-7825.png) · [overlay](issue-67/overlays/294-7825.png) | [English](issue-67/android/language-en.png), [Vietnamese](issue-67/android/language-vi.png), [saved](issue-67/android/language-selected-success.png) |
| 264-2114 | Daily time budget | [Figma](issue-67/figma/264-2114.png) · [overlay](issue-67/overlays/264-2114.png) | [390dp](issue-67/android/budget.png), [360dp chữ lớn](issue-67/android/budget-360-large-vi.png) |
| 264-2213 | Learning promise | [Figma](issue-67/figma/264-2213.png) · [overlay](issue-67/overlays/264-2213.png) | [390dp](issue-67/android/promise.png), [360dp chữ lớn](issue-67/android/promise-360-large-vi.png), [so sánh step 7 sửa lại](issue-67/postmerge/candidate-compare-264-2213.png) |
| 294-10340 | Placement correct | [Figma](issue-67/figma/294-10340.png) · [overlay](issue-67/overlays/294-10340.png) | [correct](issue-67/android/placement-correct.png) |
| 294-10346 | Placement retry | [Figma](issue-67/figma/294-10346.png) · [overlay](issue-67/overlays/294-10346.png) | [retry](issue-67/android/placement-retry.png) |
| 294-10448 | Signup loading | [Figma](issue-67/figma/294-10448.png) | [Loading đăng ký](issue-67/postmerge/signup-loading.png) |
| 294-10457 | Sign-in loading | [Figma](issue-67/figma/294-10457.png) | [Loading đăng nhập, 360dp / 130%](issue-67/postmerge/signin-loading.png) |
| 294-11099 | Signup validation | [Figma](issue-67/figma/294-11099.png) · [overlay](issue-67/overlays/294-11099.png) | [validation](issue-67/android/register-validation.png), [360dp chữ lớn](issue-67/android/register-validation-360-large-vi.png) |
| 294-11120 | Account created | [Figma](issue-67/figma/294-11120.png) | [Xác nhận sau đăng ký](issue-67/postmerge/after-registration.png) |
| 294-11161 | Sign-in error | [Figma](issue-67/figma/294-11161.png) | [Đăng nhập bằng mật khẩu cũ sau reset](issue-67/postmerge/signin-error.png) |
| 294-11179 | Password reset success | [Figma](issue-67/figma/294-11179.png) | [Reset thành công qua UI](issue-67/postmerge/reset-success.png) |
| 262-2033 | Splash | [Figma](issue-67/figma/262-2033.png) · [overlay](issue-67/overlays/262-2033.png) | [clean app capture](issue-67/android/splash-clean.png) |
| 262-2052 | Welcome | [Figma](issue-67/figma/262-2052.png) · [overlay](issue-67/overlays/262-2052.png) | [clean app capture](issue-67/android/welcome-clean.png) |
| 262-2070 | Course language | [Figma](issue-67/figma/262-2070.png) · [overlay](issue-67/overlays/262-2070.png) | [390dp](issue-67/android/course-language.png), [360dp chữ lớn](issue-67/android/course-language-360-large-vi.png) |
| 262-2085 | Motivation | [Figma](issue-67/figma/262-2085.png) · [overlay](issue-67/overlays/262-2085.png) | [390dp](issue-67/android/motivation.png), [360dp chữ lớn](issue-67/android/motivation-360-large-vi.png) |
| 262-2099 | Starting level | [Figma](issue-67/figma/262-2099.png) · [overlay](issue-67/overlays/262-2099.png) | [390dp](issue-67/android/level.png), [360dp chữ lớn](issue-67/android/level-360-large-vi.png) |
| 262-2113 | Daily goal | [Figma](issue-67/figma/262-2113.png) · [overlay](issue-67/overlays/262-2113.png) | [390dp](issue-67/android/goal.png), [360dp chữ lớn](issue-67/android/goal-360-large-vi.png) |
| 262-2127 | Study reminder | [Figma](issue-67/figma/262-2127.png) · [overlay](issue-67/overlays/262-2127.png) | [390dp](issue-67/android/reminder.png), [360dp chữ lớn](issue-67/android/reminder-360-large-vi.png) |
| 262-2142 | Create account | [Figma](issue-67/figma/262-2142.png) · [overlay](issue-67/overlays/262-2142.png) | [390dp](issue-67/android/register.png), [360dp chữ lớn](issue-67/android/register-clean-360-large-vi.png) |
| 262-2158 | Sign in | [Figma](issue-67/figma/262-2158.png) · [overlay](issue-67/overlays/262-2158.png) | [390dp](issue-67/android/login-current-390.png), [360dp chữ lớn](issue-67/android/login-360-large-vi.png) |
| 262-2172 | Verify email | [Figma](issue-67/figma/262-2172.png) | [expired token](issue-67/android/verify-expired.png), [verified](issue-67/android/verified.png); normal verification form capture unavailable |
| 262-2186 | Forgot password | [Figma](issue-67/figma/262-2186.png) · [overlay](issue-67/overlays/262-2186.png) | [form](issue-67/android/forgot.png), [keyboard](issue-67/android/forgot-keyboard.png) |
| 262-2197 | Reset email sent | [Figma](issue-67/figma/262-2197.png) · [overlay](issue-67/overlays/262-2197.png) | [sent](issue-67/android/reset-sent.png) |
| 262-2210 | Placement introduction | [Figma](issue-67/figma/262-2210.png) · [overlay](issue-67/overlays/262-2210.png) | [intro](issue-67/android/placement-intro.png) |
| 262-2222 | Placement question | [Figma](issue-67/figma/262-2222.png) · [overlay](issue-67/overlays/262-2222.png) | [question](issue-67/android/placement-question.png), [resumed after restart](issue-67/android/placement-resumed.png) |
| 262-2229 | Placement result | [Figma](issue-67/figma/262-2229.png) · [overlay](issue-67/overlays/262-2229.png) | [result](issue-67/android/placement-result.png), [onboarding summary](issue-67/android/summary.png) |
| 262-4277 | App language | [Figma](issue-67/figma/262-4277.png) · [overlay](issue-67/overlays/262-4277.png) | [390dp](issue-67/android/language-current.png), [360dp chữ lớn](issue-67/android/language-selected-success.png) |
| 262-4288 | English selected | [Figma](issue-67/figma/262-4288.png) · [overlay](issue-67/overlays/262-4288.png) | [English selected](issue-67/android/language-en-selected.png) |
| 262-4300 | Vietnamese selected | [Figma](issue-67/figma/262-4300.png) · [overlay](issue-67/overlays/262-4300.png) | [Vietnamese selected](issue-67/android/language-vi-selected.png), [saved](issue-67/android/language-vi-saved.png) |
| 262-4312 | Account welcome | [Figma](issue-67/figma/262-4312.png) | [Lời mời trước đăng ký, welcome?intro=account](issue-67/postmerge/79-before-signup.png) |
| 262-4325 | Sign-up preferences (frame 80) | [Figma](issue-67/figma/262-4325.png) | [Candidate APK 390dp](issue-67/postmerge/candidate-frame80.png) · [so sánh Figma/candidate](issue-67/postmerge/candidate-compare-262-4325.png). Route gồm Display name, Username duy nhất và Learning goal; thông tin được lưu qua profile API. Thẻ đã hạ xuống đúng vị trí Figma; Learning goal dùng dropdown có chevron. |
| 262-4337 | Signup validation | [Figma](issue-67/figma/262-4337.png) · [overlay](issue-67/overlays/262-4337.png) | [validation](issue-67/android/register-validation-360-large-vi.png) |
| 262-4349 | Account created | [Figma](issue-67/figma/262-4349.png) | [Candidate APK 390dp](issue-67/postmerge/candidate-frame82.png) · [so sánh Figma/candidate](issue-67/postmerge/candidate-compare-262-4349.png). Mascot, hai thẻ và CTA đã bám Figma. Header không có nút back vì màn này thay thế bước xác minh; thẻ là summary tĩnh nên không có chevron. Level B2 thay cho A1 là khác biệt dữ liệu đáp án, không phải lỗi giao diện. |
| 262-4361 | Sign-in error | [Figma](issue-67/figma/262-4361.png) | [Đăng nhập bằng mật khẩu cũ sau reset](issue-67/postmerge/signin-error.png) |
| 262-4372 | Reset password | [Figma](issue-67/figma/262-4372.png) | [form](issue-67/android/reset.png), reset thành công đã kiểm bằng HTTP smoke. |
| 262-4383 | Password reset success | [Figma](issue-67/figma/262-4383.png) | [Reset thành công qua UI](issue-67/postmerge/reset-success.png) |
| 262-4839 | Placement correct | [Figma](issue-67/figma/262-4839.png) · [overlay](issue-67/overlays/262-4839.png) | [correct](issue-67/android/placement-correct.png) |
| 262-4844 | Placement retry | [Figma](issue-67/figma/262-4844.png) · [overlay](issue-67/overlays/262-4844.png) | [retry](issue-67/android/placement-retry.png) |
| 262-4930 | Signup loading | [Figma](issue-67/figma/262-4930.png) | [Loading đăng ký](issue-67/postmerge/signup-loading.png) |
| 262-4935 | Sign-in loading | [Figma](issue-67/figma/262-4935.png) | [Loading đăng nhập, 360dp / 130%](issue-67/postmerge/signin-loading.png) |

## Đối chiếu overlay — sai lệch và quyết định

- Đã tạo 33 overlay 50% ở 390×844 cho các trạng thái ổn định có ảnh cặp; contact sheet: [mở tổng hợp](issue-67/overlays/contact-sheet.jpg). Overlay contact sheet cho thấy có sai lệch spacing/footer/nội dung, chưa thể sign-off pixel. Một số cặp frame/state chưa có overlay: 2 loading, sign-in error, reset success, account welcome/preferences, verification form và các capture 360dp. Fixture goal/level/reminder cũng chưa khớp giá trị chọn ở mọi frame.
- Figma sign-in có nút Google, còn contract demo đã duyệt email/password-only. App sau merge không render nút Google giả; overlay dùng capture mới sau merge `login-current-390.png`.
- Figma registration có “Agree to Terms & Privacy”. Theo quyết định tiếp theo của người dùng, app có trang Terms/Privacy song ngữ, nội dung ngoại tuyến được soạn theo hành vi hiện có của demo, phiên bản và thời điểm chấp thuận được lưu trong DB; đăng ký yêu cầu đúng phiên bản hiện hành. Đây là nội dung demo, không phải nội dung pháp lý được tư vấn/chấp thuận chuyên môn.

- Frame 80 (`262-4325`) là màn **Sign-up preferences**, có Display name, Username và Learning goal. Đây là bước hoàn thiện hồ sơ sau khi tạo tài khoản; Terms/Privacy nằm ở hai frame đăng ký `262-2142` và `294-5412`, không nằm trong frame 80.

### Kết quả xử lý các review Figma của issue #67

Overlay chỉ có ý nghĩa khi hai ảnh cùng viewport, ngôn ngữ, dữ liệu chọn và trạng thái. Bóng chữ trong overlay thường là hai nội dung/fixture khác nhau, không tự nó chứng minh sai spacing. Các điểm dưới đây là những quyết định cụ thể còn mở cho #67; toàn bộ release matrix của #85 không phải điều kiện để merge #67.

| Mức | Frame / bằng chứng | Khác biệt app so với Figma | Việc cần review để sign-off |
|---|---|---|---|
| Đã được duyệt và triển khai | [262-4312](issue-67/figma/262-4312.png), [262-4349](issue-67/figma/262-4349.png), [frame 80 reference](issue-67/figma/262-4325.png) | Flow đã chọn là account-created → frame 80 profile/preferences → xác minh email → frame 82 placement. | Route và state đã được nối theo thứ tự này; account-created hiển thị thông tin tài khoản và mở onboarding tại placement. Đã kiểm tra trên BlueStacks ở commit `5fd9be4`, xem lần nghiệm thu ngày 2026-12-05. |
| Đã được duyệt và triển khai | [264-2114 Figma](issue-67/figma/264-2114.png), [ảnh app baseline](issue-67/android/budget.png) | Figma dùng mục tiêu 10 phút/ngày và Evening. | Onboarding mới mặc định 10 phút và Evening; APK mới đã xác nhận cả hai giá trị mặc định. |
| Đã được duyệt và triển khai | [262-2222 Figma](issue-67/figma/262-2222.png), [ảnh app baseline](issue-67/android/placement-question.png) | Figma dùng câu điền từ “She ___ a student”, câu 1/5 với am/is/are/be; app baseline dùng bộ từ vựng 1/10. | Bộ câu mới dùng 5 câu grammar theo Figma và UI question/result được cập nhật. Checkpoint cũ giữ nguyên version để không đổi câu giữa chừng; APK mới đã xác nhận bộ v2 từ câu đầu đến kết quả. |
| Đã có ngoại lệ sản phẩm | [262-2158 Figma](issue-67/figma/262-2158.png), [app](issue-67/android/login-current-390.png) | Figma có Google sign-in; demo hiện được duyệt email/password-only. | Không cần review lại nếu scope demo không đổi; không render nút Google giả. |
| Đã được yêu cầu trong issue | Terms/Privacy ở register; frame 80 | Hai trang Terms/Privacy là nội dung demo do người dùng yêu cầu tự soạn; frame 80 có Username persist qua API. | Không có sai lệch Figma cần duyệt riêng cho Terms/Privacy; frame 80 có capture và comparison ở trên. |

Các quyết định sản phẩm nêu trên đã được người dùng duyệt. Bộ ảnh ở mục ngày 2026-12-04 phản ánh commit `2f641c9`. Lần chạy ngày 2026-12-05 bên dưới kiểm tra flow đã cập nhật.

## Kết quả hành vi/API

- `npm run typecheck` — passed.
- `npm run test:unit` — 64/64 passed with isolated test `DATABASE_URL`.
- `npm run test:identity` — 143 HTTP assertions passed against disposable PostgreSQL, including fresh migration/backfill, legacy consent remains unset, registration rejects missing/stale legal acceptance, unique username conflicts, profile setup validation, process restart, account ownership, verification/reset token lifecycle, and placement retry/idempotency.
- `npm run test:seed` — passed: fresh migration and full seed, rerun idempotency and ordinary-user/fixture preservation, plus 139 HTTP checks.
- `npm run test:unit` — 64/64 passed with a local QA `DATABASE_URL`; `npm run typecheck`, `npm run prisma:validate`, backend build and `npm run check:mobile` — passed; Android bundle exported.
- Follow-up sau khi chốt flow: `npm run test:unit` — 73/73 passed với `DATABASE_URL` kiểm thử cục bộ; `npm run typecheck` mobile — passed; Android APK release build dừng tại giới hạn 260 ký tự của Ninja cho C++ codegen (`react-native-gesture-handler`).
- Android Expo Go + live API + isolated PostgreSQL: new account registration, verification and expired-token feedback, password reset, login/returning account, settings write/read, language change surviving app restart, password change, sign-out; onboarding and placement intro/question/retry/correct/result/summary; kill/restart restored placement question and onboarding step/selections. 360 dp viewport with 130% text covered auth, settings and onboarding screens. Settings were checked against the disposable database.
- Figma files are direct 390×844 references. Android screenshots are normalized to the recorded 390×844 or 360×844 dp viewport. The new Terms/Privacy and frame 80 APK states have device captures; frame 80 is paired with its Figma reference in the Standalone APK acceptance section. Existing Figma spacing differences and missing captures elsewhere are not signed off by this implementation.

## Scope limits and remaining acceptance

- Verification/reset use the repository's local demo mailbox token flow; no email delivery is configured for this demo.
- Google sign-in is not part of the approved Expo Go demo flow.
- Follow-up Android acceptance at `5fd9be4` is recorded below. Scoped visual review, required PR approval and merge remain. The broader release matrix is tracked in #85.

## Standalone APK acceptance — 2026-12-04

**Thiết bị:** BlueStacks 5.22.296.1002, Android API 28 (`SM-G998B`), viewport 390×844 dp (585×1266 px), density 240, font scale 1.0. Metro/Expo Go đã dừng trong lần chạy APK. API được kết nối bằng `adb reverse tcp:4000 tcp:4000` tới PostgreSQL QA tạm trên máy.

**APK:** [Fluora-issue67-PR92-2f641c9-v1.0.0-api28-x86_64.apk](issue-67/android/Fluora-issue67-PR92-2f641c9-v1.0.0-api28-x86_64.apk) — source commit `2f641c987926093b8a56285e2d53bbd37840385c`, `com.fluora.mobile` version `1.0.0`, min SDK 24, target SDK 36, ABI `x86_64`, SHA-256 `a1a04558cafd6b504dafd2106d5ffb225147e7106ff308fe9e53273a60e7d361`. APK dùng debug keystore cho acceptance cục bộ; không phải bản phát hành đã ký production. Các file QA trong thư mục này bị ignore và chỉ có ở worktree cục bộ.

- Cài mới và mở ứng dụng thành công khi Metro tắt: [màn đầu](issue-67/android/apk-first-launch.png).
- Đăng ký mở được từ deep link; Terms và Privacy mở offline: [form](issue-67/android/apk-register.png), [Terms](issue-67/android/apk-terms.png), [Privacy](issue-67/android/apk-privacy.png).
- Với tên/email/password hợp lệ nhưng chưa tích consent, đăng ký bị chặn và giữ lại dữ liệu: [consent validation](issue-67/android/apk-consent-validation.png).
- Sau khi tích consent, tài khoản tạo thành công qua API: [account created](issue-67/android/apk-account-created.png). Ảnh lỗi kết nối ban đầu được giữ riêng tại [connection error](issue-67/android/apk-register-connection-error.png). API log phát token xác minh cục bộ; nhập token và xác minh email thành công: [verified](issue-67/android/apk-verify-result.png).
- Màn frame 80 trên APK hiển thị username được tạo sẵn; Save and continue đã ghi profile rồi chuyển sang bước Verify email: [ảnh APK 390×844 dp](issue-67/android/apk-frame80-390dp.png), [ảnh raw](issue-67/android/apk-frame80.png), [so sánh cạnh nhau với Figma 262-4325](issue-67/overlays/262-4325-apk-comparison.png).
- Đối chiếu PostgreSQL sau khi lưu: `displayName=QALearner`, `username=qalearner_2cfab7b2ea8a`, `profileSetupCompleted=true`, `termsAcceptedVersion=fluora-terms-demo-v1`, `privacyAcceptedVersion=fluora-privacy-demo-v1`.
- `aapt dump badging` xác nhận package, version, SDK và ABI; BlueStacks xác nhận màn ứng dụng đang chạy. API có lúc tạm dừng khi tiến trình QA kết thúc; sau khi khởi động lại PostgreSQL/API cục bộ, toàn bộ đăng ký/verify/profile acceptance ở trên thành công.

Đây là acceptance cho luồng APK/Terms/Privacy/frame 80 được yêu cầu. Nó chưa hoàn tất toàn bộ ma trận thiết bị, trạng thái và Figma của release gate #85; các sai lệch Figma cũ trong bảng phía trên vẫn chưa được sign-off.

## Nghiệm thu APK ngày 2026-12-05

**Bản đã chạy** — [APK x86_64](issue-67/android/Fluora-issue67-5fd9be4-x86_64.apk), commit `5fd9be4431b92c42eceb2f638c70c89136642cbf`, SHA-256 `5bb8e975ac62a0e79d35d6a38d420ccf7f51526ebbf2dffd011b4322529f2c50`. Gradle assembleRelease thành công. AAPT xác nhận `com.fluora.mobile` 1.0.0, min SDK 24, target SDK 36 và ABI x86_64. Bản QA ký bằng khóa debug. APK và ảnh mới lưu cục bộ trong worktree.

**Cách tái lập trên Windows** — Checkout commit vào worktree ngắn `D:\q`, chạy `npm ci`, đặt `FLUORA_QA_ALLOW_HTTP=true` và `EXPO_PUBLIC_API_URL=http://127.0.0.1:4000`, rồi chạy Expo prebuild cho Android. Trong `mobile/android/app/build.gradle` do prebuild sinh, đặt `android.externalNativeBuild.cmake.buildStagingDirectory` thành `file("D:/q/z")` và thêm `"-DCMAKE_OBJECT_PATH_MAX=245"` vào `defaultConfig.externalNativeBuild.cmake.arguments`. Chạy `gradlew.bat :app:assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=1` với JDK 17 và `NODE_ENV=production`. Chỉ rút ngắn worktree vẫn gặp lỗi Ninja khi tạo đường dẫn object của gesture-handler.

**Luồng đã chạy** — Cài đè APK bằng ADB trên BlueStacks API 28, 585×1266 px, 390×844 dp, font scale 1.0. Metro tắt, cổng 8081 trống. API kết nối bằng ADB reverse với PostgreSQL QA riêng đã chạy migration. Mở form đăng ký bằng Android intent trỏ tới MainActivity và tạo tài khoản QA mới.

| Bước | Kết quả quan sát và đối chiếu |
|---|---|
| Đăng ký và frame 80 | Sau consent và tạo tài khoản, **Set up your profile** mở form có Display name, Username và Learning goal. **Save and continue** mở màn xác minh. Frame 80 có đủ ba trường và CTA, các thẻ nằm cao hơn ảnh Figma. Frame 262-4312 mô tả lời mời trước đăng ký, nên chỉ dùng làm ngữ cảnh cho màn chào sau đăng ký. [Màn chào](issue-67/android/5fd9be4-account-welcome.png) · [So sánh frame 80](issue-67/overlays/5fd9be4-262-4325.png) |
| Xác minh và frame 82 | Nhập token từ mailbox QA, **Confirm** rồi **Continue setup** mở frame 82. **Find my level** mở thẳng phần giới thiệu placement. Demo dùng token theo contract đã duyệt. Frame 82 có dấu kiểm, tên và bảng kế hoạch học, Figma dùng mascot và hai thẻ. [Form xác minh](issue-67/overlays/5fd9be4-294-5460.png) · [Đã xác minh](issue-67/android/5fd9be4-verified.png) · [Frame 82](issue-67/overlays/5fd9be4-262-4349.png) · [Placement intro](issue-67/android/5fd9be4-placement-intro.png) |
| Placement v2 | Câu 1/5 là “She ___ a student.” với am/is/are/be. Chọn is rồi tiếp tục qua đủ năm câu. Trả lời đúng cả năm cho kết quả **B2 · Upper Intermediate**. Figma dùng fixture A1. Ảnh câu hỏi chụp lúc đã chọn đáp án, nhóm câu hỏi nằm thấp hơn mẫu và màu CTA kết quả đậm hơn. [Câu đầu](issue-67/overlays/5fd9be4-262-2222.png) · [Feedback](issue-67/android/5fd9be4-placement-correct.png) · [Kết quả](issue-67/overlays/5fd9be4-262-2229.png) |
| Daily rhythm | **Start my journey** mở mục tiêu 10 phút. Tiếp tục với mặc định, màn kế tiếp hiển thị **10 minutes / day**, **Evening · 20:00** đã chọn. Hai giá trị khớp cùng fixture Figma. Tiêu đề, giờ cụ thể trên các lựa chọn và footer khác mẫu. [Daily goal](issue-67/android/5fd9be4-daily-goal.png) · [So sánh daily rhythm](issue-67/overlays/5fd9be4-264-2114.png) |

PostgreSQL xác nhận tài khoản QA có `profileSetupCompleted=true`, email đã xác minh, consent Terms v1, motivation `people`, placement version 2 với năm đáp án và level B2. Unit tests 73/73, typecheck hai workspace và backend build đã qua trên commit này. Các sai lệch hình ảnh trong bảng cần reviewer đánh giá trước khi merge.

## Candidate APK acceptance follow-up, 2026-12-05

**Candidate source:** base `b3cf2d5`, UI commit `77c45f7`, plus a one-character encoding fix in `mobile/app/(auth)/account-created.tsx` (`0x92` apostrophe → UTF-8 `’`). The fix removes the visible `Let�s` regression from the frame 82 subtitle.

**Candidate APK:** `app-release.apk`, package `com.fluora.mobile` 1.0.0, min SDK 24, target SDK 36, ABI x86_64, 35,896,641 bytes, built 2026-12-05 15:12. SHA-256 `1527d1786f7ab07608680ded389da1762ebbe66bacc1257c3062c949c944a5b3`. QA build uses the debug keystore; the APK itself is not committed.

**Device/API:** BlueStacks API 28 (`SM-G998B`), viewport 585×1266 px = 390×844 dp, density 240, font scale 1.0. Metro off. API is the merged source on port 4067 against disposable PostgreSQL QA on 56367, reached from the emulator with `adb reverse tcp:4000 tcp:4067`. Signup, sign-in, reset-password, welcome and AuthLoading source are unchanged through `b3cf2d5` and this candidate, so earlier UI evidence for those states is reused.

### Scoped visual comparison — same viewport and language

| Frame | Figma | Candidate | Result |
|---|---|---|---|
| 80 profile | [262-4325](issue-67/figma/262-4325.png) | [capture](issue-67/postmerge/candidate-frame80.png) · [side-by-side](issue-67/postmerge/candidate-compare-262-4325.png) | Card block moved down to the Figma position; three fields and CTA match. Learning goal is a real dropdown (chevron), username is generated from the account. |
| 82 account ready | [262-4349](issue-67/figma/262-4349.png) | [capture](issue-67/postmerge/candidate-frame82.png) · [side-by-side](issue-67/postmerge/candidate-compare-262-4349.png) | Mascot, two summary cards and green CTA now follow the frame. Header has no back arrow because this route replaces the completed verification step; cards are static summary, so no chevrons. B2 vs fixture A1 is the recorded answer set, not a layout defect. |
| Placement intro | [262-2210](issue-67/figma/262-2210.png) | [capture](issue-67/postmerge/candidate-placement-intro.png) · [side-by-side](issue-67/postmerge/candidate-compare-262-2210.png) | Copy and CTA position match. |
| Placement question | [262-2222](issue-67/figma/262-2222.png) | [capture](issue-67/postmerge/candidate-placement-question.png) · [side-by-side](issue-67/postmerge/candidate-compare-262-2222.png) | Question heading now starts at the Figma position (no extra top margin). Disabled CTA uses the sage state; enabled CTA is dark green only after an option is selected. Circular close button and CTA arrow remain app styling. |
| Placement result | [262-2229](issue-67/figma/262-2229.png) | [capture](issue-67/postmerge/candidate-placement-result.png) · [side-by-side](issue-67/postmerge/candidate-compare-262-2229.png) | Result CTA now uses the bright green Figma CTA. Header uses the circular back control; the brand footer is not rendered inside the placement modal. |
| Daily rhythm | [264-2114](issue-67/figma/264-2114.png) | [capture](issue-67/postmerge/candidate-daily-rhythm.png) · [side-by-side](issue-67/postmerge/candidate-compare-264-2114.png) | Title **Daily time budget**, section label, **Tap to choose** / **Selected for you** labels and **Choose a time** CTA now match. CTA-only footer during incomplete onboarding is the user-approved exception; the Figma tab bar is intentionally absent. Extra check icon and ring spacing remain minor app styling. |
| Learning promise (step 7) | [264-2213](issue-67/figma/264-2213.png) | [capture at 390dp](issue-67/postmerge/candidate-learning-promise.png) · [companion section](issue-67/postmerge/candidate-learning-promise-companion.png) · [side-by-side](issue-67/postmerge/candidate-compare-264-2213.png) | Corrected pairing: this column is the real step 7 **Learning Promise & Companion**, not the earlier mis-paired step-6 capture. Node 264-2213 is Page 10 draft concept `105 · Learning promise`, planned as "Onboarding and editable learning preference" ([FIGMA.md](../FIGMA.md)), so the app deliberately implements an editable promise input, suggestion presets and a Flo companion picker instead of the static Figma commitment card. Recorded as an open divergence for reviewer sign-off, not as approved pixel parity. |
| Study reminder (step 6, app-only) | — | [capture at 390dp](issue-67/postmerge/candidate-study-reminder.png) | The app inserts a **Build Your Study Habit** reminder step before step 7. It is **not** node 264-2213; its Page 09 references are the Study reminder nodes 294-5394 / 262-2127 above. The earlier "reminder time sheet" label on 264-2213 was a mapping error and is corrected here. |

50% overlays for the same pairs are in `issue-67/postmerge/candidate-overlay-<node>.png`.

### 360 dp / 130% device check — changed screens (P2)

Fresh-account run on BlueStacks at 540×1266 px = 360 dp, density 240, font scale 1.3, 2026-12-05. Evidence is in `issue-67/postmerge/`. The 390 dp captures above remain the same-viewport Figma comparisons; this pass checks the changed layouts for clipping and reachability at the DoD size.

| Screen / state | Evidence | Result at 360 dp / 130% |
|---|---|---|
| Frame 80 profile (EN) | [360-frame80](issue-67/postmerge/360-frame80.png) | Display name, username and learning goal fit; Save and continue visible. |
| Frame 80 profile (VI) | [360-frame80-vi](issue-67/postmerge/360-frame80-vi.png) | Vietnamese title wraps; all fields and CTA remain visible, no horizontal clipping. |
| Frame 80 keyboard | [360-frame80-keyboard](issue-67/postmerge/360-frame80-keyboard.png) | CTA stays above the on-screen keyboard while editing the name. |
| Frame 82 account ready (EN) | [360-frame82](issue-67/postmerge/360-frame82.png) | Mascot, both summary cards and the CTA fit. |
| Frame 82 account ready (VI) | [360-frame82-vi](issue-67/postmerge/360-frame82-vi.png) | Title wraps to two lines; cards and CTA visible. **Find my level** stays English in the Vietnamese UI — minor localization gap, not a layout break. |
| Verified confirmation | [360-verified](issue-67/postmerge/360-verified.png) | Confirmation copy and **Continue setup** fit. |
| Placement intro | [360-placement-intro](issue-67/postmerge/360-placement-intro.png) | Copy and **Start placement test** fit. |
| Placement question | [360-placement-question](issue-67/postmerge/360-placement-question.png) | Four options and the results CTA fit; disabled sage CTA and selected state render correctly. |
| Placement correct | [360-placement-correct](issue-67/postmerge/360-placement-correct.png) | Feedback sheet and **Continue** fit. |
| Placement result | [360-placement-result](issue-67/postmerge/360-placement-result.png) | **B2 · Upper Intermediate** result and **Start my journey** fit. |
| Daily rhythm (EN) | [360-daily-rhythm](issue-67/postmerge/360-daily-rhythm.png) | Budget ring, three time cards and fixed **Choose a time** CTA fit. |
| Daily rhythm (VI) | [360-daily-rhythm-vi](issue-67/postmerge/360-daily-rhythm-vi.png) · [after scroll](issue-67/postmerge/360-daily-rhythm-vi-scrolled.png) | Title wraps; the selected card's subtitle sits partly behind the fixed CTA on first paint. Scrolling reveals it, so the content is reachable and the CTA stays fixed. Recorded as scroll behaviour, not a blocker. |
| Study reminder / step 6 | [360-study-reminder](issue-67/postmerge/360-study-reminder.png) | Reminder times and CTA fit; the **Active Practice Days** chips sit under the fixed CTA until scrolled. App-only step, not node 264-2213. |
| Learning promise / step 7 (EN) | [360-learning-promise](issue-67/postmerge/360-learning-promise.png) · [companion](issue-67/postmerge/360-learning-promise-companion.png) | Promise input, counter and suggestions fit; the Flo companion picker is below the fixed CTA and reachable by scrolling. |
| Learning promise / step 7 (VI) | [360-learning-promise-vi](issue-67/postmerge/360-learning-promise-vi.png) | Title wraps; suggestion cards extend under the fixed CTA and scroll reaches the companion section. No horizontal clipping. |
| Learning promise keyboard | [360-learning-promise-keyboard](issue-67/postmerge/360-learning-promise-keyboard.png) | Keyboard covers the **Continue** CTA until dismissed; the promise field stays editable. |

Observed but not blockers at this size: fixed CTA footer overlaying the tail of scrollable content on daily rhythm (VI), step 6 and step 7, all reachable by scroll; frame 82 `Find my level` remains untranslated in Vietnamese. No unreachable controls or horizontal overflow were found on the changed screens.

### Remaining differences and decision

- Frame 82 back arrow and card chevrons are intentionally omitted: the route replaces verification (no valid back destination) and the cards are read-only summary. Recorded here for reviewer sign-off.
- Placement result has no brand footer and uses the app's circular back control. The reviewer-filed items were question position and result CTA colour; both are resolved.
- Daily rhythm tab bar is absent during incomplete onboarding; the user approved the CTA-only footer. Ring spacing and the selected check icon are minor styling differences.
- Frame 80 Learning goal is an interactive dropdown rather than a static Figma row.
- Step 7 (`264-2213`, `105 · Learning promise`) is implemented as the editable **Learning Promise & Companion** screen instead of the static Page 10 draft card. This is an intentional adaptation of the promoted concept, recorded here as an open divergence for reviewer sign-off — not self-approved parity.
- At 360 dp / 130% the fixed CTA footer overlays the tail of scrollable content on daily rhythm (VI), step 6 and step 7; the clipped content is reachable by scrolling and no control is unreachable. Frame 82 `Find my level` remains English in the Vietnamese UI (minor localization gap).

### Fresh and returning journeys

- [Fresh-flow video](issue-67/postmerge/fresh-full.mp4) (90.9 s): register → welcome → frame 80 → verify email → frame 82 → five placement v2 questions (correct answers, B2) → daily goal → daily rhythm → promise → summary → [Home](issue-67/postmerge/candidate-fresh-home.png). Supporting captures: [register](issue-67/postmerge/candidate-register-filled.png), [welcome](issue-67/postmerge/candidate-account-welcome.png), [frame 80](issue-67/postmerge/candidate-frame80.png), [verified](issue-67/postmerge/candidate-verified.png), [frame 82](issue-67/postmerge/candidate-frame82.png), [placement question](issue-67/postmerge/candidate-placement-question.png), [feedback](issue-67/postmerge/candidate-placement-correct.png), [result](issue-67/postmerge/candidate-placement-result.png), [summary](issue-67/postmerge/candidate-summary.png).
- Returning journey remains covered by [video](issue-67/postmerge/returning.mp4), [Home](issue-67/postmerge/returning-home.png) and [preferences after kill/restart](issue-67/postmerge/returning-restart-preferences.png) at 360 dp / font scale 1.3; the 10-minute goal and budget survive restart.
- [Signup loading](issue-67/postmerge/signup-loading.png) and [sign-in loading](issue-67/postmerge/signin-loading.png) capture real HTTP requests held briefly by a session transaction lock. [Sign-in error](issue-67/postmerge/signin-error.png) uses the old password after a UI password reset; [reset success](issue-67/postmerge/reset-success.png) is captured from the app. [Frame 79](issue-67/postmerge/79-before-signup.png) is the welcome invite before signup; [after-registration](issue-67/postmerge/after-registration.png) is a separate register state.
- [Keyboard capture](issue-67/postmerge/360-keyboard.png) shows the sign-in CTA reachable at 360 dp / 130% text.

Workspace typecheck passed. Backend build and the 84 unit tests were re-run on the final tree; Identity checks use the isolated QA database. The PR for `fix/67-postmerge-acceptance` remains open for reviewer sign-off of the recorded remaining differences.
