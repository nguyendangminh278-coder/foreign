# Live Hàn – Việt

## Trò chuyện trên Windows

1. Dùng Node.js 22 trở lên. Mở **Korean-Live.cmd** trong thư mục dự án. Khi chưa có OPENAI_API_KEY hoặc .env.local, cửa sổ hỏi khóa riêng của bạn. Nhập ở cửa sổ này (ẩn ký tự, chỉ dùng trong phiên) hoặc nhấn Enter để thử giao diện không cần khóa. Không dán khóa vào chat hoặc mã web.
2. Giữ cửa sổ mở. Trang [Dịch Live](http://127.0.0.1:4174/#ko-live) chạy trên máy này, không dùng cấu hình Gemini của tên miền GitHub Pages. Không dùng máy chủ tệp chung để phục vụ thư mục có chứa khóa. Không dùng chung máy chủ với người khác.
3. Chọn **Google Meet trên web** để chia sẻ đúng thẻ cuộc họp và âm thanh thẻ. Với **Zoom trên máy tính**, dùng cửa sổ Zoom có âm thanh hoặc toàn màn hình kèm âm thanh hệ thống. Trường hợp thứ hai có thể gửi cả thông báo và âm thanh ứng dụng khác. Trình duyệt không xác minh tên ứng dụng; tự kiểm tra nguồn trước khi chia sẻ. Không dùng micro.
4. Sau khi mọi người đồng ý, xác nhận và bấm **Bật Live**. Khi thấy **Đang nghe**, nhờ người ở đầu bên kia hỏi “공원에서 뭐 해요?”. Trang không tự nói hay gửi câu trả lời cho người khác. Tra nhanh và ví dụ dùng được khi chưa có khóa. Khi xong bấm **Dừng Live**, sau đó Ctrl+C để tắt máy chủ.

## OpenAI

Máy chủ chỉ lắng nghe 127.0.0.1:4174, chỉ nhận POST cùng nguồn. Mã ngắn hạn dùng cho WebRTC; âm thanh được truyền liên tục tới OpenAI trong phiên, kể cả khoảng lặng. GPT Live Transcribe nhận gợi ý ko/vi; worklet yêu cầu chốt sau 10 khung im lặng (320 ms) hoặc sau khoảng 12 giây nói liên tiếp. Phụ đề tạm có thể thay đổi. Bộ đếm tính từ cuối tiếng nói ước tính đến khi nhận bản chốt và dòng dịch, không phải cam kết thời gian. GPT-6 Luna nhận câu hiện tại, tối đa 3 câu trước và các chủ đề/câu mẫu SC1–SC2. Câu trùng mẫu được tra ngay trên máy. API tính phí theo tài khoản; không tự chuyển nhà cung cấp.

Kiểm thử không gọi API: `node --test tests/korean-live.cjs tests/korean-live-gpt.cjs`. Với dữ liệu FLEURS bên dưới, chạy thêm `node tools/check-korean-gate.cjs --realtime`. Bài kiểm tra này đo phát hiện lời nói, không đo chất lượng dịch.

## Gemini

Gemini dùng khóa trong Cài đặt Gemini, độc lập với GPT. [Gemini Transcribe Live](https://ai.google.dev/gemini-api/docs/live-api/live-transcribe) nhận âm thanh PCM 16 kHz liên tục qua kết nối dùng mã một lần, trả phụ đề tạm và lời đã chốt. Gemini Flash nhận văn bản, tối đa ba câu trước và danh sách chủ đề/câu mẫu để dịch và gợi ý. Không chuyển sang OpenAI. Nếu không mở được kênh trực tiếp, trang ghi rõ chế độ từng đoạn: Gemini nhận WAV, tối đa bốn câu trước và dữ liệu gợi ý SC1/SC2. Mất kết nối giữa phiên sẽ dừng chia sẻ. Kiểm thử mô phỏng: `node --test tests/korean-live-gemini.cjs`.

## Nguồn và cách chạy lại

- Tham khảo cách tách tiếng của [WhisperLive](https://github.com/collabora/WhisperLive/blob/main/whisper_live/vad.py) và [WhisperLiveKit](https://github.com/QuentinFuxa/WhisperLiveKit/blob/main/whisperlivekit/silero_vad_iterator.py).
- Mô hình tạo nhãn: [Silero VAD](https://github.com/snakers4/silero-vad/blob/446da2ad95fc90d67a3b12e12ea3f5410b9b3ec4/src/silero_vad/data/silero_vad_16k_op15.onnx) (Silero Team, [MIT](https://github.com/snakers4/silero-vad/blob/446da2ad95fc90d67a3b12e12ea3f5410b9b3ec4/LICENSE)). Git blob 5c410bd6007678b51ae10154497ee4ad553864c2. Không phân phối ONNX trên web.
- Dữ liệu: Conneau và cộng sự, [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Chọn bản thu hoàn chỉnh trong phần đầu của hai tập ko_kr và vi_vn. Thay đổi âm lượng, thêm nhiễu và khoảng lặng; không phân phối bản thu. Nhãn từ Silero trên tín hiệu sạch, xác suất ≥ 0,5.
- Đặt ONNX và các tệp trong `tmp/ko-live-training/` (đã bỏ qua trong Git). Từ `https://huggingface.co/datasets/google/fleurs/resolve/main/data/{lang}/audio/{split}.tar.gz`, lấy 44.040.192 byte đầu cho train thành `{lang}.tgz` và 16.777.216 byte đầu cho dev thành `{lang}-dev.tgz`, với lang là ko_kr hoặc vi_vn. Đọc trực tiếp trong bộ nhớ, không giải nén ra đĩa.
- Chạy `python tools/train-korean-gate.py --dev` với NumPy 2.2.6 và ONNX Runtime 1.22.1. Dòng JSON cuối là hệ số gate trong korean-live-worklet.js. Chạy `node tools/check-korean-gate.cjs` để thử luồng ghép xen kẽ trên worklet. Kiểm thử không cần dữ liệu: `node --test tests/korean-live.cjs`.

## Đo lường

Mạng 36 → 16 → 1 dùng năng lượng, tự tương quan và thay đổi trong thời gian ngắn. Tách 115 bản thu để huấn luyện, 29 để chọn ngưỡng 0,8. Đo riêng trên 57 bản dev, chưa dùng khi huấn luyện hay chọn ngưỡng. Đơn vị: khung 32 ms. So sánh với ngưỡng RMS 0,005 cũ trên cùng khung.

| Dev | Nhận đúng khung có tiếng (cũ → mới) | Báo nhầm ở khung không tiếng (cũ → mới) |
| --- | --- | --- |
| Hàn · 28 bản | 73,36% → 90,69% | 6,13% → 1,11% |
| Việt · 29 bản | 77,07% → 82,41% | 30,13% → 10,45% |

Đây là mức đồng thuận với Silero, không phải độ chính xác chép lời hay dịch. Kiểm thử ghép chỉ xác nhận mỗi bản có ít nhất 0,5 giây được giữ lại. Tập đọc nối tiếp không đại diện cho lớp học có nói chồng hoặc chuyển ngôn ngữ giữa câu. Muốn đánh giá dịch phải có đoạn hội thoại được phép sử dụng, bản chép và bản dịch chuẩn riêng.
