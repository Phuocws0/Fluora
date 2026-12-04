# QA #67 — auth, onboarding và placement

**Nhánh:** `feat/issue-67-auth-onboarding`

**Base đã tích hợp:** PR #86 merge tại `0af4a4f`

**Thiết bị:** Android + Expo Go, API cục bộ và PostgreSQL dùng riêng cho QA

**Ảnh Figma:** 48 node tại `issue-67/figma/`; **ảnh app:** 72 capture tại `issue-67/android/`.

Bảng dưới ghép từng node Figma với capture runtime gần nhất theo đúng trạng thái. Đây là bằng chứng trạng thái/hành vi; chưa tạo overlay pixel cho tất cả node và không dùng bảng này làm tuyên bố pixel parity. Các frame overlay tĩnh ở Figma không nhất thiết là trạng thái runtime có thể capture nguyên dạng. Các capture loading thoáng qua không có ảnh riêng.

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
| 264-2213 | Learning promise | [Figma](issue-67/figma/264-2213.png) · [overlay](issue-67/overlays/264-2213.png) | [390dp](issue-67/android/promise.png), [360dp chữ lớn](issue-67/android/promise-360-large-vi.png) |
| 294-10340 | Placement correct | [Figma](issue-67/figma/294-10340.png) · [overlay](issue-67/overlays/294-10340.png) | [correct](issue-67/android/placement-correct.png) |
| 294-10346 | Placement retry | [Figma](issue-67/figma/294-10346.png) · [overlay](issue-67/overlays/294-10346.png) | [retry](issue-67/android/placement-retry.png) |
| 294-10448 | Signup loading | [Figma](issue-67/figma/294-10448.png) | Trạng thái loading tồn tại trong UI; chưa capture riêng vì thoáng qua. |
| 294-10457 | Sign-in loading | [Figma](issue-67/figma/294-10457.png) | Trạng thái loading tồn tại trong UI; chưa capture riêng vì thoáng qua. |
| 294-11099 | Signup validation | [Figma](issue-67/figma/294-11099.png) · [overlay](issue-67/overlays/294-11099.png) | [validation](issue-67/android/register-validation.png), [360dp chữ lớn](issue-67/android/register-validation-360-large-vi.png) |
| 294-11120 | Account created | [Figma](issue-67/figma/294-11120.png) | [welcome after registration](issue-67/android/account-welcome-360-large-vi.png) |
| 294-11161 | Sign-in error | [Figma](issue-67/figma/294-11161.png) | Có xử lý lỗi trong UI; chưa có capture riêng ổn định sau khi chuyển sang bản dịch tài khoản mới. |
| 294-11179 | Password reset success | [Figma](issue-67/figma/294-11179.png) | [reset form](issue-67/android/reset.png); reset hoàn tất được kiểm bằng HTTP smoke. |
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
| 262-4312 | Account welcome | [Figma](issue-67/figma/262-4312.png) | [current post-registration state](issue-67/android/account-welcome-360-large-vi.png); CTA/UI còn khác Figma. |
| 262-4325 | Sign-up preferences (frame 80) | [Figma](issue-67/figma/262-4325.png) | [APK](issue-67/android/apk-frame80-390dp.png) · [so sánh Figma/APK](issue-67/overlays/262-4325-apk-comparison.png). Route gồm Display name, Username duy nhất và Learning goal; thông tin được lưu qua profile API. |
| 262-4337 | Signup validation | [Figma](issue-67/figma/262-4337.png) · [overlay](issue-67/overlays/262-4337.png) | [validation](issue-67/android/register-validation-360-large-vi.png) |
| 262-4349 | Account created | [Figma](issue-67/figma/262-4349.png) | [current post-registration state](issue-67/android/account-welcome-360-large-vi.png); CTA/UI còn khác Figma. |
| 262-4361 | Sign-in error | [Figma](issue-67/figma/262-4361.png) | Có xử lý lỗi trong UI; capture ổn định riêng còn thiếu. |
| 262-4372 | Reset password | [Figma](issue-67/figma/262-4372.png) | [form](issue-67/android/reset.png), reset thành công đã kiểm bằng HTTP smoke. |
| 262-4383 | Password reset success | [Figma](issue-67/figma/262-4383.png) | Reset thành công đã kiểm bằng HTTP smoke; chưa capture màn hình riêng. |
| 262-4839 | Placement correct | [Figma](issue-67/figma/262-4839.png) · [overlay](issue-67/overlays/262-4839.png) | [correct](issue-67/android/placement-correct.png) |
| 262-4844 | Placement retry | [Figma](issue-67/figma/262-4844.png) · [overlay](issue-67/overlays/262-4844.png) | [retry](issue-67/android/placement-retry.png) |
| 262-4930 | Signup loading | [Figma](issue-67/figma/262-4930.png) | Trạng thái loading tồn tại trong UI; chưa capture riêng vì thoáng qua. |
| 262-4935 | Sign-in loading | [Figma](issue-67/figma/262-4935.png) | Trạng thái loading tồn tại trong UI; chưa capture riêng vì thoáng qua. |

