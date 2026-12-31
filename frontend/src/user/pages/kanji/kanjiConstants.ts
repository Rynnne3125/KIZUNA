import { KanjiItem } from '../../types/kizuna';

export type JlptLevelKey = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type StudyMode = 'list' | 'flip' | 'quiz' | 'writing';

export const PAGE_SIZE = 40;

// Phân cấp danh xưng tiếng Nhật truyền thống và số lượng chữ theo cấp độ JLPT
export const LEVEL_LABELS: Record<JlptLevelKey, { kanji: string; vi: string; desc: string; count: number }> = {
  N5: { kanji: '入門', vi: 'Nhập môn', desc: '128 chữ Hán căn bản cho sinh hoạt đời thường', count: 128 },
  N4: { kanji: '初級', vi: 'Sơ cấp', desc: '264 chữ Hán giao tiếp, mua sắm & công việc cơ bản', count: 264 },
  N3: { kanji: '中級', vi: 'Trung cấp', desc: '430 chữ Hán thường nhật, biển báo & công sở', count: 430 },
  N2: { kanji: '中上級', vi: 'Trung thượng cấp', desc: '513 chữ Hán thương mại, báo chí & xã luận', count: 513 },
  N1: { kanji: '上級', vi: 'Thượng cấp', desc: '881 chữ Hán chuyên sâu & học thuật cao cấp', count: 881 }
};

