package com.kizuna.service;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Admin-managed content store for "Góc Luyện Tập Thông Minh":
 * - FALSE_FRIEND: Hán–Việt easily confused words
 * - READING_SAMPLE: Real-world horizontal Japanese text snippets (menus, signs, labels)
 * - RELATED_KANJI: Curated Kanji-to-Vocabulary link notes & priority boosts (read-only overlay; never mutates master curriculum)
 * - ERROR_DETECT: Intentional learner-mistake sentences for Protégé Effect error detection
 * - PITCH_ACCENT: Minimal-pair pitch-accent words with mora & H/L curve data
 *
 * Also persists recent evaluation results (`practice_lab_evaluations`) so Admin can inspect
 * real AI/Kuromoji evaluation outcomes across Lab exercises.
 */
@Service
public class PracticeLabContentService {

    private static final Logger logger = LoggerFactory.getLogger(PracticeLabContentService.class);
    private static final String COLLECTION = "practice_lab_items";
    private static final String EVAL_COLLECTION = "practice_lab_evaluations";
    private static final int MAX_EVAL_MEMORY = 150;

    public static final Set<String> ALLOWED_KINDS = Set.of(
            "FALSE_FRIEND",
            "READING_SAMPLE",
            "RELATED_KANJI",
            "ERROR_DETECT",
            "PITCH_ACCENT"
    );

    private final Firestore firestore;
    private final Map<String, Map<String, Object>> store = new ConcurrentHashMap<>();
    private final Deque<Map<String, Object>> evaluations = new ConcurrentLinkedDeque<>();
    private final AtomicBoolean hydratedItems = new AtomicBoolean(false);
    private final AtomicBoolean hydratedEvals = new AtomicBoolean(false);

    @Autowired
    public PracticeLabContentService(@Autowired(required = false) Firestore firestore) {
        this.firestore = firestore;
        hydrateItemsIfNeeded();
        seedMissingKinds();
    }

    private void hydrateItemsIfNeeded() {
        if (firestore == null || hydratedItems.get()) return;
        synchronized (this) {
            if (hydratedItems.get()) return;
            try {
                var docs = firestore.collection(COLLECTION).limit(300).get().get(2, TimeUnit.SECONDS).getDocuments();
                for (DocumentSnapshot doc : docs) {
                    Map<String, Object> data = doc.getData();
                    if (data != null) {
                        Map<String, Object> copy = new LinkedHashMap<>(data);
                        copy.putIfAbsent("id", doc.getId());
                        store.put(doc.getId(), copy);
                    }
                }
            } catch (Exception e) {
                logger.debug("Firestore hydration for practice_lab_items skipped: {}", e.getMessage());
            } finally {
                hydratedItems.set(true);
            }
        }
    }

    private boolean hasKind(String kind) {
        return store.values().stream()
                .anyMatch(item -> kind.equalsIgnoreCase(String.valueOf(item.getOrDefault("kind", ""))));
    }

