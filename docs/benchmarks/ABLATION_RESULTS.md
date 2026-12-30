# Kết quả Ablation Study — KIZUNA Pha 4

**Ngày đo:** 2026-12-30  
**Môi trường:** Windows, Java 21 (Eclipse Adoptium), Node.js, Gradle (`AblationBenchmarkTest` + `run_cat_ablation.mjs`).  
**Lưu ý trung thực về phạm vi:**
- Tập `docs/benchmarks/vn_jp_error_benchmark.jsonl` hiện gồm **60 câu hạt giống biên soạn thủ công** (`dev`: 15, `test`: 45), không phải tập 300–500 câu người học thật. Số liệu sẽ cần đo lại khi bổ sung dữ liệu từ chức năng xuất JSONL khiếu nại (`#18`).
- Nhánh **Gemini Live** chưa được benchmark định lượng vì biến môi trường `GEMINI_API_KEY` chưa được thiết lập trong phiên local này.
- Kết quả SRS và CAT/IRT được chạy bằng mô phỏng xác suất có seed cố định (`seed=42` và `seed=20261230`), không phải log học viên thực tế dài hạn.

---

## 1. NLP chấm câu offline: Regex v1.1 vs Kuromoji + Rule Engine v1.2

Tập đánh giá: `test` split (`n = 45` câu trong tổng `60` câu). Chạy ấm tokenizer 1 câu trước khi đo độ trễ.

| Động cơ | TP | FP | FN | TN | Precision | Recall | F1 | Score MAE | Whitelist Lemma Recall | Độ trễ TB (ms) | P95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `REGEX_V1_1` (không Kuromoji) | 13 | 0 | 14 | 18 | 1.000 | 0.481 | 0.650 | 1.533 | 0.000 | 0.036 | 0.052 |
| `KUROMOJI_RULE_V1_2` | 17 | 0 | 10 | 18 | 1.000 | 0.630 | 0.773 | 1.533 | 1.000 | 0.249 | 0.432 |

**Nhận xét chính:**
- Recall tăng từ `0.481` lên `0.630` (+14,9 điểm phần trăm) và F1 tăng từ `0.650` lên `0.773` (+0,123) trong khi Precision giữ ở `1.000` (không tăng cảnh báo giả trên 18 câu sạch).
- Khả năng nhận diện từ gốc Whitelist ở các câu chia thể (`CONJUGATED_WHITELIST`: `買いました→買う`, `飲みません→飲む`, `行きたい→行く`...) tăng từ `0.000` lên `1.000`.
- Độ trễ vẫn dưới `0.5 ms` ở P95 (`0.432 ms`), phù hợp chạy trực tiếp trong backend mà không tốn RAM GPU hay chi phí API.

**Phân tích 10 ca bỏ sót (False Negatives) của `KUROMOJI_RULE_V1_2`:**
- `bench_24` (`土曜日に京都を行きました。`) và `bench_26` (`夜十時にうちを帰ります。`): bỏ sót do câu đồng thời có `に` chỉ thời gian nên điều kiện `!hasHeOrNi` toàn cục loại trừ nhầm. Cần đổi sang kiểm tra trợ từ đứng sát trước động từ di chuyển hoặc phân biệt danh từ thời gian.
- `bench_30` (`私は学校のので勉強します。`): Kuromoji tách thành `の` + `ので` nên quy tắc so sánh trùng `surface` liên tiếp không bắt được.
- `bench_46`, `bench_47` (`PARTICLE_NI_DE`: `図書館に本を読みます。`, `教室に日本語を勉強します。`): bộ luật hiện chưa đối chiếu động từ hành động tại địa điểm để phân biệt `に`/`で`.
- `bench_49`, `bench_50`, `bench_59` (`POLITENESS_MISSING`): câu thể ngắn (`読んだ`, `寝る`, `急ぐ`) chưa có mảng cảnh báo riêng trong `particleErrors`.
- `bench_56`, `bench_57` (`FALSE_FRIEND`: `汽車`, `勉強` dùng sai nghĩa): lỗi ngữ nghĩa Hán–Việt không thể bắt bằng luật trợ từ thuần; đây là cơ sở để kết hợp tầng LLM hoặc mô hình phân loại nhỏ khi có thêm dữ liệu từ `#18`.

---

## 2. Lập lịch lặp lại ngắt quãng: SM-2 vs FSRS-5

