export interface FalseFriendItem {
  id: string;
  word: string;
  reading: string;
  sinoVi: string;
  vietnameseTrap: string;
  trueMeaningVi: string;
  exampleJp: string;
  exampleVi: string;
  tipVi: string;
  level: 'N5' | 'N4' | 'N3' | 'N2';
}

export const FALSE_FRIENDS_DATA: FalseFriendItem[] = [
  { id: 'ff_01', word: '勉強', reading: 'べんきょう', sinoVi: 'MIỄN CƯỠNG', vietnameseTrap: 'Cố gắng / miễn cưỡng làm', trueMeaningVi: 'Học tập (hoặc giảm giá khi mua hàng)', exampleJp: '毎日日本語を勉強しています。', exampleVi: 'Mỗi ngày tôi đều học tiếng Nhật.', tipVi: 'Đừng dịch sát thành miễn cưỡng; nghĩa gốc là nỗ lực chăm chỉ để học.', level: 'N5' },
  { id: 'ff_02', word: '手紙', reading: 'てがみ', sinoVi: 'THỦ CHỈ', vietnameseTrap: 'Giấy vệ sinh / giấy lau tay', trueMeaningVi: 'Bức thư', exampleJp: '母に手紙を書きました。', exampleVi: 'Tôi đã viết thư cho mẹ.', tipVi: 'Tiếng Trung hiểu là giấy vệ sinh, tiếng Nhật luôn là bức thư.', level: 'N5' },
  { id: 'ff_03', word: '丈夫', reading: 'じょうぶ', sinoVi: 'TRƯỢNG PHU', vietnameseTrap: 'Người chồng / đàn ông', trueMeaningVi: 'Bền chắc, khỏe mạnh', exampleJp: 'このかばんはとても丈夫です。', exampleVi: 'Chiếc cặp này rất bền chắc.', tipVi: 'Chỉ đồ vật bền hoặc cơ thể khỏe mạnh, không phải "người chồng".', level: 'N5' },
  { id: 'ff_04', word: '汽車', reading: 'きしゃ', sinoVi: 'KHÍ XA', vietnameseTrap: 'Xe hơi / ô tô', trueMeaningVi: 'Tàu hỏa hơi nước', exampleJp: '昔、汽車で旅行しました。', exampleVi: 'Ngày xưa người ta du lịch bằng tàu hỏa.', tipVi: 'Ô tô trong tiếng Nhật là 自動車 (tự động xa) hoặc 車.', level: 'N4' },
  { id: 'ff_05', word: '新聞', reading: 'しんぶん', sinoVi: 'TÂN VĂN', vietnameseTrap: 'Tin tức truyền hình / bài văn mới', trueMeaningVi: 'Tờ báo (báo giấy)', exampleJp: '朝、新聞を読みます。', exampleVi: 'Buổi sáng tôi đọc báo.', tipVi: 'Tin tức TV gọi là ニュース, 新聞 chỉ báo giấy/báo điện tử.', level: 'N5' },
  { id: 'ff_06', word: '大丈夫', reading: 'だいじょうぶ', sinoVi: 'ĐẠI TRƯỢNG PHU', vietnameseTrap: 'Người đàn ông vĩ đại', trueMeaningVi: 'Không sao đâu / ổn rồi', exampleJp: '大丈夫ですか。', exampleVi: 'Bạn có ổn không?', tipVi: 'Một trong những câu cửa miệng thông dụng nhất khi hỏi thăm.', level: 'N5' },
  { id: 'ff_07', word: '怪我', reading: 'けが', sinoVi: 'QUÁI NGÃ', vietnameseTrap: 'Quái vật / tôi kỳ lạ', trueMeaningVi: 'Vết thương / bị thương', exampleJp: '階段で転んで怪我をしました。', exampleVi: 'Tôi trượt ngã cầu thang và bị thương.', tipVi: 'Dùng ở thể 怪我をする (bị thương), không liên quan quái vật.', level: 'N4' },
  { id: 'ff_08', word: '愛人', reading: 'あいじん', sinoVi: 'ÁI NHÂN', vietnameseTrap: 'Người yêu / vợ chồng', trueMeaningVi: 'Nhân tình / người tình ngoài hôn nhân', exampleJp: '愛人という言葉に注意しましょう。', exampleVi: 'Hãy cẩn thận với nghĩa của từ あいじん.', tipVi: 'Muốn nói người yêu hãy dùng 恋人 (こいびと).', level: 'N3' },
  { id: 'ff_09', word: '邪魔', reading: 'じゃま', sinoVi: 'TÀ MA', vietnameseTrap: 'Ma quỷ tà ác', trueMeaningVi: 'Cản trở, làm phiền', exampleJp: 'お邪魔します。', exampleVi: 'Xin phép làm phiền (khi vào nhà người khác).', tipVi: 'Câu lễ phép kinh điển khi bước vào nhà người Nhật.', level: 'N4' },
  { id: 'ff_10', word: '結構', reading: 'けっこう', sinoVi: 'KẾT CẤU', vietnameseTrap: 'Cấu trúc xây dựng / bố cục', trueMeaningVi: 'Đủ rồi / tuyệt lắm / từ chối lịch sự', exampleJp: 'もう結構です。', exampleVi: 'Cảm ơn, tôi đủ rồi (từ chối lịch sự).', tipVi: 'Phải đọc ngữ cảnh: khen "ổn/tốt" hoặc khéo léo nói "không cần thêm".', level: 'N4' },
  { id: 'ff_11', word: '大切', reading: 'たいせつ', sinoVi: 'ĐẠI THIẾT', vietnameseTrap: 'Thiết kế lớn / cắt lớn', trueMeaningVi: 'Quan trọng, quý giá', exampleJp: '時間はとても大切です。', exampleVi: 'Thời gian rất quý giá.', tipVi: 'Tương đương 大事 (だいじ) nhưng nhấn mạnh sự trân trọng.', level: 'N5' },
  { id: 'ff_12', word: '油断', reading: 'ゆだん', sinoVi: 'DU ĐOẠN', vietnameseTrap: 'Dầu cắt / đoạn đường trơn', trueMeaningVi: 'Chủ quan, lơ là cảnh giác', exampleJp: '最後の問題まで油断しないでください。', exampleVi: 'Đừng chủ quan cho đến câu hỏi cuối cùng.', tipVi: 'Nhớ điển tích: làm đổ dầu khi đi vì lơ là mất tập trung.', level: 'N3' },
  { id: 'ff_13', word: '工夫', reading: 'くふう', sinoVi: 'CÔNG PHU', vietnameseTrap: 'Thợ lao động / tốn công', trueMeaningVi: 'Sáng kiến, cải tiến cách làm khéo léo', exampleJp: '勉強方法を工夫します。', exampleVi: 'Tôi cải tiến cách học tập.', tipVi: 'Mang nghĩa tìm mẹo thông minh để giải quyết vấn đề.', level: 'N3' },
  { id: 'ff_14', word: '床', reading: 'ゆか', sinoVi: 'SÀNG', vietnameseTrap: 'Chiếc giường ngủ', trueMeaningVi: 'Sàn nhà', exampleJp: '床を掃除します。', exampleVi: 'Tôi quét dọn sàn nhà.', tipVi: 'Giường ngủ tiếng Nhật là ベッド (beddo).', level: 'N4' },
  { id: 'ff_15', word: '湯', reading: 'ゆ', sinoVi: 'THANG', vietnameseTrap: 'Món canh / súp', trueMeaningVi: 'Nước nóng', exampleJp: 'お湯を沸かします。', exampleVi: 'Tôi đun nước nóng.', tipVi: 'Canh/súp gọi là スープ hoặc みそ汁.', level: 'N4' },
  { id: 'ff_16', word: '迷惑', reading: 'めいわく', sinoVi: 'MÊ HOẶC', vietnameseTrap: 'Quyến rũ / mê hoặc ai đó', trueMeaningVi: 'Sự phiền hà, rắc rối cho người khác', exampleJp: 'ご迷惑をかけてすみません。', exampleVi: 'Xin lỗi vì đã gây phiền cho bạn.', tipVi: 'Không liên quan đến quyến rũ; luôn dùng trong xin lỗi trang trọng.', level: 'N3' },
  { id: 'ff_17', word: '真剣', reading: 'しんけん', sinoVi: 'CHÂN KIẾM', vietnameseTrap: 'Thanh kiếm thật', trueMeaningVi: 'Nghiêm túc, tập trung hết mình', exampleJp: '真剣に考えています。', exampleVi: 'Tôi đang suy nghĩ nghiêm túc.', tipVi: 'Xuất phát từ đấu kiếm thật phải cực kỳ tập trung.', level: 'N3' },
  { id: 'ff_18', word: '階段', reading: 'かいだん', sinoVi: 'GIAI ĐOẠN', vietnameseTrap: 'Giai đoạn / thời kỳ', trueMeaningVi: 'Cầu thang bộ', exampleJp: '階段で三階まで上がります。', exampleVi: 'Tôi leo cầu thang bộ lên tầng 3.', tipVi: 'Giai đoạn thời gian gọi là 段階 (だんかい).', level: 'N5' },
  { id: 'ff_19', word: '娘', reading: 'むすめ', sinoVi: 'NƯƠNG', vietnameseTrap: 'Người mẹ / cô nương chung', trueMeaningVi: 'Con gái (của mình) / thiếu nữ', exampleJp: '娘は高校生です。', exampleVi: 'Con gái tôi học cấp ba.', tipVi: 'Khác tiếng Trung cổ nghĩa là mẹ.', level: 'N4' },
  { id: 'ff_20', word: '得意', reading: 'とくい', sinoVi: 'ĐẮC Ý', vietnameseTrap: 'Kiêu ngạo, tự mãn', trueMeaningVi: 'Giỏi về lĩnh vực nào đó / sở trường', exampleJp: '日本語の会話が得意です。', exampleVi: 'Tôi có thế mạnh về hội thoại tiếng Nhật.', tipVi: 'Tự tin đúng mực khi phỏng vấn xin việc cũng dùng được.', level: 'N3' }
];