// Từ điển bộ thủ thông dụng nhất kèm âm Hán Việt và ý nghĩa biểu tượng
export const RADICAL_INFO: Record<string, { sino: string; meaning: string }> = {
  '一': { sino: 'Nhất', meaning: 'Một, bắt đầu, đồng nhất' },
  '丨': { sino: 'Cổn', meaning: 'Nét sổ dọc' },
  '丶': { sino: 'Điểm', meaning: 'Dấu chấm, giọt nước nhỏ' },
  '丿': { sino: 'Phiệt', meaning: 'Nét phẩy chéo' },
  '乙': { sino: 'Ất', meaning: 'Vị trí thứ hai' },
  '亅': { sino: 'Quyết', meaning: 'Móc câu' },
  '二': { sino: 'Nhị', meaning: 'Số hai' },
  '亠': { sino: 'Đầu', meaning: 'Phần nắp phía trên' },
  '人': { sino: 'Nhân', meaning: 'Con người' },
  '亻': { sino: 'Nhân đứng', meaning: 'Con người, hành vi con người' },
  '儿': { sino: 'Nhân đi', meaning: 'Đôi chân người đang bước đi' },
  '入': { sino: 'Nhập', meaning: 'Đi vào trong' },
  '八': { sino: 'Bát', meaning: 'Số tám, tách chia sang hai bên' },
  '冂': { sino: 'Quynh', meaning: 'Vùng đất xa xôi, biên cảnh' },
  '冖': { sino: 'Mịch', meaning: 'Khăn trùm, che phủ bên trên' },
  '冫': { sino: 'Băng', meaning: 'Băng tuyết, giá lạnh' },
  '几': { sino: 'Kỷ', meaning: 'Cái bàn trà nhỏ, ghế dựa' },
  '凵': { sino: 'Khảm', meaning: 'Hố sâu, vật chứa lõm' },
  '刀': { sino: 'Đao', meaning: 'Con dao, vũ khí chém' },
  '刂': { sino: 'Đao đứng', meaning: 'Cắt gọt, chém đứt' },
  '力': { sino: 'Lực', meaning: 'Sức mạnh, cơ bắp cuồn cuộn' },
  '勹': { sino: 'Bao', meaning: 'Bao bọc, ôm ấp' },
  '匕': { sino: 'Chủy', meaning: 'Cái thìa, mũi nhọn sắc' },
  '匚': { sino: 'Phương', meaning: 'Hòm chứa đồ' },
  '十': { sino: 'Thập', meaning: 'Số mười, hoàn hảo trọn vẹn' },
  '卜': { sino: 'Bốc', meaning: 'Bói toán, rạn nứt mai rùa' },
  '卩': { sino: 'Tiết', meaning: 'Đốt tre, con dấu ấn tín' },
  '厂': { sino: 'Hán', meaning: 'Vách đá dốc, bờ sườn núi' },
  '厶': { sino: 'Khứ', meaning: 'Riêng tư, bản ngã' },
  '又': { sino: 'Hựu', meaning: 'Lại nữa, bàn tay phải' },
  '口': { sino: 'Khẩu', meaning: 'Cái miệng, lời nói, ăn uống' },
  '囗': { sino: 'Vi', meaning: 'Bao quanh khép kín, biên giới' },
  '土': { sino: 'Thổ', meaning: 'Đất đai, thổ nhưỡng' },
  '士': { sino: 'Sĩ', meaning: 'Kẻ sĩ, người tài trí' },
  '夂': { sino: 'Truy', meaning: 'Bước chân theo sau' },
  '夕': { sino: 'Tịch', meaning: 'Hoàng hôn, buổi chiều tối' },
  '大': { sino: 'Đại', meaning: 'To lớn, người dang rộng tay chân' },
  '女': { sino: 'Nữ', meaning: 'Người phụ nữ, nữ tính' },
  '子': { sino: 'Tử', meaning: 'Đứa con nhỏ, con cái' },
  '宀': { sino: 'Miên', meaning: 'Mái nhà che chở, nơi ở' },
  '寸': { sino: 'Thốn', meaning: 'Tấc đo, quy củ gang tay' },
  '小': { sino: 'Tiểu', meaning: 'Nhỏ bé, giản lược' },
  '尸': { sino: 'Thi', meaning: 'Thân xác, chỗ nằm' },
  '山': { sino: 'Sơn', meaning: 'Núi non trùng điệp' },
  '巛': { sino: 'Xuyên', meaning: 'Dòng sông uốn lượn' },
  '工': { sino: 'Công', meaning: 'Công cụ thợ, khéo léo' },
  '己': { sino: 'Kỷ', meaning: 'Bản thân mình' },
  '巾': { sino: 'Cân', meaning: 'Khăn vải, tấm màn' },
  '干': { sino: 'Can', meaning: 'Can thiệp, khô ráo' },
  '广': { sino: 'Quảng', meaning: 'Ngôi nhà rộng lớn tựa vách núi' },
  '弓': { sino: 'Cung', meaning: 'Cây cung uốn cong' },
  '心': { sino: 'Tâm', meaning: 'Trái tim, suy nghĩ, cảm xúc' },
  '忄': { sino: 'Tâm đứng', meaning: 'Tâm trạng, tình cảm nội tâm' },
  '戈': { sino: 'Qua', meaning: 'Cây giáo dài, chiến tranh' },
  '手': { sino: 'Thủ', meaning: 'Bàn tay con người' },
  '扌': { sino: 'Thủ gảy', meaning: 'Động tác dùng tay cầm nắm' },
  '支': { sino: 'Chi', meaning: 'Cành cây, chống đỡ' },
  '文': { sino: 'Văn', meaning: 'Văn chương, hình xăm đẹp' },
  '斤': { sino: 'Cân', meaning: 'Cái rìu đẵn gỗ' },
  '方': { sino: 'Phương', meaning: 'Phương hướng, chiếc bè' },
  '日': { sino: 'Nhật', meaning: 'Mặt trời, ban ngày, thời gian' },
  '月': { sino: 'Nguyệt', meaning: 'Mặt trăng, tháng, da thịt' },
  '木': { sino: 'Mộc', meaning: 'Cây cối, gỗ rừng' },
  '止': { sino: 'Chỉ', meaning: 'Dừng chân lại' },
  '歹': { sino: 'Đãi', meaning: 'Xương tàn, chết chóc' },
  '殳': { sino: 'Thù', meaning: 'Binh khí đánh giặc' },
  '母': { sino: 'Mẫu', meaning: 'Người mẹ hiền từ' },
  '比': { sino: 'Tỷ', meaning: 'So sánh cạnh tranh' },
  '毛': { sino: 'Mao', meaning: 'Lông mao, tóc sợi' },
  '气': { sino: 'Khí', meaning: 'Hơi thở, mây trời' },
  '水': { sino: 'Thủy', meaning: 'Nước, chất lỏng' },
  '氵': { sino: 'Ba chấm thủy', meaning: 'Nước, sông hồ, đại dương' },
  '火': { sino: 'Hỏa', meaning: 'Ngọn lửa đỏ rực' },
  '灬': { sino: 'Hỏa dưới', meaning: 'Nhiệt lượng bốc lên, đun nấu' },
  '父': { sino: 'Phụ', meaning: 'Người cha nghiêm khắc' },
  '牛': { sino: 'Ngưu', meaning: 'Con trâu bò, cần mẫn' },
  '犬': { sino: 'Khuyển', meaning: 'Con chó trung thành' },
  '犭': { sino: 'Khuyển đứng', meaning: 'Loài thú hoang dã' },
  '玉': { sino: 'Ngọc', meaning: 'Viên ngọc quý có chấm' },
  '王': { sino: 'Vương', meaning: 'Vua thống trị thiên địa' },
  '田': { sino: 'Điền', meaning: 'Thửa ruộng trồng lúa vuông vức' },
  '目': { sino: 'Mục', meaning: 'Đôi mắt mở to quan sát' },
  '矢': { sino: 'Thỉ', meaning: 'Mũi tên bay thẳng' },
  '石': { sino: 'Thạch', meaning: 'Hòn đá rắn rỏi dưới vách núi' },
  '示': { sino: 'Thị', meaning: 'Bàn thờ tổ tiên, biểu thị điềm báo' },
  '礻': { sino: 'Thị đứng', meaning: 'Thần thánh, nghi lễ tế tự, phước lành' },
  '禾': { sino: 'Hòa', meaning: 'Bông lúa trĩu hạt' },
  '穴': { sino: 'Huyệt', meaning: 'Hang hốc, lỗ sâu' },
  '立': { sino: 'Lập', meaning: 'Đứng vững vàng trên mặt đất' },
  '竹': { sino: 'Trúc', meaning: 'Cây tre xanh đốt rỗng' },
  '米': { sino: 'Mễ', meaning: 'Hạt gạo trắng, lương thực' },
  '糸': { sino: 'Mịch', meaning: 'Cuộn tơ tằm, sợi chỉ bền chặt' },
  '缶': { sino: 'Phẫu', meaning: 'Bình sành, đồ gốm' },
  '羊': { sino: 'Dương', meaning: 'Con dê, điềm lành' },
  '羽': { sino: 'Vũ', meaning: 'Đôi cánh chim lông vũ' },
  '老': { sino: 'Lão', meaning: 'Người già tóc bạc lưng còng' },
  '耳': { sino: 'Nhĩ', meaning: 'Vành tai lắng nghe' },
  '肉': { sino: 'Nhục', meaning: 'Da thịt, thể xác' },
  '臣': { sino: 'Thần', meaning: 'Bầy tôi cúi mắt nhìn vua' },
  '自': { sino: 'Tự', meaning: 'Bản thân mình, chiếc mũi' },
  '至': { sino: 'Chí', meaning: 'Đi đến tận cùng' },
  '舌': { sino: 'Thiệt', meaning: 'Chiếc lưỡi nếm vị' },
  '舟': { sino: 'Chu', meaning: 'Con thuyền độc mộc lướt sóng' },
  '艮': { sino: 'Cấn', meaning: 'Ranh giới ngoảnh nhìn' },
  '色': { sino: 'Sắc', meaning: 'Màu sắc, vẻ mặt' },
  '艹': { sino: 'Thảo đầu', meaning: 'Cỏ cây hoa lá, thảo mộc' },
  '虫': { sino: 'Trùng', meaning: 'Sâu bọ, côn trùng nhỏ' },
  '血': { sino: 'Huyết', meaning: 'Dòng máu đỏ trong chén' },
  '行': { sino: 'Hành', meaning: 'Ngã tư đường, đi lại hành động' },
  '衣': { sino: 'Y', meaning: 'Áo quần mặc ngoài' },
  '衤': { sino: 'Y đứng', meaning: 'Trang phục, vải vóc' },
  '西': { sino: 'Tây', meaning: 'Phương tây chim về tổ' },
  '見': { sino: 'Kiến', meaning: 'Mắt mở to nhìn ngắm' },
  '角': { sino: 'Giác', meaning: 'Cái sừng thú góc cạnh' },
  '言': { sino: 'Ngôn', meaning: 'Lời nói thốt ra từ miệng' },
  '讠': { sino: 'Ngôn đứng', meaning: 'Nói năng, trò chuyện' },
  '谷': { sino: 'Cốc', meaning: 'Thung lũng có dòng suối' },
  '豆': { sino: 'Đậu', meaning: 'Hạt đậu, đài đựng thức ăn tế' },
  '豕': { sino: 'Thỉ', meaning: 'Con lợn đuôi ngắn' },
  '貝': { sino: 'Bối', meaning: 'Vỏ sò biển, tiền tài của cải' },
  '赤': { sino: 'Xích', meaning: 'Màu đỏ rực của lửa đất' },
  '走': { sino: 'Tẩu', meaning: 'Chạy vội vã' },
  '足': { sino: 'Túc', meaning: 'Bàn chân bước, đầy đủ' },
  '身': { sino: 'Thân', meaning: 'Thân thể con người' },
  '車': { sino: 'Xa', meaning: 'Cỗ xe có hai bánh' },
  '辛': { sino: 'Tân', meaning: 'Vị cay đắng, hình cụ' },
  '辰': { sino: 'Thần', meaning: 'Thời khắc, con rồng' },
  '辶': { sino: 'Quai sước', meaning: 'Đường đi xa, bước chân di chuyển' },
  '阝': { sino: 'Phụ / Ấp', meaning: 'Gò đồi (trái), làng ấp xóm làng (phải)' },
  '酉': { sino: 'Dậu', meaning: 'Vò rượu ủ lên men' },
  '里': { sino: 'Lý', meaning: 'Làng quê ruộng đất, dặm đường' },
  '金': { sino: 'Kim', meaning: 'Kim loại quý giá, tiền vàng' },
  '钅': { sino: 'Kim đứng', meaning: 'Đồ dùng kim loại, sắt thép' },
  '長': { sino: 'Trường', meaning: 'Tóc dài, người lớn tuổi' },
  '門': { sino: 'Môn', meaning: 'Hai cánh cổng lớn của phủ' },
  '隹': { sino: 'Chuy', meaning: 'Loài chim đuôi ngắn' },
  '雨': { sino: 'Vũ', meaning: 'Mưa rơi từ vòm mây' },
  '青': { sino: 'Thanh', meaning: 'Màu xanh non tơ, trong sạch' },
  '非': { sino: 'Phi', meaning: 'Hai cánh ngược chiều, sai quấy' },
  '面': { sino: 'Diện', meaning: 'Khuôn mặt' },
  '革': { sino: 'Cách', meaning: 'Tấm da thú căng phẳng lột xác' },
  '音': { sino: 'Âm', meaning: 'Âm thanh phát ra từ miệng' },
  '頁': { sino: 'Hiệt', meaning: 'Cái đầu, trang giấy' },
  '風': { sino: 'Phong', meaning: 'Ngọn gió cuốn sâu bọ' },
  '飛': { sino: 'Phi', meaning: 'Cánh chim dang bay' },
  '食': { sino: 'Thực', meaning: 'Món ăn, đậy nắp chén cơm' },
  '饣': { sino: 'Thực đứng', meaning: 'Ăn uống, lương thực' },
  '首': { sino: 'Thủ', meaning: 'Cái đầu có bờm tóc' },
  '香': { sino: 'Hương', meaning: 'Mùi hương hạt kê' },
  '馬': { sino: 'Mã', meaning: 'Con ngựa bờm dài phi nhanh' },
  '骨': { sino: 'Cốt', meaning: 'Bộ xương nâng đỡ cơ thể' },
  '高': { sino: 'Cao', meaning: 'Lầu gác cao vút' },
  '鬼': { sino: 'Quỷ', meaning: 'Quỷ thần, bóng ma' },
  '魚': { sino: 'Ngư', meaning: 'Con cá bơi dưới nước' },
  '鳥': { sino: 'Điểu', meaning: 'Loài chim có móng vuốt' },
  '鹿': { sino: 'Lộc', meaning: 'Con hươu sao sừng nhọn' },
  '麦': { sino: 'Mạch', meaning: 'Cây lúa mạch có râu' },
  '麻': { sino: 'Ma', meaning: 'Cây gai lanh trong kho' },
  '黄': { sino: 'Hoàng', meaning: 'Màu vàng của đất đai' },
  '黒': { sino: 'Hắc', meaning: 'Màu đen khói bếp' },
  '歯': { sino: 'Xỉ', meaning: 'Hàm răng trắng đều' }
};

