import { VocabularyItem } from '../../types/kizuna';

export type JlptLevelKey = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

// 7 Chế độ học tập hoàn chỉnh:
// 0: Danh sách từ vựng (List)
// 1: Ôn tập (Flip - Flashcard lật 3D SRS & Vuốt chạm mobile)
// 2: Luyện ghi nhớ (Quiz - Trắc nghiệm 4 đáp án chọn nghĩa từ)
// 3: Gõ ghi nhớ (Typing - Nhìn chữ Hán/Từ vựng gõ cách đọc Hiragana)
// 4: Luyện nghe (Listening - Nghe giọng đã lưu chọn từ vựng đúng)
// 5: Luyện phát âm (Speaking - Nghe mẫu, đọc lại & chấm điểm đạt >=80%)
// 6: Luyện viết (Writing - Quan sát mẫu KanjiVG chi tiết & tập viết từng chữ)
export type StudyMode = 'list' | 'flip' | 'quiz' | 'typing' | 'listening' | 'speaking' | 'writing';

// Phân cấp danh xưng tiếng Nhật truyền thống cho từng bậc N
export const LEVEL_LABELS: Record<JlptLevelKey, { kanji: string; vi: string; desc: string }> = {
  N5: { kanji: '入門', vi: 'Nhập môn', desc: 'Nền tảng giao tiếp & đời sống cơ bản' },
  N4: { kanji: '初級', vi: 'Sơ cấp', desc: 'Phản xạ tình huống thực tế thường nhật' },
  N3: { kanji: '中級', vi: 'Trung cấp', desc: 'Giao tiếp công sở & xã hội tự nhiên' },
  N2: { kanji: '中上級', vi: 'Trung thượng cấp', desc: 'Thương mại & đàm phán doanh nghiệp' },
  N1: { kanji: '上級', vi: 'Thượng cấp', desc: 'Văn kiện chuyên sâu & học thuật cao cấp' }
};

export interface VocabQuizOption {
  text: string;
  isCorrect: boolean;
}

export interface VocabQuizQuestion {
  item: VocabularyItem;
  options: VocabQuizOption[];
}

export function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Tạo bộ câu hỏi trắc nghiệm 4 đáp án chọn nghĩa tiếng Việt
export function buildQuizQuestions(items: VocabularyItem[]): VocabQuizQuestion[] {
  return items.map(item => {
    const otherItems = items.filter(it => it.id !== item.id);
    const shuffledOthers = shuffleArray(otherItems);
    const maxDistractors = Math.min(3, shuffledOthers.length);
    const distractors = shuffledOthers.slice(0, maxDistractors);

    const options: VocabQuizOption[] = shuffleArray([
      { text: item.vietnameseMeaning, isCorrect: true },
      ...distractors.map(d => ({ text: d.vietnameseMeaning, isCorrect: false }))
    ]);

    return {
      item,
      options
    };
  });
}

// Tạo bộ câu hỏi Luyện nghe: nghe giọng đọc và chọn từ vựng tiếng Nhật đúng
export function buildListeningQuestions(items: VocabularyItem[]): VocabQuizQuestion[] {
  return items.map(item => {
    const otherItems = items.filter(it => it.id !== item.id && it.term !== item.term);
    const uniqueByTerm = new Map<string, VocabularyItem>();
    for (const other of shuffleArray(otherItems)) {
      if (!uniqueByTerm.has(other.term)) {
        uniqueByTerm.set(other.term, other);
      }
      if (uniqueByTerm.size >= 3) break;
    }
    const distractors = Array.from(uniqueByTerm.values());

    const options: VocabQuizOption[] = shuffleArray([
      { text: item.term, isCorrect: true },
      ...distractors.map(d => ({ text: d.term, isCorrect: false }))
    ]);

    return {
      item,
      options
    };
  });
}
