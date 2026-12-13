# Trợ giảng Gemini cho sổ học ngoại ngữ

Website sử dụng Gemini Interactions API trong `ai-chat.js`. Mặc định là `gemini-4-hydrogen`. Có thể đổi sang Gemini 3.8 Flash hoặc 3.5 Flash-Lite. Các mô hình này có [hạn mức miễn phí](https://aistudio.google.com/docs/pricing#gemini-4-hydrogen) tại thời điểm cấu hình. Chỉ dùng khóa của dự án **Free tier** chưa bật thanh toán nếu muốn tránh phí. Trang không thể xác định gói của dự án từ khóa.

## Dùng trực tiếp trên GitHub Pages

1. Truy cập [Google AI Studio](https://aistudio.google.com/apikey) và tạo Gemini API key miễn phí.
2. Mở nút **Gemini** ở góc dưới bên phải website.
3. Trong **Cài đặt API**, nhập khóa và chọn **Lưu cài đặt**. Chọn **Ghi nhớ khóa trên trình duyệt này** nếu đây là thiết bị cá nhân.

Không chọn ghi nhớ thì khóa chỉ có trong bộ nhớ của trang hiện tại. Nếu chọn ghi nhớ, khóa được lưu trong `localStorage` của website, dưới hồ sơ Google đã chọn hoặc hồ sơ khách. Khóa không ghi vào source/Git, không được đồng bộ và chỉ được gửi trực tiếp tới Gemini API để xử lý câu hỏi. Bấm **Xóa khóa** để xóa bản lưu của hồ sơ đang dùng. Đăng xuất chuyển về hồ sơ khách, không xóa bản lưu của tài khoản.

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
