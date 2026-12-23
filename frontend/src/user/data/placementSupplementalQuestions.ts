import type { DiagnosticQuestion, PlacementLevel } from './placementQuestionBank';

type Item = [DiagnosticQuestion['category'], string, string, [string, string, string, string], string];

const items: Record<PlacementLevel, Item[]> = {
  N5: [
    ['reading', 'Thư viện đóng cửa lúc mấy giờ?', '図書館は朝９時から午後５時まで開いています。月曜日は休みです。', ['17 giờ', '9 giờ', '12 giờ', '19 giờ'], '午後５時 là 5 giờ chiều.'],
    ['grammar', 'Chọn trợ từ phù hợp.', 'きのう、駅の前（　）友だちに会いました。', ['で', 'を', 'へ', 'と'], 'で chỉ nơi diễn ra hành động gặp bạn.'],
    ['vocabulary', 'Chọn từ phù hợp.', '雨が降っていますから、（　）を持って行きます。', ['かさ', 'いす', 'さら', 'とけい'], 'かさ là ô, vật được mang theo khi trời mưa.'],
    ['kanji', 'Chọn cách đọc của từ trong ngoặc.', '【毎朝】、パンを食べます。', ['まいあさ', 'まいばん', 'けさ', 'あした'], '毎朝（まいあさ） nghĩa là mỗi sáng.']
  ],
  N4: [
    ['reading', 'Tại sao buổi dã ngoại được dời?', '日曜日は雨の予報なので、遠足は来週に延期します。集合場所と時間は同じです。', ['Vì dự báo có mưa.', 'Vì đổi địa điểm tập trung.', 'Vì thiếu người tham gia.', 'Vì giờ tập trung quá sớm.'], '雨の予報なので nêu lý do dời buổi dã ngoại.'],
    ['grammar', 'Chọn mẫu phù hợp với lời dặn.', '明日の朝早く出るので、今夜のうちに荷物をまとめて（　）ください。', ['おいて', 'きて', 'みえて', 'いって'], '〜ておく diễn tả việc làm trước để chuẩn bị.'],
    ['vocabulary', 'Chọn từ phù hợp.', 'この箱は重いので、一人では（　）ません。', ['運べ', '聞け', '習え', '飲め'], '運べません là không thể mang hoặc vận chuyển.'],
    ['kanji', 'Chọn cách đọc của từ trong ngoặc.', '電車に【間に合う】ように、早く家を出ました。', ['まにあう', 'あいだにあう', 'まにいう', 'かんにあう'], '間に合う（まにあう） nghĩa là kịp giờ.']
  ],
  N3: [
    ['reading', 'Người viết thay đổi cách đi làm vì lý do gì?', '以前は毎日バスで通勤していたが、最近は運動不足を解消するため、天気のいい日には自転車を使っている。', ['Để vận động nhiều hơn.', 'Vì xe buýt ngừng chạy.', 'Vì công ty chuyển địa điểm.', 'Để tránh trời mưa.'], '運動不足を解消するため nêu mục đích khắc phục việc ít vận động.'],
    ['grammar', 'Chọn mẫu ngữ pháp phù hợp.', 'この薬は、医師の指示（　）飲んでください。', ['に従って', 'に反して', 'を除いて', 'と比べて'], '〜に従って nghĩa là làm theo hướng dẫn.'],
    ['vocabulary', 'Chọn từ phù hợp.', '会議に間に合わない場合は、事前に担当者に（　）してください。', ['連絡', '録音', '交換', '予約'], '連絡する nghĩa là liên lạc hoặc báo trước.'],
    ['kanji', 'Chọn cách đọc của từ trong ngoặc.', '駅の近くに【駐車場】があります。', ['ちゅうしゃじょう', 'ちゅうしゃば', 'ていしゃじょう', 'ちゅうじゃじょう'], '駐車場（ちゅうしゃじょう） nghĩa là bãi đỗ xe.']
  ],
  N2: [
    ['reading', 'Khi nào người đến nhận hàng cần mang giấy tờ tùy thân?', '商品は代理人でも受け取れます。ただし、代理人が来店する場合は、注文番号に加え、代理人本人の身分証明書が必要です。', ['Khi đến nhận thay người đặt.', 'Chỉ khi quên mã đơn.', 'Khi đặt qua điện thoại.', 'Chỉ khi đổi trả hàng.'], 'ただし giới thiệu điều kiện riêng áp dụng cho người nhận thay.'],
    ['grammar', 'Chọn mẫu ngữ pháp phù hợp.', 'ご来場（　）、事前に入場券をご用意ください。', ['に際して', 'に反して', 'に引き換え', 'を除いて'], '〜に際して dùng khi chuẩn bị hoặc thực hiện một việc vào dịp cụ thể.'],
    ['vocabulary', 'Chọn từ phù hợp.', '急な注文が入ったため、納期が遅れないように作業の順番を（　）した。', ['調整', '承認', '引用', '廃止'], '順番を調整する nghĩa là điều chỉnh thứ tự.'],
    ['kanji', 'Chọn cách đọc của từ trong ngoặc.', '企業は環境に【配慮】した製品を開発した。', ['はいりょ', 'はいりゅう', 'はりょ', 'ばいりょ'], '配慮（はいりょ） là sự cân nhắc, quan tâm đến ảnh hưởng.']
  ],
  N1: [
    ['reading', 'Tác giả cho rằng cần làm gì trước khi nhân rộng chương trình?', '試行地域で成果が上がったとしても、その成果が制度そのものに由来するとは限らない。地域固有の条件を切り分けて初めて、他地域での再現性を論じられる。', ['Tách ảnh hưởng của điều kiện riêng từng vùng khỏi hiệu quả của chương trình.', 'Áp dụng y hệt vì vùng thử nghiệm đã có kết quả.', 'Chỉ chọn các vùng có cùng dân số.', 'Đợi các vùng khác tự áp dụng rồi mới đánh giá.'], '切り分ける là phân tách. Tác giả muốn xác định ảnh hưởng của điều kiện từng vùng trước khi nói về khả năng tái lập.'],
    ['grammar', 'Chọn mẫu ngữ pháp phù hợp.', 'これほど深刻な被害を知ってしまった（　）、何もせずにはいられない。', ['以上', 'そばから', 'にかたくない', 'かたがた'], '〜以上 nêu tiền đề dẫn đến trách nhiệm hoặc kết luận.'],
    ['vocabulary', 'Chọn từ phù hợp.', '規則の曖昧な点を解消するため、具体例を示して解釈を（　）した。', ['明確に', '軽率に', '無造作に', '一律に'], '明確にする nghĩa là làm cho rõ ràng.'],
    ['kanji', 'Chọn cách đọc của từ trong ngoặc.', 'この提案には、現場の負担を【軽減】する狙いがある。', ['けいげん', 'けいかん', 'きょうげん', 'きょうかん'], '軽減（けいげん） nghĩa là giảm nhẹ.']
  ]
};

const keys = ['A', 'B', 'C', 'D'] as const;

export function supplementalPlacementQuestions(level: PlacementLevel): DiagnosticQuestion[] {
  return items[level].map(([category, question, contextJp, options, explanationVi], index) => ({
    id: `placement_extra_${level.toLowerCase()}_${index + 1}`,
    level, category, question, contextJp, explanationVi,
    options: options.map((text, position) => ({ key: keys[position], text })),
    correctAnswer: 'A',
    points: ({ N5: 10, N4: 15, N3: 20, N2: 25, N1: 30 })[level]
  }));
}