    private void seedMissingKinds() {
        if (!hasKind("FALSE_FRIEND")) {
            seedItem("ff_01", "FALSE_FRIEND", Map.of(
                    "word", "勉強", "reading", "べんきょう", "sinoVi", "MIỄN CƯỠNG", "level", "N5",
                    "vietnameseTrap", "Cố gắng / miễn cưỡng làm", "trueMeaningVi", "Học tập (hoặc giảm giá khi mua hàng)",
                    "exampleJp", "毎日日本語を勉強しています。", "exampleVi", "Mỗi ngày tôi đều học tiếng Nhật.",
                    "tipVi", "Nghĩa trong tiếng Nhật là nỗ lực học hành, không phải miễn cưỡng."
            ));
            seedItem("ff_02", "FALSE_FRIEND", Map.of(
                    "word", "手紙", "reading", "てがみ", "sinoVi", "THỦ CHỈ", "level", "N5",
                    "vietnameseTrap", "Giấy lau tay / giấy vệ sinh", "trueMeaningVi", "Bức thư",
                    "exampleJp", "母に手紙を書きました。", "exampleVi", "Tôi đã viết thư cho mẹ.",
                    "tipVi", "Tiếng Nhật luôn dùng từ này cho bức thư gửi tay."
            ));
            seedItem("ff_03", "FALSE_FRIEND", Map.of(
                    "word", "丈夫", "reading", "じょうぶ", "sinoVi", "TRƯỢNG PHU", "level", "N5",
                    "vietnameseTrap", "Người chồng / đàn ông", "trueMeaningVi", "Bền chắc, khỏe mạnh",
                    "exampleJp", "このかばんはとても丈夫です。", "exampleVi", "Chiếc cặp này rất bền chắc.",
                    "tipVi", "Dùng để khen đồ bền hoặc sức khỏe tốt."
            ));
            seedItem("ff_04", "FALSE_FRIEND", Map.of(
                    "word", "汽車", "reading", "きしゃ", "sinoVi", "KHÍ XA", "level", "N4",
                    "vietnameseTrap", "Xe hơi / ô tô", "trueMeaningVi", "Tàu hỏa hơi nước",
                    "exampleJp", "昔、汽車で旅行しました。", "exampleVi", "Ngày xưa người ta du lịch bằng tàu hỏa.",
                    "tipVi", "Ô tô trong tiếng Nhật là 自動車 hoặc 車."
            ));
            seedItem("ff_05", "FALSE_FRIEND", Map.of(
                    "word", "新聞", "reading", "しんぶん", "sinoVi", "TÂN VĂN", "level", "N5",
                    "vietnameseTrap", "Tin tức truyền hình / bài văn mới", "trueMeaningVi", "Tờ báo",
                    "exampleJp", "朝、新聞を読みます。", "exampleVi", "Buổi sáng tôi đọc báo.",
                    "tipVi", "Tin tức TV gọi là ニュース, 新聞 là báo giấy hoặc báo mạng."
            ));
            seedItem("ff_06", "FALSE_FRIEND", Map.of(
                    "word", "大丈夫", "reading", "だいじょうぶ", "sinoVi", "ĐẠI TRƯỢNG PHU", "level", "N5",
                    "vietnameseTrap", "Người đàn ông vĩ đại", "trueMeaningVi", "Không sao đâu / ổn rồi",
                    "exampleJp", "大丈夫ですか。", "exampleVi", "Bạn có ổn không?",
                    "tipVi", "Câu hỏi thăm cực kỳ thông dụng hằng ngày."
            ));
            seedItem("ff_07", "FALSE_FRIEND", Map.of(
                    "word", "怪我", "reading", "けが", "sinoVi", "QUÁI NGÃ", "level", "N4",
                    "vietnameseTrap", "Quái vật / tôi kỳ lạ", "trueMeaningVi", "Vết thương / bị thương",
                    "exampleJp", "階段で転んで怪我をしました。", "exampleVi", "Tôi trượt ngã cầu thang và bị thương.",
                    "tipVi", "Dùng cụm 怪我をする (bị thương)."
            ));
            seedItem("ff_08", "FALSE_FRIEND", Map.of(
                    "word", "邪魔", "reading", "じゃま", "sinoVi", "TÀ MA", "level", "N4",
                    "vietnameseTrap", "Ma quỷ tà ác", "trueMeaningVi", "Làm phiền / cản trở",
                    "exampleJp", "お邪魔します。", "exampleVi", "Xin phép làm phiền (khi vào nhà người khác).",
                    "tipVi", "Câu chào lịch sự khi bước vào nhà ai đó."
            ));
            seedItem("ff_09", "FALSE_FRIEND", Map.of(
                    "word", "結構", "reading", "けっこう", "sinoVi", "KẾT CẤU", "level", "N4",
                    "vietnameseTrap", "Cấu trúc xây dựng", "trueMeaningVi", "Đủ rồi / tốt lắm / từ chối khéo",
                    "exampleJp", "もう結構です。", "exampleVi", "Cảm ơn, tôi đủ rồi.",
                    "tipVi", "Nhìn ngữ cảnh để hiểu là khen hay từ chối lịch sự."
            ));
            seedItem("ff_10", "FALSE_FRIEND", Map.of(
                    "word", "油断", "reading", "ゆだん", "sinoVi", "DU ĐOẠN", "level", "N3",
                    "vietnameseTrap", "Đoạn đường trơn dầu", "trueMeaningVi", "Chủ quan, lơ là cảnh giác",
                    "exampleJp", "最後まで油断しないでください。", "exampleVi", "Đừng chủ quan cho đến phút cuối.",
                    "tipVi", "Mẹo nhớ: lơ là nên làm đổ cả dầu."
            ));
        }

        if (!hasKind("READING_SAMPLE")) {
            seedItem("rs_menu", "READING_SAMPLE", Map.of(
                    "title", "Thực đơn quán ăn", "level", "N5",
                    "text", "本日の定食は味噌汁とご飯が付きます。大盛りは無料です。お水はセルフサービスです。"
            ));
            seedItem("rs_station", "READING_SAMPLE", Map.of(
                    "title", "Biển báo ga tàu", "level", "N5",
                    "text", "次の電車は新宿行きです。黄色い線の内側でお待ちください。出口は右側です。"
            ));
            seedItem("rs_snack", "READING_SAMPLE", Map.of(
                    "title", "Nhãn bao bì bánh", "level", "N4",
                    "text", "賞味期限は箱の裏に書いてあります。冷蔵庫に保存してください。"
            ));
            seedItem("rs_office", "READING_SAMPLE", Map.of(
                    "title", "Thông báo văn phòng", "level", "N4",
                    "text", "明日の会議は三階の会議室で行います。資料を事前に確認してください。"
            ));
        }

        if (!hasKind("RELATED_KANJI")) {
            seedItem("rk_gaku", "RELATED_KANJI", Map.of(
                    "kanji", "学", "sinoVi", "HỌC", "meaningVi", "Học tập, trường học", "level", "N5",
                    "relatedWords", List.of("学生", "学校", "大学", "留学", "科学"),
                    "relationNoteVi", "Nắm chữ 学 giúp suy đoán nhanh hầu hết từ liên quan tới trường lớp và học thuật.",
                    "priorityBoost", 25
            ));
            seedItem("rk_nichi", "RELATED_KANJI", Map.of(
                    "kanji", "日", "sinoVi", "NHẬT", "meaningVi", "Ngày, mặt trời, Nhật Bản", "level", "N5",
                    "relatedWords", List.of("日本", "毎日", "今日", "日曜日", "日記"),
                    "relationNoteVi", "Xuất hiện dày đặc trong thời gian, thứ ngày và địa danh.",
                    "priorityBoost", 20
            ));
            seedItem("rk_sei", "RELATED_KANJI", Map.of(
                    "kanji", "生", "sinoVi", "SINH", "meaningVi", "Sống, sinh ra, tươi", "level", "N5",
                    "relatedWords", List.of("先生", "学生", "生活", "誕生日", "生ビール"),
                    "relationNoteVi", "Rất nhiều cách đọc biến đổi theo từ ghép; nên học theo cụm.",
                    "priorityBoost", 22
            ));
            seedItem("rk_kou", "RELATED_KANJI", Map.of(
                    "kanji", "行", "sinoVi", "HÀNH", "meaningVi", "Đi, tổ chức, hàng", "level", "N5",
                    "relatedWords", List.of("行く", "旅行", "銀行", "飛行機", "行う"),
                    "relationNoteVi", "Liên kết trực tiếp với nhóm từ vựng di chuyển và đời sống N5–N4.",
                    "priorityBoost", 18
            ));
            seedItem("rk_shoku", "RELATED_KANJI", Map.of(
                    "kanji", "食", "sinoVi", "THỰC", "meaningVi", "Ăn uống, bữa ăn", "level", "N5",
                    "relatedWords", List.of("食べる", "食事", "食堂", "朝食", "和食"),
                    "relationNoteVi", "Từ khóa cốt lõi cho hội thoại ăn uống, quán ăn và sinh hoạt hằng ngày.",
                    "priorityBoost", 16
            ));
            seedItem("rk_go", "RELATED_KANJI", Map.of(
                    "kanji", "語", "sinoVi", "NGỮ", "meaningVi", "Ngôn ngữ, lời nói", "level", "N5",
                    "relatedWords", List.of("日本語", "英語", "ベトナム語", "敬語", "単語"),
                    "relationNoteVi", "Ghép sau tên quốc gia để tạo tên ngôn ngữ rất nhất quán.",
                    "priorityBoost", 14
            ));
        }

        if (!hasKind("ERROR_DETECT")) {
            seedItem("prt_motion_wo_01", "ERROR_DETECT", Map.of(
                    "level", "N5", "errorType", "PARTICLE_MOTION_WO",
                    "errorTypeLabel", "Nhầm trợ từ を với へ/に sau động từ di chuyển",
                    "peerName", "Minh (AI Bạn học)",
                    "contextVi", "Bạn học muốn nói: 'Ngày mai tôi đi đến Tokyo bằng tàu điện.'",
                    "buggySentenceJp", "明日電車で東京を行きます。",
                    "expectedSentenceJp", "明日電車で東京へ行きます。",
                    "expectedKeywordsVi", List.of("へ", "に", "di chuyển", "đích", "hướng", "đi"),
                    "ruleSummaryVi", "Động từ di chuyển (行く / 来る / 帰る) đi với trợ từ 「へ」 hoặc 「に」 chỉ điểm đến, không dùng 「を」."
            ));
            seedItem("prt_wa_ga_01", "ERROR_DETECT", Map.of(
                    "level", "N5", "errorType", "PARTICLE_WA_CONFUSION",
                    "errorTypeLabel", "Gõ nhầm 「わ」 thay cho trợ từ chủ đề 「は」",
                    "peerName", "Lan (AI Bạn học)",
                    "contextVi", "Bạn học muốn tự giới thiệu: 'Tôi là sinh viên Việt Nam.'",
                    "buggySentenceJp", "私わベトナム人の学生です。",
                    "expectedSentenceJp", "私はベトナム人の学生です。",
                    "expectedKeywordsVi", List.of("は", "わ", "chủ đề", "trợ từ"),
                    "ruleSummaryVi", "Khi làm trợ từ chủ đề, âm 'wa' bắt buộc viết bằng 「は」 thay vì 「わ」."
            ));
            seedItem("prt_ni_de_01", "ERROR_DETECT", Map.of(
                    "level", "N5", "errorType", "PARTICLE_NI_DE",
                    "errorTypeLabel", "Nhầm trợ từ địa điểm に (tồn tại) và で (hành động)",
                    "peerName", "Huy (AI Bạn học)",
                    "contextVi", "Bạn học muốn nói: 'Tôi học tiếng Nhật ở thư viện.'",
                    "buggySentenceJp", "図書館に日本語を勉強します。",
                    "expectedSentenceJp", "図書館で日本語を勉強します。",
                    "expectedKeywordsVi", List.of("で", "に", "hành động", "địa điểm", "nơi"),
                    "ruleSummaryVi", "Dùng 「で」 để chỉ nơi diễn ra hành động (勉強する, 読む, 食べる); 「に」 dùng cho tồn tại (いる/ある) hoặc đích đến."
            ));
            seedItem("prt_false_friend_01", "ERROR_DETECT", Map.of(
                    "level", "N4", "errorType", "FALSE_FRIEND",
                    "errorTypeLabel", "Bẫy từ Hán–Việt sai nghĩa (勉強 / 手紙)",
                    "peerName", "Trang (AI Bạn học)",
                    "contextVi", "Bạn học muốn nói: 'Hôm qua tôi đã viết thư cho mẹ.' (lại gõ sai từ 'thư')",
                    "buggySentenceJp", "昨日母に紙を書きました。",
                    "expectedSentenceJp", "昨日母に手紙を書きました。",
                    "expectedKeywordsVi", List.of("手紙", "thư", "giấy", "紙", "hán"),
                    "ruleSummaryVi", "「紙」(chỉ/giấy) chỉ tờ giấy; 'bức thư' phải là 「手紙」(thủ chỉ), không phải nghĩa đen."
            ));
            seedItem("prt_polite_01", "ERROR_DETECT", Map.of(
                    "level", "N4", "errorType", "POLITENESS",
                    "errorTypeLabel", "Dùng thể ngắn thân mật khi nói với giáo viên",
                    "peerName", "An (AI Bạn học)",
                    "contextVi", "Bạn học đang báo cáo lịch sự với thầy giáo: 'Tôi đã đọc cuốn sách này rồi.'",
                    "buggySentenceJp", "先生、この本を読んだ。",
                    "expectedSentenceJp", "先生、この本を読みました。",
                    "expectedKeywordsVi", List.of("ました", "lịch sự", "です", "ます", "thầy", "giáo viên"),
                    "ruleSummaryVi", "Khi giao tiếp với người trên/giáo viên nên chia đuôi lịch sự 「〜ました」 thay vì thể ngắn 「〜た」."
            ));
            seedItem("prt_dup_particle_01", "ERROR_DETECT", Map.of(
                    "level", "N5", "errorType", "PARTICLE_DUPLICATE",
                    "errorTypeLabel", "Lặp trợ từ liên tiếp do sửa câu vội",
                    "peerName", "Khoa (AI Bạn học)",
                    "contextVi", "Bạn học muốn nói: 'Mỗi sáng tôi đều uống cà phê ở quán.'",
                    "buggySentenceJp", "毎朝カフェででコーヒーを飲みます。",
                    "expectedSentenceJp", "毎朝カフェでコーヒーを飲みます。",
                    "expectedKeywordsVi", List.of("で", "lặp", "dư", "thừa", "một"),
                    "ruleSummaryVi", "Trong câu bị lặp trợ từ 「でで」; chỉ cần giữ một trợ từ 「で」 sau danh từ chỉ địa điểm."
            ));
        }

        if (!hasKind("PITCH_ACCENT")) {
            seedItem("obasan", "PITCH_ACCENT", Map.ofEntries(
                    Map.entry("word", "おばさん"), Map.entry("reading", "o-ba-sa-n"), Map.entry("level", "N5"),
                    Map.entry("meaningVi", "Cô / bác gái"), Map.entry("contrastWord", "おばあさん"),
                    Map.entry("contrastMeaningVi", "Bà (trường âm あ)"),
                    Map.entry("morae", List.of("お", "ば", "さ", "ん")),
                    Map.entry("pattern", List.of(0, 1, 1, 1)),
                    Map.entry("patternLabel", "L-H-H-H (Heiban)"),
                    Map.entry("targetCurve", List.of(-2.0, 2.5, 2.3, 2.1)),
                    Map.entry("vietnameseTrapVi", "Người Việt hay nhấn ngắn/dài giống nhau hoặc kéo dấu huyền ở âm cuối; chú ý giữ bằng cao từ mora thứ 2.")
            ));
            seedItem("obaasan", "PITCH_ACCENT", Map.ofEntries(
                    Map.entry("word", "おばあさん"), Map.entry("reading", "o-ba-a-sa-n"), Map.entry("level", "N5"),
                    Map.entry("meaningVi", "Bà cụ"), Map.entry("contrastWord", "おばさん"),
                    Map.entry("contrastMeaningVi", "Cô / bác gái (âm ngắn)"),
                    Map.entry("morae", List.of("お", "ば", "あ", "さ", "ん")),
                    Map.entry("pattern", List.of(0, 1, 0, 0, 0)),
                    Map.entry("patternLabel", "L-H-L-L-L (Nakadaka)"),
                    Map.entry("targetCurve", List.of(-2.2, 3.2, -0.5, -1.8, -2.1)),
                    Map.entry("vietnameseTrapVi", "Phải kéo trường âm 「ばあ」 gấp đôi độ dài của 「ば」 và hạ cao độ ngay sau 「ば」.")
            ));
            seedItem("ame_rain", "PITCH_ACCENT", Map.ofEntries(
                    Map.entry("word", "雨 (あめ)"), Map.entry("reading", "a-me"), Map.entry("level", "N5"),
                    Map.entry("meaningVi", "Cơn mưa"), Map.entry("contrastWord", "飴 (あめ)"),
                    Map.entry("contrastMeaningVi", "Viên kẹo (L-H)"),
                    Map.entry("morae", List.of("あ", "め")),
                    Map.entry("pattern", List.of(1, 0)),
                    Map.entry("patternLabel", "H-L (Atamadaka)"),
                    Map.entry("targetCurve", List.of(3.0, -2.2)),
                    Map.entry("vietnameseTrapVi", "Đừng thêm thanh sắc/huyền gắt kiểu tiếng Việt; chỉ nâng nhẹ 「あ」 rồi thả rơi mượt xuống 「め」.")
            ));
            seedItem("ame_candy", "PITCH_ACCENT", Map.ofEntries(
                    Map.entry("word", "飴 (あめ)"), Map.entry("reading", "a-me"), Map.entry("level", "N5"),
                    Map.entry("meaningVi", "Viên kẹo"), Map.entry("contrastWord", "雨 (あめ)"),
                    Map.entry("contrastMeaningVi", "Cơn mưa (H-L)"),
                    Map.entry("morae", List.of("あ", "め")),
                    Map.entry("pattern", List.of(0, 1)),
                    Map.entry("patternLabel", "L-H (Heiban)"),
                    Map.entry("targetCurve", List.of(-2.0, 2.8)),
                    Map.entry("vietnameseTrapVi", "Mở thấp ở 「あ」, nâng vừa ở 「め」 và không hạ xuống quá thấp ở trợ từ phía sau (あめが).")
            ));
            seedItem("hashi_chop", "PITCH_ACCENT", Map.ofEntries(
                    Map.entry("word", "箸 (はし)"), Map.entry("reading", "ha-shi"), Map.entry("level", "N5"),
                    Map.entry("meaningVi", "Đôi đũa"), Map.entry("contrastWord", "橋 (はし)"),
                    Map.entry("contrastMeaningVi", "Cây cầu (L-H↓)"),
                    Map.entry("morae", List.of("は", "し")),
                    Map.entry("pattern", List.of(1, 0)),
                    Map.entry("patternLabel", "H-L (Atamadaka)"),
                    Map.entry("targetCurve", List.of(3.1, -2.0)),
                    Map.entry("vietnameseTrapVi", "Nhấn cao ngay từ 「は」 rồi hạ xuống ở 「し」. Tránh nhầm với cây cầu (L-H).")
            ));
            seedItem("hashi_bridge", "PITCH_ACCENT", Map.ofEntries(
                    Map.entry("word", "橋 (はし)"), Map.entry("reading", "ha-shi"), Map.entry("level", "N5"),
                    Map.entry("meaningVi", "Cây cầu"), Map.entry("contrastWord", "箸 (はし)"),
                    Map.entry("contrastMeaningVi", "Đôi đũa (H-L)"),
                    Map.entry("morae", List.of("は", "し")),
                    Map.entry("pattern", List.of(0, 1)),
                    Map.entry("patternLabel", "L-H (Odaka)"),
                    Map.entry("targetCurve", List.of(-2.1, 2.9)),
                    Map.entry("vietnameseTrapVi", "Cao lên ở 「し」 nhưng khi đi kèm trợ từ 「が」 thì hạ xuống ngay (はし↑が↓).")
            ));
            seedItem("kite", "PITCH_ACCENT", Map.ofEntries(
                    Map.entry("word", "きて"), Map.entry("reading", "ki-te"), Map.entry("level", "N5"),
                    Map.entry("meaningVi", "Hãy đến (来て)"), Map.entry("contrastWord", "きって"),
                    Map.entry("contrastMeaningVi", "Tem thư / cắt (âm ngắt っ)"),
                    Map.entry("morae", List.of("き", "て")),
                    Map.entry("pattern", List.of(1, 0)),
                    Map.entry("patternLabel", "H-L"),
                    Map.entry("targetCurve", List.of(2.8, -1.8)),
                    Map.entry("vietnameseTrapVi", "Nói liền mạch 2 nhịp đều nhau, không khựng nghỉ giữa 「き」 và 「て」.")
            ));
            seedItem("kitte", "PITCH_ACCENT", Map.ofEntries(
                    Map.entry("word", "きって"), Map.entry("reading", "ki-[っ]-te"), Map.entry("level", "N5"),
                    Map.entry("meaningVi", "Tem thư / hãy cắt (切手)"), Map.entry("contrastWord", "きて"),
                    Map.entry("contrastMeaningVi", "Hãy đến (không có っ)"),
                    Map.entry("morae", List.of("き", "っ", "て")),
                    Map.entry("pattern", List.of(0, 0, 1)),
                    Map.entry("patternLabel", "L-L-H (Odaka)"),
                    Map.entry("targetCurve", List.of(-1.8, -1.5, 2.5)),
                    Map.entry("vietnameseTrapVi", "Âm ngắt 「っ」 phải giữ lặng đủ 1 nhịp đầy rồi mới bật 「て」 cao rõ.")
            ));
        }
    }

