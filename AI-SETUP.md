# Trợ giảng Gemini cho sổ học ngoại ngữ

Gemini Interactions API mặc định dùng **Tự động**: ưu tiên Gemini 4 Hydrogen rồi thử 3.8 Flash, 3.6 Flash và 3.5 Flash-Lite khi quá tải, hết hạn mức hoặc không khả dụng. Chọn thủ công để khóa một model trong phiên. Chỉ dùng khóa của dự án **Free tier** chưa bật thanh toán. Trang không xác định được gói thanh toán từ khóa. Xem [hạn mức và giá Google](https://aistudio.google.com/docs/pricing#gemini-4-hydrogen).

## Dùng trực tiếp trên GitHub Pages

1. Đăng nhập Google. Nếu đã lưu khóa, chờ Firebase đồng bộ và mở **Gemini** để trò chuyện.
2. Nếu từng lưu khóa cục bộ, vào **Cài đặt API → Lưu khóa vào tài khoản** trên trình duyệt có khóa. Với tài khoản mới, lấy khóa từ [Google AI Studio](https://aistudio.google.com/apikey), chọn **Nhập khóa cá nhân → Lưu vào tài khoản → Lưu cài đặt**.
3. Khóa riêng nằm tại `studyKeys/<uid>` trong Firebase Realtime Database. Quy tắc `firebase/database.rules.json` phải được triển khai riêng lên database, không chỉ đưa lên GitHub Pages. Chỉ phiên Google có email xác minh và đúng UID được đọc/ghi qua ứng dụng. Quản trị viên dự án có quyền truy cập. Trình duyệt nhận khóa để gọi Gemini, không phải mã hóa đầu cuối. Không lưu khóa đã đồng bộ vào localStorage.
4. **Xóa khỏi tài khoản** xóa bản lưu Firebase, không thu hồi khóa trên Google. Nếu cần vô hiệu hóa khóa đã tải trên thiết bị khác, thu hồi trong AI Studio. Khóa khách tùy chọn lưu riêng ở trình duyệt và không được tự động đồng bộ.

Đây là tiện ích dùng cá nhân, không phải kho khóa an toàn: mã JavaScript chạy trên cùng origin hoặc người có quyền truy cập trình duyệt vẫn có thể đọc khóa đã lưu. Không dùng trên thiết bị chung. Với dịch vụ công khai, dùng backend proxy để giữ bí mật theo [hướng dẫn của Google](https://ai.google.dev/gemini-api/docs/api-key#security).

Free tier có giới hạn tốc độ/lượt dùng và dữ liệu gửi qua free tier có thể được Google dùng để cải thiện sản phẩm. Không gửi nội dung nhạy cảm. Có thể giới hạn API key theo website trong Google Cloud Console để giảm rủi ro lạm dụng.

## Đăng nhập Google qua Firebase Authentication

Ứng dụng Web dùng dự án `sohocngoaingu`. `study-ai-config.js` chỉ chứa [cấu hình công khai của Firebase Web](https://firebase.google.com/docs/projects/api-keys), không chứa OAuth Client Secret, thông tin quản trị hay khóa Gemini.

1. Trong [Firebase Authentication](https://console.firebase.google.com/project/sohocngoaingu/authentication/providers), bấm **Get started** nếu cần. Chọn **Sign-in method → Google → Enable**, chọn email hỗ trợ và lưu.
2. Trong **Settings → Authorized domains** thêm `nguyendangminh278-coder.github.io` (không có giao thức hoặc đường dẫn). Chỉ thêm `localhost` nếu cần thử trên máy. Không dùng file:// để đăng nhập.
3. Bấm **Đăng nhập bằng Google** tại màn chọn ngôn ngữ hoặc trong cài đặt Gemini. Firebase giữ phiên đăng nhập trên trình duyệt. Đăng xuất ở một trong hai nơi để chuyển sang chế độ khách. Tiến độ bài học vẫn lưu trên thiết bị, không đồng bộ lên Firebase.
4. Sau khi đăng nhập, nhập khóa Gemini riêng và tích ghi nhớ nếu muốn. Khóa ở chế độ khách không tự chuyển vào tài khoản. [Tài liệu đăng nhập Google qua Firebase](https://firebase.google.com/docs/auth/web/google-signin).

Kiểm tra logic bằng `node --test tests/study-google-signin.cjs` (giả lập SDK, không sử dụng tài khoản hoặc khóa Gemini thật).

## Luyện Speaking

Trong **Tiếng Hàn → AI Speaking**, chọn SC1 hoặc SC2 và bài 01–16. **Hội thoại** luyện phản xạ, **Đọc nhại** đối chiếu với câu mẫu. Dùng **Trả lời tiếp** để nối lượt hỏi đáp. Gợi ý từ, câu mẫu có phiên âm và nghĩa Việt; nghe mẫu cần thiết bị có giọng tiếng Hàn. Bấm **Đánh dấu đã luyện** để lưu tiến độ trên máy. Không có bản thu thì chỉ nhận xét câu chữ.

Trong **Tiếng Anh → Speaking**, chọn bài hằng ngày hoặc từng phần. Nghe đề bằng giọng đọc của trình duyệt. Cho phép micro khi bấm **Ghi âm**, nghe lại và chỉ gửi bản thu nếu muốn nhận xét từ Gemini. Có thể luyện không cần khóa bằng đồng hồ, ghi âm, nghe lại và đánh dấu đã luyện. Tiến độ lưu cục bộ theo thiết bị.

Chế độ Speaking dùng khóa cá nhân, không dùng backend proxy văn bản. Khi bấm gửi, trang gửi câu hỏi, ngữ cảnh đối thoại gần nhất và bản thu WAV hoặc câu trả lời gõ đến Gemini. Trang không lưu bản thu sau khi đổi câu và dùng `store: false` cho Interactions; điều này không thay đổi chính sách dữ liệu của Google với gói miễn phí. AI không chấm điểm thi chính thức hay nhân bản giọng nói.

## Dùng backend proxy

Với website công khai cho nhiều người, thiết lập endpoint trước khi nạp `ai-chat.js`:

```html
<script>
  window.FOREIGN_AI_ENDPOINT = "https://your-domain.example/api/chat";
</script>
```

Endpoint nhận yêu cầu `POST` JSON:

```json
{
  "model": "gemini-4-hydrogen",
  "language": "ko",
  "messages": [{ "role": "user", "content": "..." }],
  "context": "...",
  "instructions": "..."
}
```

Endpoint trả về một trong hai định dạng:

```json
{ "text": "Câu trả lời" }
```

hoặc phản hồi nguyên bản của Gemini Interactions API.

Giữ `GEMINI_API_KEY` trong biến môi trường của backend. Không commit khóa vào kho GitHub.