export interface KanjiQuizOption {
  kanji: string;
  sino: string;
  isCorrect: boolean;
}

export interface KanjiQuizQuestion {
  item: KanjiItem;
  promptSino: string;
  promptMeaning: string;
  hintCompound?: { word: string; reading: string; meaning: string };
  options: KanjiQuizOption[];
}

export interface StrokeData {
  id: string;
  num: number;
  d: string;
}

export interface StrokeNumberData {
  num: number;
  transform: string;
  text: string;
}

export const shuffleArray = <T,>(array: T[]): T[] => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// Tạo bộ câu hỏi trắc nghiệm nhìn âm Hán Việt/Nghĩa chọn chữ Hán (4 lựa chọn thuần chữ Hán, không hiện tiếng Việt)
export const buildQuizQuestions = (items: KanjiItem[], fullPool: KanjiItem[]): KanjiQuizQuestion[] => {
  return items.map(item => {
    const otherItems = fullPool.filter(it => it.id !== item.id);
    const shuffledOthers = shuffleArray(otherItems);
    const maxDistractors = Math.min(3, shuffledOthers.length);
    const distractors = shuffledOthers.slice(0, maxDistractors);

    const options: KanjiQuizOption[] = shuffleArray([
      { kanji: item.kanji, sino: item.sinoVietnamese, isCorrect: true },
      ...distractors.map(d => ({ kanji: d.kanji, sino: d.sinoVietnamese, isCorrect: false }))
    ]);

    const hintCompound = item.exampleCompounds && item.exampleCompounds.length > 0
      ? {
          word: item.exampleCompounds[0].word || item.exampleCompounds[0].compound || '',
          reading: item.exampleCompounds[0].reading,
          meaning: item.exampleCompounds[0].meaning
        }
      : undefined;

    return {
      item,
      promptSino: item.sinoVietnamese,
      promptMeaning: item.vietnameseMeaning || item.meaning_vi || '',
      hintCompound,
      options
    };
  });
};
