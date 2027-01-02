# ⚙️ KIẾN TRÚC KỸ THUẬT HỆ THỐNG & ĐẶC TẢ API (SYSTEM ARCHITECTURE & API SPECS)
## DỰ ÁN: KIZUNA (絆) - HỆ THỐNG HỌC TIẾNG NHẬT ĐA NỀN TẢNG HỖ TRỢ BỞI AI
**Hệ thống:** KIZUNA Technical Specification  
**Phiên bản:** v3.1.0 (Đồng bộ thực tế 14 Controllers & OpenAPI)  
**Ngày cập nhật:** 2026-12-14  
**Đặc tả OpenAPI đầy đủ:** [openapi.yaml](api/openapi.yaml)  

---

## 🏛️ 1. KIẾN TRÚC TỔNG THỂ HỆ THỐNG (SYSTEM ARCHITECTURE OVERVIEW)

KIZUNA được xây dựng theo kiến trúc phân tán hiện đại, tách biệt hoàn toàn giữa tầng Trải nghiệm Đa nền tảng (Frontend Client), tầng Dịch vụ Xử lý Nghiệp vụ & Bảo mật (Spring Boot Backend), và tầng Lưu trữ Đám mây (Google Cloud Firestore & Gemini API):

```mermaid
graph TB
    subgraph "CLIENT TIER (ĐA NỀN TẢNG)"
        WebClient["React 18.3 + TypeScript + Vite<br>(Single Page App / PWA)"]
        MobileClient["Capacitor 6.2 Android APK<br>(Đóng gói Native WebView)"]
    end

    subgraph "GATEWAY & SECURITY"
        Proxy["Vite Dev Proxy / Nginx / Firebase Hosting"]
        JwtFilter["Spring Security 6 + JJWT 0.12.6<br>(Stateless Bearer Token & RBAC)"]
    end

    subgraph "BACKEND SERVICE TIER (JAVA 21 & SPRING BOOT 3.4)"
        AuthCtrl["AuthController<br>/api/v1/auth/**"]
        UserCtrl["UserJourneyController<br>/api/v1/user/**"]
        SrsCtrl["UserSrsController<br>/api/v1/user/srs/**"]
        PlaceCtrl["PlacementAssessmentController<br>/api/v1/placement/assessment"]
        AdminCurricCtrl["AdminCurriculumController<br>/api/v1/admin/**"]
        AdminUserCtrl["AdminUserController<br>/api/v1/admin/users/**"]
        AdminAiCtrl["AdminAiController<br>/api/v1/admin/ai/**"]
    end

    subgraph "CLOUD & AI SERVICES TIER"
        Firestore["Google Cloud Firestore<br>(NoSQL Cloud Database)"]
        GeminiAPI["Google Gemini LLM<br>(gemini-3.5-flash-lite)"]
        Dicebear["Dicebear Avatars CDN<br>(Sinh ảnh đại diện học viên)"]
    end

    WebClient --> Proxy
    MobileClient --> Proxy
    Proxy --> JwtFilter
    
    JwtFilter --> AuthCtrl
    JwtFilter --> UserCtrl
    JwtFilter --> SrsCtrl
    JwtFilter --> PlaceCtrl
    JwtFilter --> AdminCurricCtrl
    JwtFilter --> AdminUserCtrl
    JwtFilter --> AdminAiCtrl

    AuthCtrl --> Firestore
    UserCtrl --> Firestore
    SrsCtrl --> Firestore
    PlaceCtrl --> GeminiAPI
    AdminCurricCtrl --> Firestore
    AdminUserCtrl --> Firestore
    AdminAiCtrl --> Firestore
    
    WebClient -.-> Dicebear
```

---

## 🛡️ 2. BẢO MẬT & PHÂN QUYỀN (JWT & RBAC SPECIFICATION)

### 2.1. Cơ chế Xác thực Stateless JWT (JSON Web Token)
* Sử dụng thư viện **JJWT 0.12.6** với giải thuật ký điện tử `HMAC-SHA256`.
* Token được client đính kèm qua HTTP Header: `Authorization: Bearer <jwtToken>`.
* Bộ lọc `JwtAuthenticationFilter` giải mã token, nạp thông tin quyền hạn vào `SecurityContextHolder`.

