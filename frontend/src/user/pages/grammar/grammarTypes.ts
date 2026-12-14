import { GrammarItem } from '../../types/kizuna';

export type JlptLevelKey = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
// 2 Dạng bài tập: 1 là Thẻ lật (Ôn tập), 2 là Nhìn câu ví dụ chọn mẫu ngữ pháp (Luyện ghi nhớ)
export type StudyMode = 'list' | 'flip' | 'quiz';

// Phân cấp danh xưng tiếng Nhật truyền thống cho từng bậc N
export const LEVEL_LABELS: Record<JlptLevelKey, { kanji: string; vi: string; desc: string }> = {
  N5: { kanji: '入門', vi: 'Nhập môn', desc: 'Nền tảng cú pháp câu & trợ từ cơ bản' },
  N4: { kanji: '初級', vi: 'Sơ cấp', desc: 'Các thể liên kết, điều kiện & giao tiếp tự nhiên' },
  N3: { kanji: '中級', vi: 'Trung cấp', desc: 'Mẫu câu xã hội, sắc thái biểu cảm đời sống' },
  N2: { kanji: '中上級', vi: 'Trung thượng cấp', desc: 'Văn phong văn phòng, thương mại & xã luận' },
  N1: { kanji: '上級', vi: 'Thượng cấp', desc: 'Ngữ pháp nghị luận cao cấp & văn kiện học thuật' }
};

export interface GrammarQuizOption {
  pattern: string;
  titleVi: string;
  isCorrect: boolean;
}

export interface GrammarQuizQuestion {
  item: GrammarItem;
  exampleJp: string;
  exampleVi: string;
  options: GrammarQuizOption[];
}

export const shuffleArray = <T,>(array: T[]): T[] => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// Tạo bộ câu hỏi trắc nghiệm nhìn ví dụ chọn mẫu ngữ pháp (4 lựa chọn hoặc ít hơn tùy bài)
export const buildQuizQuestions = (items: GrammarItem[]): GrammarQuizQuestion[] => {
  return items.map(item => {
    const exampleJp = item.masterExampleJp || (item.examples && item.examples[0]?.sentence) || item.pattern;
    const exampleVi = item.masterExampleVi || (item.examples && item.examples[0]?.translation) || item.titleVi;

    // Chọn các mẫu câu nhiễu từ các mẫu khác trong bài
    const otherItems = items.filter(it => it.id !== item.id);
    const shuffledOthers = shuffleArray(otherItems);
    const maxDistractors = Math.min(3, shuffledOthers.length);
    const distractors = shuffledOthers.slice(0, maxDistractors);

    const options: GrammarQuizOption[] = shuffleArray([
      { pattern: item.pattern, titleVi: item.titleVi, isCorrect: true },
      ...distractors.map(d => ({ pattern: d.pattern, titleVi: d.titleVi, isCorrect: false }))
    ]);

    return {
      item,
      exampleJp,
      exampleVi,
      options
    };
  });
};