## Đối chiếu overlay — sai lệch và quyết định

- Đã tạo 33 overlay 50% ở 390×844 cho các trạng thái ổn định có ảnh cặp; contact sheet: [mở tổng hợp](issue-67/overlays/contact-sheet.jpg). Overlay contact sheet cho thấy có sai lệch spacing/footer/nội dung, chưa thể sign-off pixel. Một số cặp frame/state chưa có overlay: 2 loading, sign-in error, reset success, account welcome/preferences, verification form và các capture 360dp. Fixture goal/level/reminder cũng chưa khớp giá trị chọn ở mọi frame.
- Figma sign-in có nút Google, còn contract demo đã duyệt email/password-only. App sau merge không render nút Google giả; overlay dùng capture mới sau merge `login-current-390.png`.
- Figma registration có “Agree to Terms & Privacy”. Theo quyết định tiếp theo của người dùng, app có trang Terms/Privacy song ngữ, nội dung ngoại tuyến được soạn theo hành vi hiện có của demo, phiên bản và thời điểm chấp thuận được lưu trong DB; đăng ký yêu cầu đúng phiên bản hiện hành. Đây là nội dung demo, không phải nội dung pháp lý được tư vấn/chấp thuận chuyên môn.

- Frame 80 (`262-4325`) là màn **Sign-up preferences**, có Display name, Username và Learning goal. Đây là bước hoàn thiện hồ sơ sau khi tạo tài khoản; Terms/Privacy nằm ở hai frame đăng ký `262-2142` và `294-5412`, không nằm trong frame 80.

### Cách review sai lệch Figma còn lại

Overlay chỉ có ý nghĩa khi hai ảnh cùng viewport, ngôn ngữ, dữ liệu chọn và trạng thái. Bóng chữ trong overlay thường là hai nội dung/fixture khác nhau, không tự nó chứng minh sai spacing. Các điểm dưới đây là những quyết định cụ thể còn mở cho #67; toàn bộ release matrix của #85 không phải điều kiện để merge #67.