    private void seedItem(String id, String kind, Map<String, Object> fields) {
        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("id", id);
        doc.put("kind", kind);
        doc.putAll(fields);
        doc.put("updatedAt", System.currentTimeMillis());
        store.put(id, doc);
    }

    public List<Map<String, Object>> listByKind(String kind) {
        hydrateItemsIfNeeded();
        String norm = kind == null ? "" : kind.trim().toUpperCase(Locale.ROOT);
        return store.values().stream()
                .filter(item -> norm.isEmpty() || norm.equals(String.valueOf(item.getOrDefault("kind", "")).toUpperCase(Locale.ROOT)))
                .sorted(Comparator.comparing(item -> String.valueOf(item.getOrDefault("id", ""))))
                .toList();
    }

    public Map<String, Object> saveItem(String existingId, Map<String, Object> payload, String adminUser) {
        String kind = String.valueOf(payload.getOrDefault("kind", "")).trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_KINDS.contains(kind)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Loại nội dung phải thuộc: FALSE_FRIEND, READING_SAMPLE, RELATED_KANJI, ERROR_DETECT, PITCH_ACCENT."
            );
        }
        validateKindPayload(kind, payload);

        String id = (existingId != null && !existingId.isBlank())
                ? existingId.trim()
                : ("lab_" + kind.toLowerCase(Locale.ROOT) + "_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 4));

        Map<String, Object> doc = new LinkedHashMap<>(payload);
        doc.put("id", id);
        doc.put("kind", kind);
        doc.put("updatedBy", adminUser);
        doc.put("updatedAt", System.currentTimeMillis());
        store.put(id, doc);

        if (firestore != null) {
            try {
                firestore.collection(COLLECTION).document(id).set(doc);
            } catch (Exception e) {
                logger.debug("Firestore persist for practice_lab_items skipped: {}", e.getMessage());
            }
        }
        return doc;
    }

    private void validateKindPayload(String kind, Map<String, Object> p) {
        switch (kind) {
            case "FALSE_FRIEND" -> {
                requireText(p, "word", "Từ tiếng Nhật");
                requireText(p, "trueMeaningVi", "Nghĩa đúng tiếng Nhật");
            }
            case "READING_SAMPLE" -> {
                requireText(p, "title", "Tiêu đề mẫu đọc");
                requireText(p, "text", "Văn bản tiếng Nhật mẫu");
            }
            case "RELATED_KANJI" -> {
                requireText(p, "kanji", "Chữ Kanji");
                requireText(p, "meaningVi", "Nghĩa tiếng Việt");
            }
            case "ERROR_DETECT" -> {
                requireText(p, "buggySentenceJp", "Câu tiếng Nhật có lỗi");
                requireText(p, "expectedSentenceJp", "Câu sửa đúng");
                requireText(p, "errorType", "Loại lỗi");
            }
            case "PITCH_ACCENT" -> {
                requireText(p, "word", "Từ vựng luyện nhấn giọng");
                requireText(p, "meaningVi", "Nghĩa tiếng Việt");
                Object morae = p.get("morae");
                Object pattern = p.get("pattern");
                if (!(morae instanceof List<?> mList) || mList.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập danh sách mora (âm tiết).");
                }
                if (!(pattern instanceof List<?> ptList) || ptList.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập mẫu cao độ H/L (0 hoặc 1).");
                }
            }
            default -> {
            }
        }
    }

    private void requireText(Map<String, Object> p, String key, String label) {
        Object val = p.get(key);
        if (val == null || String.valueOf(val).trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu trường bắt buộc: " + label + ".");
        }
    }

    public void deleteItem(String id) {
        if (store.remove(id) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy mục nội dung.");
        }
        if (firestore != null) {
            try {
                firestore.collection(COLLECTION).document(id).delete();
            } catch (Exception e) {
                logger.debug("Firestore delete for practice_lab_items skipped: {}", e.getMessage());
            }
        }
    }

    // ---- Lab AI / Auditor Evaluation Log ----

    private void hydrateEvaluationsIfNeeded() {
        if (firestore == null || hydratedEvals.get()) return;
        synchronized (evaluations) {
            if (hydratedEvals.get()) return;
            try {
                var docs = firestore.collection(EVAL_COLLECTION).limit(MAX_EVAL_MEMORY).get().get(2, TimeUnit.SECONDS).getDocuments();
                List<Map<String, Object>> loaded = new ArrayList<>();
                for (DocumentSnapshot doc : docs) {
                    Map<String, Object> data = doc.getData();
                    if (data != null) {
                        Map<String, Object> copy = new LinkedHashMap<>(data);
                        copy.putIfAbsent("id", doc.getId());
                        loaded.add(copy);
                    }
                }
                loaded.sort((a, b) -> Long.compare(toLong(b.get("createdAtMs")), toLong(a.get("createdAtMs"))));
                evaluations.clear();
                evaluations.addAll(loaded);
            } catch (Exception e) {
                logger.debug("Firestore hydration for practice_lab_evaluations skipped: {}", e.getMessage());
            } finally {
                hydratedEvals.set(true);
            }
        }
    }

    public Map<String, Object> recordEvaluation(Map<String, Object> entry) {
        hydrateEvaluationsIfNeeded();
        long nowMs = System.currentTimeMillis();
        String id = "ev_" + nowMs + "_" + UUID.randomUUID().toString().substring(0, 6);
        Map<String, Object> doc = new LinkedHashMap<>(entry);
        doc.put("id", id);
        doc.put("createdAtMs", nowMs);
        doc.put("createdAt", Instant.ofEpochMilli(nowMs).toString());

        evaluations.addFirst(doc);
        while (evaluations.size() > MAX_EVAL_MEMORY) {
            evaluations.removeLast();
        }
        if (firestore != null) {
            try {
                firestore.collection(EVAL_COLLECTION).document(id).set(doc);
            } catch (Exception e) {
                logger.debug("Firestore persist for practice_lab_evaluations skipped: {}", e.getMessage());
            }
        }
        return doc;
    }

    public List<Map<String, Object>> listEvaluations(String category, int limit) {
        hydrateEvaluationsIfNeeded();
        String cat = category == null ? "" : category.trim().toUpperCase(Locale.ROOT);
        int clamped = Math.max(1, Math.min(MAX_EVAL_MEMORY, limit));
        return evaluations.stream()
                .filter(e -> cat.isEmpty() || "ALL".equals(cat)
                        || cat.equalsIgnoreCase(String.valueOf(e.getOrDefault("category", ""))))
                .limit(clamped)
                .toList();
    }

    public Map<String, Object> buildEvaluationSummary() {
        hydrateEvaluationsIfNeeded();
        int total = evaluations.size();
        long passed = evaluations.stream().filter(e -> Boolean.TRUE.equals(e.get("passed"))).count();
        double avgScore = total == 0 ? 0.0 : evaluations.stream()
                .mapToDouble(e -> toDouble(e.get("score")))
                .average()
                .orElse(0.0);
        Map<String, Long> byEngine = new LinkedHashMap<>();
        for (Map<String, Object> e : evaluations) {
            String eng = String.valueOf(e.getOrDefault("engine", "LOCAL"));
            byEngine.put(eng, byEngine.getOrDefault(eng, 0L) + 1L);
        }
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalEvaluations", total);
        summary.put("passedCount", passed);
        summary.put("passRatePct", total == 0 ? 0 : Math.round((passed * 100.0) / total));
        summary.put("avgScore", Math.round(avgScore * 10.0) / 10.0);
        summary.put("byEngine", byEngine);
        return summary;
    }

    private long toLong(Object v) {
        if (v instanceof Number n) return n.longValue();
        try { return Long.parseLong(String.valueOf(v)); } catch (Exception e) { return 0L; }
    }

    private double toDouble(Object v) {
        if (v instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(String.valueOf(v)); } catch (Exception e) { return 0.0; }
    }
}
