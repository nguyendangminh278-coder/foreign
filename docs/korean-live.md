# Live Hàn – Việt

Dịch Live có hai bước độc lập. Mô hình nhỏ trong AudioWorklet chỉ nhận biết có tiếng nói. Gemini nhận đoạn WAV, tối đa bốn câu trước và dữ liệu gợi ý SC1/SC2; mô hình này mới chép tiếng Hàn, tiếng Việt, dịch và gợi ý. Không dùng nội dung cuộc họp để huấn luyện bộ tách tiếng. Không có máy chủ Whisper chạy trên GitHub Pages.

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
