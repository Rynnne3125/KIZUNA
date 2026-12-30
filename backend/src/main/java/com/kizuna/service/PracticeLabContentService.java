package com.kizuna.service;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * Admin-managed content store for "Góc Luyện Tập Thông Minh":
 * - FALSE_FRIEND: Hán–Việt easily confused words
 * - ERROR_DETECT: Sentences containing intentional common learner mistakes
 * - READING_SAMPLE: Real-world horizontal Japanese text snippets (menus, signs, labels)
 * - PRONUNCIATION: Minimal-pair pronunciation words (pitch/length/geminate)
 *
 * Pre-seeded cleanly in RAM on boot and synced non-fatally to Firestore `practice_lab_items`.
 */
@Service
public class PracticeLabContentService {

    private static final Logger logger = LoggerFactory.getLogger(PracticeLabContentService.class);
    private static final String COLLECTION = "practice_lab_items";

    private final Firestore firestore;
    private final Map<String, Map<String, Object>> store = new ConcurrentHashMap<>();

    @Autowired
    public PracticeLabContentService(@Autowired(required = false) Firestore firestore) {
        this.firestore = firestore;
        syncFromFirestore();
        seedDefaultsIfEmpty();
    }

    private void seedDefaultsIfEmpty() {
        if (!store.isEmpty()) return;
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

    private void seedItem(String id, String kind, Map<String, Object> fields) {
        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("id", id);
        doc.put("kind", kind);
        doc.putAll(fields);
        doc.put("updatedAt", System.currentTimeMillis());
        store.put(id, doc);
    }

    public List<Map<String, Object>> listByKind(String kind) {
        syncFromFirestore();
        String norm = kind == null ? "" : kind.trim().toUpperCase(Locale.ROOT);
        return store.values().stream()
                .filter(item -> norm.isEmpty() || norm.equals(String.valueOf(item.getOrDefault("kind", "")).toUpperCase(Locale.ROOT)))
                .sorted(Comparator.comparing(item -> String.valueOf(item.getOrDefault("id", ""))))
                .toList();
    }

    public Map<String, Object> saveItem(String existingId, Map<String, Object> payload, String adminUser) {
        String kind = String.valueOf(payload.getOrDefault("kind", "")).trim().toUpperCase(Locale.ROOT);
        if (!Set.of("FALSE_FRIEND", "READING_SAMPLE").contains(kind)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loại nội dung phải là FALSE_FRIEND hoặc READING_SAMPLE.");
        }
        String id = (existingId != null && !existingId.isBlank())
                ? existingId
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

    private void syncFromFirestore() {
        if (firestore == null) return;
        try {
            var docs = firestore.collection(COLLECTION).limit(100).get().get(2, TimeUnit.SECONDS).getDocuments();
            for (DocumentSnapshot doc : docs) {
                Map<String, Object> data = doc.getData();
                if (data != null) {
                    Map<String, Object> copy = new LinkedHashMap<>(data);
                    copy.putIfAbsent("id", doc.getId());
                    store.putIfAbsent(doc.getId(), copy);
                }
            }
        } catch (Exception e) {
            logger.debug("Firestore sync for practice_lab_items skipped: {}", e.getMessage());
        }
    }
}