| Mức | Frame / bằng chứng | Khác biệt app so với Figma | Việc cần review để sign-off |
|---|---|---|---|
| Cần quyết định flow | [262-4312](issue-67/figma/262-4312.png), [262-4349](issue-67/figma/262-4349.png), [ảnh account-created](issue-67/android/apk-account-created.png), [frame 80 comparison](issue-67/overlays/262-4325-apk-comparison.png) | Frame 82 cho thấy hồ sơ đã có tên/username, course summary và CTA “Find my level”. APK hiện có welcome “Your account has been created”, email và CTA “Set up your profile”; frame 80 là bước profile mới được thêm theo yêu cầu, rồi luồng xác minh email tiếp tục. | Chốt thứ tự mong muốn: sau đăng ký → xác minh → frame 80 → frame 82/placement, hay giữ màn welcome hiện tại. Nếu frame 82 được giữ, cần hiển thị tên/username/learning summary đã lưu và CTA đúng ý nghĩa. |
| Cần sửa fixture rồi so lại | [264-2114 Figma](issue-67/figma/264-2114.png), [app](issue-67/android/budget.png), [overlay](issue-67/overlays/264-2114.png) | Figma chọn 10 phút/ngày và Evening; app capture chọn 15 phút/ngày. Figma có nhãn “Choose a time”, app “Continue”; app còn hiện lựa chọn phút và giờ cụ thể. | Chụp lại cùng fixture (10 phút, Evening). Sau đó xác nhận có giữ các lựa chọn phút/giờ chi tiết và CTA “Continue” hay bám nội dung/CTA trong Figma. |
| Cần thống nhất fixture và hành vi | [262-2222 Figma](issue-67/figma/262-2222.png), [app](issue-67/android/placement-question.png), [overlay](issue-67/overlays/262-2222.png) | Đây không chỉ là nội dung khác: Figma là câu điền từ “She ___ a student”, câu 1/5 với lựa chọn am/is/are/be; app là câu từ vựng “place where you buy bread”, câu 1/10 với Bakery/Library/Pharmacy/Garage và bố cục khác. | Xác nhận câu placement chuẩn. Nếu Figma là chuẩn, cập nhật question fixture và bố cục/state để so đúng câu 1/5; nếu bộ câu hỏi hiện tại là chuẩn, cập nhật Figma reference/ghi ngoại lệ. |
| Đã có ngoại lệ sản phẩm | [262-2158 Figma](issue-67/figma/262-2158.png), [app](issue-67/android/login-current-390.png) | Figma có Google sign-in; demo hiện được duyệt email/password-only. | Không cần review lại nếu scope demo không đổi; không render nút Google giả. |
| Đã được yêu cầu trong issue | Terms/Privacy ở register; frame 80 | Hai trang Terms/Privacy là nội dung demo do người dùng yêu cầu tự soạn; frame 80 có Username persist qua API. | Không có sai lệch Figma cần duyệt riêng cho Terms/Privacy; frame 80 có capture và comparison ở trên. |

Các điểm trên là review cụ thể, không phải yêu cầu kiểm từng ghost pixel. Chỉ mục flow (frame 79/82) và placement cần quyết định sản phẩm; budget trước hết cần ảnh chụp cùng fixture. Các mục 360dp/chữ lớn và transient API states là kiểm tra hành vi/accessibility, không phải thiết kế frame mới.

## Kết quả hành vi/API

- `npm run typecheck` — passed.
- `npm run test:unit` — 64/64 passed with isolated test `DATABASE_URL`.
- `npm run test:identity` — 143 HTTP assertions passed against disposable PostgreSQL, including fresh migration/backfill, legacy consent remains unset, registration rejects missing/stale legal acceptance, unique username conflicts, profile setup validation, process restart, account ownership, verification/reset token lifecycle, and placement retry/idempotency.
- `npm run test:seed` — passed: fresh migration and full seed, rerun idempotency and ordinary-user/fixture preservation, plus 139 HTTP checks.
- `npm run test:unit` — 64/64 passed with a local QA `DATABASE_URL`; `npm run typecheck`, `npm run prisma:validate`, backend build and `npm run check:mobile` — passed; Android bundle exported.
- Android Expo Go + live API + isolated PostgreSQL: new account registration, verification and expired-token feedback, password reset, login/returning account, settings write/read, language change surviving app restart, password change, sign-out; onboarding and placement intro/question/retry/correct/result/summary; kill/restart restored placement question and onboarding step/selections. 360 dp viewport with 130% text covered auth, settings and onboarding screens. Settings were checked against the disposable database.
- Figma files are direct 390×844 references. Android screenshots are normalized to the recorded 390×844 or 360×844 dp viewport. The new Terms/Privacy and frame 80 APK states have device captures; frame 80 is paired with its Figma reference in the Standalone APK acceptance section. Existing Figma spacing differences and missing captures elsewhere are not signed off by this implementation.

## Scope limits and remaining acceptance

- Verification/reset use the repository's local demo mailbox token flow; no email delivery is configured for this demo.
- Google sign-in is not part of the approved Expo Go demo flow.
- The remaining #67 review is limited to the account-created/profile/placement sequence described above, matching the budget fixture and deciding its CTA/content, plus any fixes from those decisions. Pending/error/success capture gaps are listed in the evidence table; the broader standalone release matrix is #85. Terms/Privacy copy is explicitly demo text; frame 80 Username is persisted via the profile API and covered by identity smoke. Keep #67 open until its scoped review, required PR approval, and merge are complete.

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