### 2.2. Ma Trận Phân Quyền Vai Trò (Role-Based Access Control)
| Nhóm Endpoint | Quyền hạn yêu cầu | Xử lý khi vi phạm |
| :--- | :---: | :--- |
| `/api/v1/auth/**`, `/api/v1/health` | Mọi người (Public) | Cho phép truy cập không cần token. |
| `/api/v1/placement/assessment` | Public / Authenticated | Giới hạn 100 lượt gọi/ngày toàn hệ thống. |
| `/api/v1/user/**` | `ROLE_USER` hoặc `ROLE_ADMIN` | `401 Unauthorized` nếu chưa đăng nhập. |
| `/api/v1/admin/**` | **Bắt buộc `ROLE_ADMIN`** | `403 Forbidden` (`JwtAccessDeniedHandler`). |

---

## 🤖 3. KIẾN TRÚC TÍCH HỢP AI GEMINI LIVE API

Hệ thống tích hợp Google Gemini API phục vụ chẩn đoán năng lực học viên tại [`PlacementAssessmentController.java`](file:///d:/Documents/KIZUNA/backend/src/main/java/com/kizuna/controller/PlacementAssessmentController.java):

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           GEMINI PLACEMENT PIPELINE                             │
├─────────────────────────────────────────────────────────────────────────────────┤
│ 1. Client gửi: { levels: [N5..N1 scores by skills], candidates: [28 mốc] }      │
│ 2. Backend kiểm tra:                                                            │
│    • In-Flight Semaphore: Tối đa 2 request song song (chống cạn kiệt luồng)    │
│    • Daily Budget: Kiểm tra callsToday < dailyLimit (100 calls/ngày)            │
│ 3. Tạo Payload JSON gửi Google Endpoint:                                        │
│    https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent│
│    • Model: gemini-3.5-flash-lite (tốc độ cao, chi phí tối ưu)                 │
│    • Temperature: 0.0 (tính xác định cao, không hallucination)                  │
│    • ResponseSchema: { confidence: ENUM(LOW, MODERATE, HIGH), milestoneId: STR } │
│ 4. Nhận phản hồi & đo độ trễ LatencyMs $\rightarrow$ Trả kết quả cho Client       │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📚 4. DANH MỤC RESTFUL API ENDPOINTS CHI TIẾT

### 4.1. Phân Hệ Xác Thực, Trạng Thái & Hệ Thống (Auth & System APIs)
| Method | Endpoint | Quyền hạn | Mô tả chức năng |
| :---: | :--- | :---: | :--- |
| `POST` | `/api/v1/auth/login` | Public | Đăng nhập bằng username hoặc email, trả về JWT Token. |
| `POST` | `/api/v1/auth/firebase-exchange` | Public | Đổi Firebase ID Token lấy KIZUNA JWT phiên backend. |
| `GET` | `/api/v1/auth/me` | Auth | Lấy thông tin tài khoản hiện tại từ Token. |
| `GET` | `/api/v1/health` | Public | Kiểm tra trạng thái sống của Server. |
| `GET` | `/api/v1/health/firestore` | Public | Kiểm tra cấu hình kết nối Firestore. |
| `GET` | `/api/v1/system/status` | Public | Trạng thái bảo trì (`maintenanceMode`) và cờ tính năng. |

### 4.2. Phân Hệ Học Viên & Tiến Trình (User Journey & Curriculum APIs)
| Method | Endpoint | Quyền hạn | Mô tả chức năng |
| :---: | :--- | :---: | :--- |
| `GET` | `/api/v1/curriculum/stages`, `/milestones` | Auth | Lấy danh mục chặng, mốc, từ vựng, kanji, ngữ pháp dùng chung. |
| `GET` | `/api/v1/user/journey/map` | `ROLE_USER` | Lấy toàn bộ chặng và mốc kèm trạng thái cá nhân (`LOCKED`, `UNLOCKED`, `COMPLETED`). |
| `GET` | `/api/v1/user/milestones/{id}/quests` | `ROLE_USER` | Lấy chi tiết bài học Quests của mốc đã mở khóa. |
| `POST` | `/api/v1/user/milestones/{milestoneId}/quests/{questIndex}/submit` | `ROLE_USER` | Nộp bài Quest, tính điểm XP & Active Points, mở khóa mốc kế tiếp. |
| `GET` | `/api/v1/user/profile` | `ROLE_USER` | Lấy hồ sơ tiến độ cá nhân của học viên. |
| `GET` | `/api/v1/user/srs/today`, `/all` | `USER/ADMIN` | Lấy danh sách thẻ SRS (FSRS-5/SM-2) đến hạn hôm nay (bao gồm thẻ mới lưu và chưa thuộc) hoặc toàn bộ hàng đợi. |
| `POST` | `/api/v1/user/srs/save` | `USER/ADMIN` | Lưu tùy chọn thẻ từ vựng / ngữ pháp / Kanji (hoặc đánh dấu `UNLEARNED`) vào mục ôn tập Trang chủ. |
| `DELETE` | `/api/v1/user/srs/{itemId}` | `USER/ADMIN` | Xóa thẻ khỏi danh sách ôn tập cá nhân. |
| `POST` | `/api/v1/user/srs/{itemId}/review` | `USER/ADMIN` | Gửi đánh giá độ nhớ thẻ (0-5), tính lại `intervalDays`, `stability` và `easeFactor`. |
| `GET` | `/api/v1/leaderboard` | Auth | Bảng xếp hạng học viên theo Điểm Năng Động. |

### 4.3. Phân Hệ AI Xếp Lớp & AI Sensei (AI Endpoints)
| Method | Endpoint | Quyền hạn | Mô tả chức năng |
| :---: | :--- | :---: | :--- |
| `POST` | `/api/v1/placement/assessment` | Public/Auth | Gửi thống kê và `answers` gồm cấp, dạng câu, đề bài, lựa chọn, đáp án và giải thích. Khi đã qua một cấp, ứng dụng lọc bài ở chặng cuối của cấp cao nhất đã qua, xếp theo từ khóa trong các câu sai và gửi mục tiêu cùng ngữ pháp. Gemini trả `grades` theo thứ tự câu (1 đúng, 0 sai), mã mốc và độ tin cậy. Backend đối chiếu điểm và mã mốc trước khi trả kết quả. |
| `POST` | `/api/v1/ai/sensei/evaluate` | Public/Auth | Chấm hội thoại Quest 4 theo whitelist của mốc. Trường `provider` nhận `GEMINI` (mặc định) hoặc `QWEN` khi backend bật Ollama. |
| `POST` | `/api/v1/ai/appeals` | Public/Auth | Học viên gửi khiếu nại kết quả chấm AI (`PENDING` trong `ai_evaluation_audits`). |

### 4.4. Phân Hệ Quản Trị Giáo Trình & Sao Lưu (Admin Curriculum APIs)
| Method | Endpoint | Quyền hạn | Mô tả chức năng |
| :---: | :--- | :---: | :--- |
| `GET, POST, PUT, DELETE` | `/api/v1/admin/stages`, `/milestones`, `/quests` | `ROLE_ADMIN` | CRUD Chặng, Cột mốc và Quests. |
| `PATCH` | `/api/v1/admin/milestones/{id}/status` | `ROLE_ADMIN` | Bật/tắt hiển thị mốc (`active: true/false`). |
| `PUT` | `/api/v1/admin/milestones/{id}/gameplay-config` | `ROLE_ADMIN` | Cân bằng điểm `xpReward`, `activePointsReward`, mốc tiên quyết. |
| `GET, POST, PUT, DELETE` | `/api/v1/admin/vocabulary`, `/kanji`, `/grammar`, `/exams` | `ROLE_ADMIN` | Quản lý kho từ vựng, kanji, ngữ pháp, đề thi JLPT (kèm `/bulk` import). |
| `GET, POST` | `/api/v1/admin/milestones/{id}/whitelist` | `ROLE_ADMIN` | Trích xuất và bổ sung từ vựng vào Whitelist tri thức cho AI. |
| `GET, POST` | `/api/v1/admin/curriculum/backup`, `/restore-seed` | `ROLE_ADMIN` | Sao lưu snapshot JSON và khôi phục giáo trình chuẩn từ seed. |

### 4.5. Phân Hệ Quản Trị Học Viên & Vận Hành (Admin Users & Operations)
| Method | Endpoint | Quyền hạn | Mô tả chức năng |
| :---: | :--- | :---: | :--- |
| `GET, POST, PUT, DELETE` | `/api/v1/admin/users` | `ROLE_ADMIN` | Quản lý tài khoản người dùng. |
| `PUT` | `/api/v1/admin/users/{id}/role`, `/status` | `ROLE_ADMIN` | Chuyển đổi vai trò hoặc khóa/kích hoạt tài khoản. |
| `POST` | `/api/v1/admin/users/{id}/reset-streak`, `/adjust-points` | `ROLE_ADMIN` | Reset streak hoặc điều chỉnh Điểm Năng Động kèm lý do. |
| `GET` | `/api/v1/admin/users/{id}/learning-dossier` | `ROLE_ADMIN` | Thanh tra hồ sơ học tập: Mốc đã xong, thẻ SM-2, từ hay làm sai. |
| `GET, POST` | `/api/v1/admin/activity-logs` | `ROLE_ADMIN` | Xem và ghi nhật ký thao tác của quản trị viên. |
| `GET` | `/api/v1/admin/anti-cheat/anomalies` | `ROLE_ADMIN` | Quét tự động các tài khoản có dấu hiệu gian lận streak/điểm. |
| `GET, PUT` | `/api/v1/admin/settings` | `ROLE_ADMIN` | Bật/tắt chế độ bảo trì hệ thống và cấu hình vận hành. |

### 4.6. Phân Hệ Giám Sát AI & Phân Tích (Admin AI & Analytics APIs)
| Method | Endpoint | Quyền hạn | Mô tả chức năng |
| :---: | :--- | :---: | :--- |
| `POST` | `/api/v1/admin/ai/sandbox-test` | `ROLE_ADMIN` | Thử nghiệm Prompt AI với Whitelist và đo độ trễ Latency. |
| `GET, POST` | `/api/v1/admin/ai/audit-queue`, `/{id}/resolve` | `ROLE_ADMIN` | Duyệt (hoàn điểm) hoặc từ chối khiếu nại AI của học viên. |
| `GET` | `/api/v1/admin/ai/metrics`, `/placement-monitor` | `ROLE_ADMIN` | Báo cáo quota ngày, phân bổ độ tin cậy, phân bổ cấp độ và latency. |
| `GET, PUT` | `/api/v1/admin/ai/config` | `ROLE_ADMIN` | Đọc và cập nhật model Gemini, `dailyLimit`, timeout và system prompt. |
| `GET` | `/api/v1/admin/analytics/drop-off-funnel`, `/hardest-items` | `ROLE_ADMIN` | Phễu rơi rụng theo cột mốc và danh sách từ vựng/kanji hay sai nhất. |
| `GET` | `/api/v1/admin/analytics/hardest-items` | `ROLE_ADMIN` | Báo cáo Top Từ vựng và Kanji có tỷ lệ làm sai cao nhất. |

### 4.7. Phân Hệ Âm Thanh & Phát Âm Tiếng Nhật (TTS Proxy)
| Method | Endpoint | Quyền hạn | Mô tả chức năng |
| :---: | :--- | :---: | :--- |
| `GET` | `/api/v1/tts/ja?text=...&speaker=female\|male` | Public (Rate-limited) / Auth | Proxy phát âm tiếng Nhật (tối đa 120 ký tự), ưu tiên **VOICEVOX Engine** (`VOICEVOX_ENABLED=true`, nữ `2` 四国めたん / nam `13` 青山龍星, trả `audio/wav`). Giới hạn theo IP (40/phút ẩn danh, 120/phút đã đăng nhập); ElevenLabs chỉ gọi khi đã xác thực; fallback cuối sang Google Translate TTS (`audio/mpeg`). Cache hai tầng RAM LRU + đĩa (`tts-cache/`). |
| `GET` | `/api/v1/tts/status` | `USER/ADMIN` | Trả nhà cung cấp đang hoạt động, trạng thái VOICEVOX & speaker ID nữ/nam, cờ cấu hình ElevenLabs, số mục cache RAM/đĩa và thời gian cooldown còn lại (không bao giờ trả API key). |
| `GET/POST/PUT/DELETE` | `/api/v1/admin/lab/content[/{id}]` | `ADMIN` | CRUD 5 nhóm dữ liệu Góc luyện tập (`FALSE_FRIEND`, `READING_SAMPLE`, `RELATED_KANJI`, `ERROR_DETECT`, `PITCH_ACCENT`) lưu tại Firestore `practice_lab_items`, tách biệt hoàn toàn khỏi giáo trình gốc. |
| `GET` | `/api/v1/admin/lab/evaluations` | `ADMIN` | Trả lịch sử đánh giá Kuromoji/AI trong `practice_lab_evaluations`, tỷ lệ đạt và tổng hợp buổi luyện nói gần đây. |
| `POST` | `/api/v1/admin/lab/evaluate-preview` | `ADMIN` | Chạy thử bộ chấm lỗi sai (`ProtegeSessionService`) và tùy chọn phản biện ngắn qua Gemini (tuân thủ giới hạn quota, semaphore và timeout fallback). |
| `GET` | `/api/v1/admin/practice/sample-dialogues` | `ADMIN` | Hỗ trợ `exactMilestone=true` và `includeCurated=true` để hiển thị toàn bộ hội thoại mẫu đã lưu cùng bản mẫu gợi ý ngay trong trình sửa Quest 4 của Cột mốc. |
| `POST` | `/api/v1/notifications/{id}/read` & `/read-all` | `USER/ADMIN` | Lưu trạng thái đã đọc theo từng tài khoản vào Firestore `user_notification_reads` và trả cờ `read` trên `GET /api/v1/notifications` & `/feed`. |
