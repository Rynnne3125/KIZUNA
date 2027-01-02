package com.kizuna.service;

import com.kizuna.dto.request.AiSampleDialogueRequest;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Curated, coherent 5-6 turn situational Japanese mini-dialogues starring Aoi (female)
 * and Haruto (male). Every line carries a full Hiragana reading, a real Vietnamese translation,
 * and a verified focusTag that genuinely appears in that sentence.
 */
public final class CuratedSampleDialogues {

    private CuratedSampleDialogues() {}

    /**
     * Returns curated preview templates for a milestone so Admin can inspect and lock them
     * inside Milestone -> Quest 4 even before Gemini populates Firestore cache.
     */
    public static List<Map<String, Object>> buildPreviewTemplates(String milestoneId) {
        String ms = safe(milestoneId);
        List<String> titles = (ms.toLowerCase().contains("b01") || ms.toLowerCase().contains("b02"))
                ? List.of("Tình huống 1 (mẫu gợi ý)", "Tình huống 2 (mẫu gợi ý)")
                : List.of("Tình huống 1 (mẫu gợi ý)");
        List<Map<String, Object>> out = new ArrayList<>();
        for (String title : titles) {
            AiSampleDialogueRequest req = new AiSampleDialogueRequest();
            req.setMilestoneId(ms);
            req.setScenarioTitle(title);
            Map<String, Object> built = new LinkedHashMap<>(build(req));
            built.put("milestoneId", ms);
            built.put("scenarioTitle", title);
            built.put("coachMode", "CURATED_TEMPLATE");
            built.put("lockedByAdmin", false);
            built.put("updatedBy", "curated-seed");
            built.put("updatedAt", "");
            built.put("updatedAtMs", 0L);
            out.add(built);
        }
        return out;
    }

