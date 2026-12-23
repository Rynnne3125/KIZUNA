# KIZUNA User Guide

This guide explains how learners and administrators use KIZUNA on Web, PWA, and Android.

## 1. For Learners (`ROLE_USER`)

### Signing In & Onboarding
1. Open the web app or Android application (`KIZUNA`). An active internet connection is required for initial sign-in.
2. Sign in with email/password or Google Sign-In, or register a new account via email OTP verification.
3. **Bài trắc nghiệm trình độ** opens full-screen after successful email registration. Learners can also start it from the dashboard or Roadmap and retake it from Roadmap.
   - The survey asks about prior study, certificates, the most recent study period, weekly study time, and the learner’s goal. Beginners can choose the introductory roadmap and skip the diagnostic questions.
   - The diagnostic has 8 questions per level from N5 through N1, including reading. Answering at least 6 out of 8 correctly unlocks the next tier's questions.
   - Gemini checks each selection against the answer key. KIZUNA verifies the grades and unlocks every passed level. Gemini recommends a lesson from the last playable stage of the highest passed level. If you have yet to pass N5, your N5 score determines the starting stage. **Xem lộ trình học tập** opens the recommended lesson. If Gemini is unavailable or returns inconsistent grades, local scoring opens the last accessible stage.

### Following the Learning Roadmap
- Trong nhiệm vụ Đối thoại AI Sensei, menu cạnh nút gửi mặc định chọn Qwen. Nếu Ollama không trả được kết quả, backend thử Gemini rồi dùng bộ chấm dự phòng nếu Gemini cũng thất bại. Chọn Gemini để gọi thẳng Gemini. Để dùng Qwen, chạy Ollama cùng máy với backend, có model `qwen2.5:7b-instruct-q4_k_m` và đặt `KIZUNA_SENSEI_QWEN_ENABLED=true` khi khởi động backend. Bản build frontend cần `VITE_SENSEI_QWEN_ENABLED=true` để hiển thị menu.
- Xếp lớp mở quyền truy cập mọi nhiệm vụ trong các cấp đã vượt qua và chặng được đề xuất. Tiến độ chỉ ghi nhận nhiệm vụ thực sự hoàn thành.
- Trang chủ hiển thị số thẻ đã thuộc và cần ôn của lượt SRS gần nhất trên thiết bị. Tiến độ chặng đếm các mốc đã hoàn thành.
- Open the **Roadmap** tab to browse stages from JLPT N5 to N3.
- Select an unlocked milestone to view its communication context, Can-do goal, and required quests:
  1. **Flashcard / Core Vocabulary & Kanji:** Review terms, readings, Sino-Vietnamese meanings, and example sentences.
  2. **Gatekeeper Quiz:** Verify recall before advancing. Missed vocabulary items are queued automatically for spaced repetition (SM-2).
  3. **Grammar Deep-Dive:** Study the target sentence patterns, usage traps, and examples.
  4. **Mastery Practice & AI Sensei:** Complete synthesis exercises or write a Japanese sentence evaluated against the milestone's whitelist.
- If you believe **AI Sensei** scored a valid Japanese sentence unfairly, click **Gửi khiếu nại** (Submit Appeal) directly below the feedback card and state your reason. An administrator will review it and award bonus Active Points if approved.

### Vocabulary, Grammar, Kanji, Library & JLPT Exams
- Use **Vocab**, **Grammar**, and **Kanji** tabs for targeted lookup, audio pronunciation, and flashcard/stroke review.
- Use **Library** and **Exam** to practice JLPT N5–N1 mock tests.
- Check **Profile** to track your daily streak, total XP, Active Points, and leaderboard standing.

### Offline Behavior
- While offline, cached roadmap catalogs and placement results stay saved locally on your device (`IndexedDB` / `localStorage`) and automatically sync once connectivity is restored.
- Note: Full offline blocking triggers `NoInternet404Page` when the app detects zero network connectivity on initial navigation; reconnect and tap **Kiểm tra lại** to resume.

---

## 2. For Administrators (`ROLE_ADMIN`)

### Accessing the Admin Portal
- Sign in with an `ROLE_ADMIN` account (or navigate to `/admin`). Non-admin users attempting to visit `/admin` are blocked with `403 Forbidden`.
- The header badge indicates whether the portal is connected directly to the **Spring Boot Backend** (`CONNECTED`) or operating in **Firestore Fallback** mode.

### Core Admin Workflows
1. **Curriculum Management:** Create, edit, toggle visibility (`isActive`), or rebalance XP/Active Points for stages, milestones, quests, vocabulary, kanji, grammar, and JLPT exams. Use **Bulk CSV Import/Export** or **Backup / Restore Seed** to manage large updates.
2. **User Inspector & Anti-Cheat:** Open any learner's drawer (`UserInspectorDrawer`) to inspect completed milestones, SM-2 queue size, frequent mistakes, adjust Active Points, reset fraudulent streaks, change roles, or ban accounts. Use the **Anti-Cheat Anomaly Scanner** to flag suspicious point/streak spikes automatically.
3. **AI Governance:**
   - Monitor daily Gemini quota usage, latency, confidence distribution, and `429` errors in the **AI Placement Monitor**.
   - Adjust the active Gemini model, `dailyLimit`, timeout, and AI Sensei system prompt in runtime config.
   - Test prompts safely in the **AI Sandbox**.
   - Review learner appeals in the **Audit Queue**: approve (with bonus Active Points) or reject with an admin note.
4. **System Operations:** Toggle **Maintenance Mode** with a custom message for learners and audit all admin actions in **Activity Logs**.

## Ôn tập offline với E5-small (bản thử nghiệm local)

Sau khi chạy `npm ci` trong `frontend`, dùng PowerShell chạy `.\scripts\prepare-offline-review.ps1` để chuẩn bị ONNX, tokenizer và WASM. Các tệp được lưu trong `frontend/public/local-review-model/` và nằm ngoài Git. Chạy bước này trước khi build bản có E5.

Làm một lượt xếp lớp trên thiết bị để lưu các câu trả lời sai của lượt gần nhất. Mở **Lộ trình** khi còn kết nối để ứng dụng tự chuẩn bị model và bài ôn. Khi ngắt mạng, mục **Ôn tập ngoại tuyến** sẽ hiển thị chặng và bài được đề xuất. Chọn **Ôn bài ngay** để mở bài.

Trình duyệt dùng multilingual E5-small ONNX q8 và WASM để chọn một bài trong các bài đã mở khóa. Câu sai được lưu riêng theo tài khoản trên trình duyệt. Việc xếp lớp và mở khóa tiếp tục chạy theo luồng Gemini hiện tại. Bản Vite dev cần giữ tab mở khi thử ngắt mạng.

Nhiệm vụ thẻ ghi nhớ SRS có bộ thẻ dự phòng lấy từ `KIZUNA_NEJ_SEED_DATA.json` cho 182 mốc. Khi không có thẻ từ nhiệm vụ hoặc từ vựng tải về, ứng dụng mở bộ thẻ đi kèm bản web.

Khi mất mạng, ô **Ôn tập ngoại tuyến** xuất hiện trên Trang chủ và trong danh sách Chặng. Nếu lượt SRS gần nhất còn thẻ chưa thuộc, **Ôn bài ngay** ưu tiên mở đúng nhóm thẻ đó. Hoàn tất lượt ôn sẽ cập nhật số thẻ còn lại trên thiết bị. Lượt ôn riêng không cộng thưởng hoặc mở nhiệm vụ mới.
