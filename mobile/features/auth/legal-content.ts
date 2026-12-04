export const TERMS_VERSION = "fluora-terms-demo-v1";
export const PRIVACY_VERSION = "fluora-privacy-demo-v1";

export type LegalDocument = { title: string; intro: string; sections: { heading: string; body: string }[] };

export const legalDocuments: Record<"en" | "vi", Record<"terms" | "privacy", LegalDocument>> = {
  en: {
    terms: {
      title: "Terms of Use",
      intro: "These terms describe the current Fluora learning demo. By creating an account, you agree to use the app lawfully and respectfully.",
      sections: [
        { heading: "The service", body: "Fluora is a learning application and demonstration. Features, lessons, community spaces and stored data may change or be unavailable. Do not rely on the demo as your only copy of important information." },
        { heading: "Your account", body: "Provide an email address you control, keep your sign-in details private, and use a username and content that do not impersonate or harm others. You are responsible for activity performed through your account." },
        { heading: "Your content and community", body: "You keep ownership of the text and other material you submit. You allow Fluora to store and display it as needed to provide the features you choose, such as your profile, study groups and practice rooms. Do not post unlawful, abusive, private or infringing material, or disrupt other learners." },
        { heading: "Learning tools", body: "Lessons, progress indicators and tutor responses are for practice and may contain mistakes. They are not professional, legal, medical or career advice. If an AI tutor is enabled, your message is sent to the configured AI provider to generate a reply." },
        { heading: "Availability and account closure", body: "This demo is provided as available, without a promise of uninterrupted access or permanent data retention. You can use the account controls to sign out or request account deletion. We may restrict access when needed to protect the service or its users." },
        { heading: "Updates and contact", body: "We may update these terms when the demo changes. The version and time you accepted are recorded with your account. For help, use the in-app Help and Support section." },
      ],
    },
    privacy: {
      title: "Privacy Notice",
      intro: "This notice explains the information the current Fluora demo uses and the choices available in the app.",
      sections: [
        { heading: "Information you provide", body: "When you create an account, Fluora stores your email address, display name, username and a password hash (or a Google account identifier when Google sign-in is used). Your profile, learning preferences, lesson activity, saved items, support requests and community posts are stored when you use those features." },
        { heading: "Device and session information", body: "Fluora stores sign-in sessions and may record a device name and browser or app user-agent so you can review and revoke sessions. The app stores its sign-in token in device secure storage where supported. Some preferences and unfinished setup may also be stored on your device." },
        { heading: "How information is used", body: "Account and learning information is used to sign you in, save progress, provide the features you request, keep community features working, answer support requests and protect the demo. We do not describe this demo as an advertising service." },
        { heading: "Tutor and voice features", body: "If an AI tutor is enabled, the messages you submit are sent to the AI provider configured for this demo so it can generate a response. Voice practice recordings are processed on your device and are not uploaded by that feature." },
        { heading: "Email and verification", body: "The current local demo does not send verification or password-reset email. It writes development tokens to the backend log for testing. Do not treat those logs as private production email." },
        { heading: "Sharing and controls", body: "Community content is visible to people who can access the relevant community feature. Profile discoverability and progress visibility can be changed in Privacy & Sharing settings. You can edit your profile, export available account data, revoke sessions, or request deletion in account settings." },
        { heading: "Retention and changes", body: "Information remains in the demo database until it is deleted through available controls or the demo data is removed. This notice may change as the demo changes; your account records the version and time you accepted." },
      ],
    },
  },
  vi: {
    terms: {
      title: "Điều khoản sử dụng",
      intro: "Điều khoản này mô tả phiên bản demo học tập hiện tại của Fluora. Khi tạo tài khoản, bạn đồng ý sử dụng ứng dụng đúng pháp luật và tôn trọng người khác.",
      sections: [
        { heading: "Dịch vụ", body: "Fluora là ứng dụng học tập và bản demo. Tính năng, bài học, không gian cộng đồng và dữ liệu lưu trữ có thể thay đổi hoặc tạm thời không khả dụng. Đừng xem bản demo là nơi lưu duy nhất cho thông tin quan trọng." },
        { heading: "Tài khoản", body: "Hãy dùng địa chỉ email bạn kiểm soát, giữ kín thông tin đăng nhập và chọn tên người dùng, nội dung không giả mạo hay gây hại cho người khác. Bạn chịu trách nhiệm về hoạt động diễn ra qua tài khoản của mình." },
        { heading: "Nội dung và cộng đồng", body: "Bạn vẫn sở hữu văn bản và tài liệu mình gửi. Bạn cho phép Fluora lưu và hiển thị chúng trong phạm vi cần thiết để cung cấp tính năng bạn chọn, như hồ sơ, nhóm học và phòng luyện tập. Không đăng nội dung trái pháp luật, xúc phạm, riêng tư của người khác, vi phạm quyền sở hữu hoặc làm gián đoạn việc học." },
        { heading: "Công cụ học tập", body: "Bài học, tiến độ và câu trả lời từ gia sư chỉ phục vụ luyện tập và có thể có sai sót; chúng không thay thế tư vấn chuyên môn, pháp lý, y tế hay nghề nghiệp. Nếu gia sư AI được bật, tin nhắn của bạn sẽ được gửi tới nhà cung cấp AI đã cấu hình để tạo câu trả lời." },
        { heading: "Tính khả dụng và đóng tài khoản", body: "Bản demo được cung cấp theo tình trạng hiện có, không cam kết hoạt động liên tục hay lưu dữ liệu vĩnh viễn. Bạn có thể đăng xuất hoặc yêu cầu xóa tài khoản trong phần quản lý tài khoản. Chúng tôi có thể giới hạn truy cập khi cần bảo vệ dịch vụ hoặc người dùng." },
        { heading: "Cập nhật và hỗ trợ", body: "Điều khoản có thể được cập nhật khi bản demo thay đổi. Phiên bản và thời điểm bạn chấp thuận được lưu cùng tài khoản. Để được hỗ trợ, hãy dùng mục Trợ giúp và Hỗ trợ trong ứng dụng." },
      ],
    },
    privacy: {
      title: "Thông báo quyền riêng tư",
      intro: "Thông báo này giải thích dữ liệu mà bản demo Fluora hiện sử dụng và các lựa chọn có trong ứng dụng.",
      sections: [
        { heading: "Thông tin bạn cung cấp", body: "Khi tạo tài khoản, Fluora lưu email, tên hiển thị, tên người dùng và mã băm mật khẩu (hoặc mã định danh Google nếu bạn dùng Google). Hồ sơ, tùy chọn học tập, hoạt động bài học, mục đã lưu, yêu cầu hỗ trợ và bài đăng cộng đồng được lưu khi bạn sử dụng các tính năng đó." },
        { heading: "Thiết bị và phiên đăng nhập", body: "Fluora lưu phiên đăng nhập và có thể ghi tên thiết bị cùng thông tin trình duyệt/ứng dụng để bạn xem và thu hồi phiên. Ứng dụng lưu mã đăng nhập trong bộ nhớ bảo mật của thiết bị nếu được hỗ trợ. Một số tùy chọn và phần thiết lập chưa hoàn tất cũng có thể được lưu trên thiết bị." },
        { heading: "Cách sử dụng thông tin", body: "Thông tin tài khoản và học tập được dùng để đăng nhập, lưu tiến độ, cung cấp tính năng bạn yêu cầu, vận hành cộng đồng, trả lời yêu cầu hỗ trợ và bảo vệ bản demo. Bản demo này không được mô tả là dịch vụ quảng cáo." },
        { heading: "Gia sư và giọng nói", body: "Nếu gia sư AI được bật, tin nhắn bạn gửi sẽ được chuyển tới nhà cung cấp AI đã cấu hình cho bản demo để tạo câu trả lời. Bản ghi âm luyện nói được xử lý trên thiết bị và không được tính năng đó tải lên." },
        { heading: "Email và xác minh", body: "Bản demo cục bộ hiện không gửi email xác minh hay đặt lại mật khẩu. Mã dùng cho phát triển được ghi vào log backend để kiểm thử. Đừng xem các log này như email riêng tư trong môi trường thật." },
        { heading: "Chia sẻ và quyền kiểm soát", body: "Nội dung cộng đồng hiển thị với những người có thể truy cập tính năng tương ứng. Bạn có thể đổi khả năng được tìm thấy và phạm vi hiển thị tiến độ trong mục Quyền riêng tư & Chia sẻ. Bạn cũng có thể sửa hồ sơ, xuất dữ liệu hiện có, thu hồi phiên hoặc yêu cầu xóa tài khoản trong phần cài đặt." },
        { heading: "Lưu giữ và cập nhật", body: "Thông tin còn trong cơ sở dữ liệu demo cho tới khi được xóa qua các công cụ hiện có hoặc dữ liệu demo bị gỡ. Thông báo có thể thay đổi khi bản demo thay đổi; phiên bản và thời điểm bạn chấp thuận được lưu cùng tài khoản." },
      ],
    },
  },
};
