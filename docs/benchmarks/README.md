# KIZUNA VN-JP Benchmark & Ablation Suite

Thư mục này chứa tập dữ liệu chuẩn hạt giống và script tái lập kết quả thực nghiệm cho Pha 4 (`#17` và `#19`).

## Tập dữ liệu `vn_jp_error_benchmark.jsonl`

- Quy mô hiện tại: **60 câu biên soạn thủ công** (chưa phải 300–500 câu thu thập thực tế từ học viên).
  - Chia tập: `dev` = 15 câu, `test` = 45 câu.
  - Phân bố cấp độ: `N5`, `N4`, `N3`.
  - Nhóm nhãn: `CLEAN`, `PARTICLE_WA_CONFUSION`, `PARTICLE_MOTION_WO`, `PARTICLE_DUPLICATE`, `MISSING_PARTICLE`, `MIXED_LATIN_VI`, `ROMAJI_ONLY`, `BLANK`, `CONJUGATED_WHITELIST`, `POLITENESS_MISSING`, `PARTICLE_NI_DE`, `FALSE_FRIEND`.
- Quy trình mở rộng: Quản trị viên duyệt/từ chối khiếu nại ở tab **Kiểm duyệt AI** rồi nhấn **Xuất JSONL ẩn danh** (`GET /api/v1/admin/ai/audit-queue/export-jsonl`) để bổ sung mẫu lỗi thực tế không chứa PII.

## Lệnh tái lập

1. Benchmark NLP (Regex v1.1 vs Kuromoji + Rule v1.2) và mô phỏng SRS (SM-2 vs FSRS-5):
   ```powershell
   $env:JAVA_HOME='C:\Users\ACER\.gradle\jdks\eclipse_adoptium-21-amd64-windows.2'
   cd backend; .\gradlew.bat test --tests com.kizuna.benchmark.AblationBenchmarkTest --info
   ```
2. Mô phỏng kiểm tra đầu vào (Static tier-stop vs CAT/IRT 2PL):
   ```powershell
   node docs/benchmarks/run_cat_ablation.mjs
   ```