Thiết lập mô phỏng: `200` thẻ ảo, `seed=42`, mô hình quên thực tế độc lập dạng mũ giãn kiểu Ebbinghaus `R(t) = exp(-(t / S)^0.85)` (khác công thức lũy thừa của FSRS-5) với độ khó `D_true ∈ [0.7, 1.5]` và độ bền ban đầu `S_true ∈ [0.9, 2.3]` ngày. Bước ôn lại trong phiên (intraday retry `< 24h`) của FSRS-5 được mô hình hóa tăng nhẹ độ bền (`×1.35`).

| Chu kỳ | Thuật toán | Tỷ lệ nhớ cuối kỳ (%) | TB lượt ôn / thẻ | Tỷ lệ nhớ lúc ôn (%) | Tổng lượt quên | Lượt ôn lại trong ngày |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 30 ngày | `SM2` | 85.3 | 21.05 | 26.9 | 3,077 | 0 |
| 30 ngày | `FSRS5` | 87.2 | 26.44 | 63.9 | 1,906 | 1,868 |
| 90 ngày | `SM2` | 86.9 | 57.53 | 24.3 | 8,708 | 0 |
| 90 ngày | `FSRS5` | 88.2 | 50.44 | 65.7 | 3,463 | 3,448 |

**Nhận xét chính:**
- Ở mốc 30 ngày, `FSRS5` cần thêm lượt ôn trong phiên để kéo lại các thẻ vừa quên (`26.44` vs `21.05` lượt/thẻ), nhưng giảm số lượt quên từ `3,077` xuống `1,906` (-38,1%).
- Đến mốc 90 ngày, hiệu ứng ổn định trí nhớ phát huy rõ: `FSRS5` **giảm 12,3% tổng số lượt ôn/thẻ** (`50.44` vs `57.53`), **giảm 60,2% lượt quên** (`3,463` vs `8,708`), đồng thời nâng tỷ lệ nhớ cuối kỳ lên `88.2%` so với `86.9%`.
- Lưu ý: Tỷ lệ nhớ lúc ôn của `SM2` thấp (`24.3%–26.9%`) do mô hình quên giả định khá gắt kết hợp việc SM-2 không có bước học lại ngắn khi quên. Số liệu thực tế trên người học thật cần được hiệu chỉnh sau khi triển khai.

---

## 3. Kiểm tra đầu vào: Static tier-stop vs CAT/IRT 2PL

Thiết lập mô phỏng: `200` thí sinh ảo trải đều `θ ∈ [-2.5, +2.5]`, `seed=20261230`, ngân hàng câu Set 1 + câu nâng cao (`20` câu hỏi từ N5 đến N1).

| Chiến lược | Số câu hỏi TB | Chính xác đúng cấp (%) | Lệch tối đa ±1 cấp (%) | `θ` MAE | `SE(θ)` cuối TB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Static tier-stop (4 câu/tầng, đạt 75%) | 10.88 | 57.0 | 93.0 | N/A | N/A |
| CAT/IRT 2PL (`min=6, max=15, targetSe=0.45`) | 14.95 | 61.5 | 98.5 | 0.452 | 0.477 |
| Full Pool EAP (20 câu — cận trên) | 20.00 | 65.0 | 98.0 | 0.429 | N/A |

**Nhận xét chính (bao gồm hạn chế):**
- Trên kho nhỏ 20 câu hiện tại, ngưỡng dừng `targetSe = 0.45` khá chặt nên CAT hỏi trung bình `14.95` câu (nhiều hơn static tier-stop `10.88` câu, nhưng ít hơn 25% so với làm hết 20 câu).
- Đổi lại, độ chính xác đúng cấp tăng `+4.5` điểm phần trăm (`57.0% → 61.5%`) và tỷ lệ phân lớp lệch tối đa ±1 cấp tăng từ `93.0%` lên `98.5%` (gần chạm mức cận trên khi làm đủ 20 câu).
- **Hướng cải tiến tiếp theo:** Mở rộng pool CAT từ `20` câu (chỉ Set 1) sang toàn bộ `120` câu (Sets 1–10 trong `placementQuestionBank.ts`) để thuật toán chọn Fisher Information thực sự dừng sớm quanh 9–11 câu mà vẫn giữ `SE(θ) ≤ 0.45`.