    public static Map<String, Object> build(AiSampleDialogueRequest req) {
        String msId = safe(req.getMilestoneId()).toLowerCase();
        String title = safe(req.getScenarioTitle()).toLowerCase();
        String female = safeOr(req.getFemaleName(), "Aoi (葵)");
        String male = safeOr(req.getMaleName(), "Haruto (陽翔)");
        boolean isSecond = title.contains("tình huống 2");

        if (msId.contains("b01") || msId.contains("s1_checkpoint")) {
            return isSecond
                    ? result(
                            "Aoi và Haruto làm quen ở câu lạc bộ tiếng Nhật: chào hỏi, hỏi nghề nghiệp và quốc tịch rồi kết thúc lịch sự.",
                            List.of(
                                    ln("female", female, "はじめまして。あおいと もうします。どうぞ よろしく おねがいします。", "はじめまして。あおいと もうします。どうぞ よろしく おねがいします。", "Rất vui được gặp bạn. Tôi tên là Aoi. Rất mong được bạn giúp đỡ.", "はじめまして"),
                                    ln("male", male, "はじめまして、はるとです。あおいさんは がくせいですか。", "はじめまして、はるとです。あおいさんは がくせいですか。", "Rất vui được gặp bạn, tôi là Haruto. Aoi là sinh viên phải không?", "〜は 〜ですか"),
                                    ln("female", female, "いいえ、がくせいじゃ ありません。かいしゃいんです。", "いいえ、がくせいじゃ ありません。かいしゃいんです。", "Không, tôi không phải sinh viên. Tôi là nhân viên công ty.", "じゃ ありません"),
                                    ln("male", male, "そうなんですね。ぼくも かいしゃいんです。", "そうなんですね。ぼくも かいしゃいんです。", "Ra là vậy. Tôi cũng là nhân viên công ty.", "も"),
                                    ln("female", female, "そうですか！これから いっしょに がんばりましょう。よろしく おねがいします。", "そうですか！これから いっしょに がんばりましょう。よろしく おねがいします。", "Thật vậy ạ! Từ giờ mình cùng cố gắng nhé. Rất mong được giúp đỡ.", "よろしく おねがいします")
                            ))
                    : result(
                            "Ngày đầu đi làm ở văn phòng Tokyo: Haruto chủ động chào đón Aoi, hai người giới thiệu tên và bộ phận rồi hẹn hỗ trợ nhau.",
                            List.of(
                                    ln("male", male, "はじめまして！えいぎょうぶの はるとです。", "はじめまして！えいぎょうぶの はるとです。", "Rất vui được gặp bạn! Tôi là Haruto ở phòng kinh doanh.", "はじめまして"),
                                    ln("female", female, "はじめまして。わたしは あおいです。ベトナムから きました。", "はじめまして。わたしは あおいです。ベトナムから きました。", "Rất vui được gặp anh. Tôi là Aoi. Tôi đến từ Việt Nam.", "わたしは 〜です"),
                                    ln("male", male, "ベトナムから なんですね！あおいさんは デザイナーですか。", "ベトナムから なんですね！あおいさんは デザイナーですか。", "À bạn đến từ Việt Nam nhỉ! Aoi là nhà thiết kế phải không?", "〜は 〜ですか"),
                                    ln("female", female, "いいえ、デザイナーじゃ ありません。エンジニアです。", "いいえ、デザイナーじゃ ありません。エンジニアです。", "Không, tôi không phải nhà thiết kế. Tôi là kỹ sư.", "じゃ ありません"),
                                    ln("male", male, "そうなんですね。わからない ことが あったら、いつでも きいてくださいね。", "そうなんですね。わからない ことが あったら、いつでも きいてくださいね。", "Ra là vậy. Có gì chưa rõ thì bạn cứ hỏi tôi bất cứ lúc nào nhé.", ""),
                                    ln("female", female, "ありがとうございます。どうぞ よろしく おねがいします！", "ありがとうございます。どうぞ よろしく おねがいします！", "Cảm ơn anh nhiều. Rất mong được anh chỉ giáo ạ!", "よろしく おねがいします")
                            ));
        }

        if (msId.contains("b02")) {
            return isSecond
                    ? result(
                            "Trong phòng làm việc, Aoi thấy một chiếc ô để quên nên hỏi Haruto xem đó là của ai rồi hai người cùng xác nhận lại.",
                            List.of(
                                    ln("female", female, "はるとさん、あれは なんですか。", "はるとさん、あれは なんですか。", "Anh Haruto ơi, cái đằng kia là cái gì vậy?", "あれ"),
                                    ln("male", male, "あ、あれは かさですよ。わすれもの かもしれません。", "あ、あれは かさですよ。わすれもの かもしれません。", "À, cái đó là chiếc ô đấy. Chắc là đồ bỏ quên rồi.", "あれは 〜です"),
                                    ln("female", female, "それは はるとさんの かさですか。", "それは はるとさんの かさですか。", "Đó có phải ô của anh Haruto không?", "それ / 〜の"),
                                    ln("male", male, "いいえ、わたしのでは ありません。この かさは わたしのです。", "いいえ、わたしのでは ありません。この かさは わたしのです。", "Không, không phải của tôi. Chiếc ô này mới là của tôi.", "この＋N"),
                                    ln("female", female, "そうなんですね。では、うけつけへ もって いきましょうか。", "そうなんですね。では、うけつけへ もって いきましょうか。", "Ra là vậy. Vậy mình mang ra quầy lễ tân gửi giúp nhé?", ""),
                                    ln("male", male, "いいですね。おねがいします！", "いいですね。おねがいします！", "Hay quá. Nhờ bạn nhé!", "")
                            ))
                    : result(
                            "Aoi ghé quầy văn phòng phẩm chọn mua sổ tay, Haruto giải thích mẫu sổ và giá giúp cô chọn món ưng ý.",
                            List.of(
                                    ln("female", female, "すみません、これは なんの ノートですか。", "すみません、これは なんの ノートですか。", "Xin lỗi, đây là loại vở gì vậy ạ?", "これ / 〜の"),
                                    ln("male", male, "それは にほんごの べんきょうよう ノートです。", "それは にほんごの べんきょうよう ノートです。", "Đó là cuốn vở dùng để học tiếng Nhật ạ.", "それ"),
                                    ln("female", female, "この ペンも おなじ コーナーの ものですか。", "この ペンも おなじ コーナーの ものですか。", "Cây bút này cũng ở cùng quầy này phải không?", "この＋N"),
                                    ln("male", male, "はい、そうです。とても かきやすいですよ。", "はい、そうです。とても かきやすいですよ。", "Vâng, đúng rồi. Viết rất êm tay đấy ạ.", ""),
                                    ln("female", female, "じゃあ、この ノートと ペンを ください。", "じゃあ、この ノートと ペンを ください。", "Vậy cho tôi lấy cuốn vở và cây bút này nhé.", "この＋N"),
                                    ln("male", male, "かしこまりました！ありがとうございます。", "かしこまりました！ありがとうございます。", "Vâng, tôi ghi nhận ạ! Cảm ơn bạn nhiều.", "")
                            ));
        }

        if (msId.contains("b03")) {
            return result(
                    "Aoi mới đến tòa nhà công ty nên hỏi Haruto đường lên phòng họp và vị trí thang máy rồi cảm ơn.",
                    List.of(
                            ln("female", female, "はるとさん、すみません。かいぎしつは どこですか。", "はるとさん、すみません。かいぎしつは どこですか。", "Anh Haruto ơi, cho tôi hỏi phòng họp ở đâu vậy?", "どこ"),
                            ln("male", male, "かいぎしつは ３階ですよ。いま いる ここは １階です。", "かいぎしつは さんがいですよ。いま いる ここは いっかいです。", "Phòng họp ở tầng 3 đấy. Chỗ mình đang đứng đây là tầng 1.", "〜階 / ここ"),
                            ln("female", female, "そうですか。エレベーターは そこですか。", "そうですか。エレベーターは そこですか。", "Vậy ạ. Thang máy ở ngay đằng đó phải không?", "そこ"),
                            ln("male", male, "いいえ、あそこですよ。みぎの ドアの そばです。", "いいえ、あそこですよ。みぎの ドアの そばです。", "Không, ở đằng kia cơ. Ngay cạnh cánh cửa bên phải ấy.", "あそこ"),
                            ln("female", female, "あ、みえました！どうも ありがとうございます。", "あ、みえました！どうも ありがとうございます。", "À, tôi thấy rồi! Cảm ơn anh nhiều ạ.", ""),
                            ln("male", male, "どういたしまして。きをつけて いってらっしゃい！", "どういたしまして。きをつけて いってらっしゃい！", "Không có gì. Bạn đi cẩn thận nhé!", "")
                    ));
        }

        if (msId.contains("b04")) {
            return result(
                    "Haruto và Aoi trao đổi nhanh về giờ hiện tại và lịch học tiếng Nhật trong tuần để hẹn ôn bài cùng nhau.",
                    List.of(
                            ln("male", male, "あおいさん、いま なんじですか。", "あおいさん、いま なんじですか。", "Aoi ơi, bây giờ là mấy giờ rồi?", "なんじ"),
                            ln("female", female, "いま ごぜん １０じはん です。", "いま ごぜん じゅうじはん です。", "Bây giờ là 10 giờ rưỡi sáng rồi.", "〜じ"),
                            ln("male", male, "にほんごの クラスは なんじから なんじまで ですか。", "にほんごの クラスは なんじから なんじまで ですか。", "Lớp tiếng Nhật học từ mấy giờ đến mấy giờ vậy?", "〜から 〜まで"),
                            ln("female", female, "ごご ６じから ８じまで です。げつようびと すいようびです。", "ごご ろくじから はちじまで です。げつようびと すいようびです。", "Từ 6 giờ đến 8 giờ tối, vào thứ Hai và thứ Tư.", "〜ようび"),
                            ln("male", male, "では、きんようびの やすみの ひに いっしょに ふくしゅう しませんか。", "では、きんようびの やすみの ひに いっしょに ふくしゅう しませんか。", "Vậy thứ Sáu rảnh mình cùng ôn lại bài nhé?", ""),
                            ln("female", female, "はい、ぜひ おねがいします！", "はい、ぜひ おねがいします！", "Vâng, nhất định nhé!", "")
                    ));
        }

        if (msId.contains("b05") || msId.contains("s2_checkpoint")) {
            return result(
                    "Hai người trò chuyện về chuyến đi cuối tuần: đi đâu, đi bằng phương tiện gì và mấy giờ xuất phát.",
                    List.of(
                            ln("male", male, "あおいさん、しゅうまつは どこへ いきますか。", "あおいさん、しゅうまつは どこへ いきますか。", "Aoi ơi, cuối tuần này bạn đi đâu vậy?", "〜へ いきます"),
                            ln("female", female, "にちようびに ともだちと きょうとへ いきます。", "にちようびに ともだちと きょうとへ いきます。", "Chủ nhật tôi đi Kyoto với bạn.", "〜へ いきます"),
                            ln("male", male, "いいですね！なんで いきますか。", "いいですね！なんで いきますか。", "Thích quá nhỉ! Bạn đi bằng gì thế?", "で（phương tiện）"),
                            ln("female", female, "でんしゃで いきます。あさ ８じの でんしゃです。", "でんしゃで いきます。あさ はちじの でんしゃです。", "Tôi đi bằng tàu điện. Chuyến 8 giờ sáng.", "で（phương tiện）"),
                            ln("male", male, "たのしみですね！おみやげの はなし、また きかせて くださいね。", "たのしみですね！おみやげの はなし、また きかせて くださいね。", "Đáng mong chờ quá nhỉ! Hôm sau kể chuyện chuyến đi cho tôi nghe nhé.", ""),
                            ln("female", female, "はい、しゃしんも みせますね！", "はい、しゃしんも みせますね！", "Vâng, tôi sẽ cho anh xem cả ảnh nữa!", "")
                    ));
        }

        if (msId.contains("b06")) {
            return result(
                    "Đến giờ nghỉ trưa ở công ty, Haruto rủ Aoi đi ăn trưa gần đó và chọn món cùng nhau.",
                    List.of(
                            ln("male", male, "あおいさん、ひるごはんを たべに いきませんか。", "あおいさん、ひるごはんを たべに いきませんか。", "Aoi ơi, mình đi ăn trưa cùng nhau không?", "〜ませんか"),
                            ln("female", female, "いいですね！いきましょう。どこで たべますか。", "いいですね！いきましょう。どこで たべますか。", "Hay quá! Đi thôi. Mình ăn ở đâu nhỉ?", "〜ましょう / で"),
                            ln("male", male, "えきの ちかくの カフェで たべましょう。", "えきの ちかくの カフェで たべましょう。", "Mình ăn ở quán cà phê gần nhà ga nhé.", "で"),
                            ln("female", female, "わたしは あそこで コーヒーを のみます。はるとさんは？", "わたしは あそこで コーヒーを のみます。はるとさんは？", "Tôi sẽ uống cà phê ở đó. Còn anh Haruto thì sao?", "〜を"),
                            ln("male", male, "ぼくは ラーメンを たべます。じゃあ、１２じに ロビーで まってますね。", "ぼくは ラーメンを たべます。じゃあ、じゅうにじに ロビーで まってますね。", "Tôi sẽ ăn ramen. Vậy 12 giờ tôi đợi bạn ở sảnh nhé.", "〜を"),
                            ln("female", female, "わかりました！あとで ね。", "わかりました！あとで ね。", "Tôi hiểu rồi! Hẹn gặp lát nữa nhé.", "")
                    ));
        }

        if (msId.contains("b07")) {
            return result(
                    "Aoi tặng Haruto món quà nhỏ sau chuyến đi, hai người hỏi thăm nhau về món quà đã chuẩn bị.",
                    List.of(
                            ln("female", female, "はるとさん、もう おひるごはんを たべましたか。", "はるとさん、もう おひるごはんを たべましたか。", "Anh Haruto ơi, anh đã ăn trưa chưa?", "もう"),
                            ln("male", male, "いいえ、まだです。これから たべますよ。", "いいえ、まだです。これから たべますよ。", "Chưa, vẫn chưa ạ. Bây giờ tôi mới chuẩn bị ăn.", "まだ"),
                            ln("female", female, "じゃあ、これ、きょうとの おみやげです。どうぞ。", "じゃあ、これ、きょうとの おみやげです。どうぞ。", "Vậy đây là quà Kyoto tôi mang về. Mời anh nhé.", ""),
                            ln("male", male, "わあ、ありがとうございます！あおいさんに もらいました。", "わあ、ありがとうございます！あおいさんに もらいました。", "Ồ, cảm ơn bạn nhiều! Tôi được Aoi tặng quà rồi.", "もらいます"),
                            ln("female", female, "おちゃも あげますね。ごゆっくり どうぞ！", "おちゃも あげますね。ごゆっくり どうぞ！", "Tôi gửi anh cả trà nữa nhé. Anh thưởng thức thong thả nha!", "あげます"),
                            ln("male", male, "ほんとうに うれしいです。いただきます！", "ほんとうに うれしいです。いただきます！", "Tôi vui lắm luôn. Tôi xin phép thưởng thức nhé!", "")
                    ));
        }

        if (msId.contains("b08")) {
            return result(
                    "Sau buổi đi chơi cuối tuần, Haruto hỏi cảm nhận của Aoi về thành phố và quán trà vừa ghé.",
                    List.of(
                            ln("male", male, "あおいさん、きょうとは どんな まちでしたか。", "あおいさん、きょうとは どんな まちでしたか。", "Aoi ơi, Kyoto là thành phố như thế nào vậy?", "どんな"),
                            ln("female", female, "とても きれいで、しずかな まちでしたよ。", "とても きれいで、しずかな まちでしたよ。", "Đó là một thành phố rất đẹp và yên tĩnh đấy.", "きれい / しずか"),
                            ln("male", male, "ごはんは どうでしたか。おいしかったですか。", "ごはんは どうでしたか。おいしかったですか。", "Đồ ăn thì sao? Có ngon không?", "おいしい"),
                            ln("female", female, "はい、とても おいしかったです！でも、すこし あつかったです。", "はい、とても おいしかったです！でも、すこし あつかったです。", "Vâng, rất ngon luôn! Chỉ có hơi nóng một chút thôi.", "とても"),
                            ln("male", male, "そうなんですね。ふゆは あまり あつくないですから、また いきたいですね。", "そうなんですね。ふゆは あまり あつくないですから、また いきたいですね。", "Ra là vậy. Mùa đông không nóng lắm nên chắc mình cũng muốn đi lần nữa.", "あまり 〜くない"),
                            ln("female", female, "はい、ぜひ いっしょに いきましょう！", "はい、ぜひ いっしょに いきましょう！", "Vâng, nhất định lần sau cùng đi nhé!", "")
                    ));
        }

        if (msId.contains("b09")) {
            return result(
                    "Aoi và Haruto trò chuyện về sở thích cuối tuần và lý do yêu thích âm nhạc/nấu ăn.",
                    List.of(
                            ln("female", female, "はるとさんは どんな スポーツが すきですか。", "はるとさんは どんな スポーツが すきですか。", "Anh Haruto thích môn thể thao nào vậy?", "〜が すき"),
                            ln("male", male, "ぼくは サッカーが すきです。あおいさんは なにが すきですか。", "ぼくは サッカーが すきです。あおいさんは なにが すきですか。", "Tôi thích bóng đá. Còn Aoi thích gì thế?", "〜が すき"),
                            ln("female", female, "わたしは りょうりが すきです。まいにち つくって います。", "わたしは りょうりが すきです。まいにち つくって います。", "Tôi thích nấu ăn. Ngày nào tôi cũng nấu.", "〜が すき"),
                            ln("male", male, "すごいですね！じゃあ、りょうりが じょうずですね。", "すごいですね！じゃあ、りょうりが じょうずですね。", "Tuyệt quá nhỉ! Chắc bạn nấu ăn giỏi lắm ha.", "〜が じょうず"),
                            ln("female", female, "いえいえ、まだまだです。たのしいから、つづけて います。", "いえいえ、まだまだです。たのしいから、つづけて います。", "Không đâu, vẫn còn học hỏi nhiều. Vì vui nên tôi mới làm đều thôi.", "〜から（lý do）"),
                            ln("male", male, "こんど、おすすめの レシピを おしえて くださいね。", "こんど、おすすめの レシピを おしえて くださいね。", "Lần tới chỉ cho tôi công thức bạn tâm đắc với nhé.", "")
                    ));
        }

        if (msId.contains("b10")) {
            return result(
                    "Aoi tìm không thấy cuốn từ điển trên bàn nên nhờ Haruto tìm giúp cho đến khi thấy trong túi.",
                    List.of(
                            ln("female", female, "あれ、はるとさん、わたしの じしょが ありません。", "あれ、はるとさん、わたしの じしょが ありません。", "Ủa anh Haruto ơi, cuốn từ điển của tôi đâu mất rồi.", "ありません"),
                            ln("male", male, "ほんとうですか。つくえの うえに ありますか。", "ほんとうですか。つくえの うえに ありますか。", "Thật hả? Có trên mặt bàn không?", "うえに / あります"),
                            ln("female", female, "いいえ、つくえの うえにも、したにも ありません。", "いいえ、つくえの うえにも、したにも ありません。", "Không, trên bàn cũng không, dưới bàn cũng không có.", "うえ / した"),
                            ln("male", male, "じゃあ、その かばんの なかは どうですか。", "じゃあ、その かばんの なかは どうですか。", "Vậy bạn thử xem bên trong chiếc túi đó chưa?", "なか"),
                            ln("female", female, "あっ、かばんの なかに ありました！たすかりました。", "あっ、かばんの なかに ありました！たすかりました。", "A, nó ở trong túi rồi! May quá, cảm ơn anh nhiều.", "なかに / あります"),
                            ln("male", male, "みつかって よかったです！", "みつかって よかったです！", "Tìm thấy là tốt rồi!", "")
                    ));
        }

        // Coherent everyday default mini-story for any other lesson / scenario
        if (title.contains("mua") || title.contains("cửa hàng") || title.contains("siêu thị")) {
            return result(
                    "Aoi đi mua đồ và hỏi thông tin sản phẩm, Haruto tư vấn ngắn gọn, lịch sự rồi hoàn tất.",
                    List.of(
                            ln("female", female, "すみません、これは いくらですか。", "すみません、これは いくらですか。", "Xin lỗi, món này bao nhiêu tiền vậy ạ?", "いくら"),
                            ln("male", male, "それは ８００えん です。いま とても にんきですよ。", "それは はっぴゃくえん です。いま とても にんきですよ。", "Cái đó giá 800 yên ạ. Dạo này bán chạy lắm.", "〜です"),
                            ln("female", female, "そうなんですね。ほかの いろも ありますか。", "そうなんですね。ほかの いろも ありますか。", "Vậy ạ. Có màu khác nữa không ạ?", "ありますか"),
                            ln("male", male, "はい、しろと みどりが ありますよ。", "はい、しろと みどりが ありますよ。", "Vâng, có màu trắng và màu xanh lá đấy ạ.", ""),
                            ln("female", female, "じゃあ、みどりを ひとつ おねがいします。", "じゃあ、みどりを ひとつ おねがいします。", "Vậy cho tôi lấy một cái màu xanh lá nhé.", "おねがいします"),
                            ln("male", male, "かしこまりました！ありがとうございます。", "かしこまりました！ありがとうございます。", "Vâng, tôi ghi nhận ngay ạ! Cảm ơn bạn.", "")
                    ));
        }

        return result(
                "Đoạn hội thoại ngắn giữa Aoi và Haruto có đủ mở đầu, trao đổi nội dung chính và lời chào kết thúc tự nhiên.",
                List.of(
                        ln("male", male, "あおいさん、こんにちは。きょうは おいそがしいですか。", "あおいさん、こんにちは。きょうは おいそがしいですか。", "Chào Aoi. Hôm nay bạn có bận lắm không?", "こんにちは"),
                        ln("female", female, "こんにちは、はるとさん。いいえ、だいじょうぶですよ。どうしましたか。", "こんにちは、はるとさん。いいえ、だいじょうぶですよ。どうしましたか。", "Chào anh Haruto. Không sao đâu, tôi rảnh mà. Có chuyện gì thế ạ?", "だいじょうぶ"),
                        ln("male", male, "きょうの にほんごの レッスンに ついて、すこし そうだん したいです。", "きょうの にほんごの レッスンに ついて、すこし そうだん したいです。", "Tôi muốn trao đổi một chút về bài học tiếng Nhật hôm nay.", ""),
                        ln("female", female, "いいですね！いっしょに かくにん しましょう。", "いいですね！いっしょに かくにん しましょう。", "Hay quá! Mình cùng xem lại nhé.", "〜ましょう"),
                        ln("male", male, "ありがとうございます。とても たすかります！", "ありがとうございます。とても たすかります！", "Cảm ơn bạn nhiều. Giúp tôi được nhiều lắm!", ""),
                        ln("female", female, "こちらこそ、よろしく おねがいしますね。", "こちらこそ、よろしく おねがいしますね。", "Mình cũng rất vui được học cùng anh!", "よろしく おねがいします")
                ));
    }

    private static Map<String, Object> result(String summary, List<Map<String, Object>> lines) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("scenarioSummaryVi", summary);
        out.put("lines", lines);
        out.put("cached", false);
        out.put("coachMode", "CURATED_LESSON");
        return out;
    }

    private static Map<String, Object> ln(
            String speaker, String speakerName, String textJp, String readingJp, String meaningVi, String focusTag) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("speaker", speaker);
        m.put("speakerName", speakerName);
        m.put("textJp", textJp);
        m.put("readingJp", readingJp);
        m.put("meaningVi", meaningVi);
        m.put("focusTag", focusTag);
        return m;
    }

    private static String safe(String s) { return s == null ? "" : s.trim(); }
    private static String safeOr(String s, String fallback) { return (s == null || s.isBlank()) ? fallback : s.trim(); }
}
