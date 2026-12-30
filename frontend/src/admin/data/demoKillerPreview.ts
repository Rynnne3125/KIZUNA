import type { KillerKnowledgeItem } from '../types/adminTypes';

/**
 * In-memory illustrative dataset for local development and contest demos when Firestore has
 * zero recorded SRS failures yet. Never persisted to Firestore or enabled in production builds.
 */
export const DEMO_KILLER_VOCABULARY: KillerKnowledgeItem[] = [
  {
    id: 'demo_v_1',
    type: 'VOCABULARY',
    term: '勉強',
    reading: 'べんきょう',
    meaning: 'Học tập (bẫy Hán-Việt: khác "miễn cưỡng")',
    level: 'N5',
    milestoneId: 'ms_minna_b04',
    totalAttempts: 48,
    wrongCount: 29,
    errorRate: 60,
    avgEaseFactor: 1.72,
    affectedLearners: 14
  },
  {
    id: 'demo_v_2',
    type: 'VOCABULARY',
    term: '二十日',
    reading: 'はつか',
    meaning: 'Ngày 20 trong tháng (cách đọc ngoại lệ)',
    level: 'N5',
    milestoneId: 'ms_minna_b05',
    totalAttempts: 42,
    wrongCount: 24,
    errorRate: 57,
    avgEaseFactor: 1.81,
    affectedLearners: 12
  },
  {
    id: 'demo_v_3',
    type: 'VOCABULARY',
    term: '丈夫',
    reading: 'じょうぶ',
    meaning: 'Chắc chắn, khỏe mạnh (bẫy Hán-Việt: khác "trượng phu")',
    level: 'N4',
    milestoneId: 'ms_minna_b28',
    totalAttempts: 35,
    wrongCount: 19,
    errorRate: 54,
    avgEaseFactor: 1.88,
    affectedLearners: 10
  },
  {
    id: 'demo_v_4',
    type: 'VOCABULARY',
    term: '手紙',
    reading: 'てがみ',
    meaning: 'Bức thư (bẫy Hán-Việt: không phải giấy vệ sinh)',
    level: 'N5',
    milestoneId: 'ms_minna_b07',
    totalAttempts: 39,
    wrongCount: 18,
    errorRate: 46,
    avgEaseFactor: 2.02,
    affectedLearners: 11
  },
  {
    id: 'demo_v_5',
    type: 'VOCABULARY',
    term: '確認',
    reading: 'かくにん',
    meaning: 'Xác nhận, kiểm tra lại',
    level: 'N3',
    totalAttempts: 30,
    wrongCount: 13,
    errorRate: 43,
    avgEaseFactor: 2.08,
    affectedLearners: 8
  }
];

export const DEMO_KILLER_KANJI: KillerKnowledgeItem[] = [
  {
    id: 'demo_k_1',
    type: 'KANJI',
    term: '待',
    reading: 'ĐÃI',
    meaning: 'Chờ đợi (dễ nhầm bộ với 持 / 特)',
    level: 'N4',
    totalAttempts: 44,
    wrongCount: 27,
    errorRate: 61,
    avgEaseFactor: 1.69,
    affectedLearners: 13
  },
  {
    id: 'demo_k_2',
    type: 'KANJI',
    term: '右',
    reading: 'HỮU',
    meaning: 'Bên phải (dễ nhầm thứ tự nét với 左)',
    level: 'N5',
    totalAttempts: 52,
    wrongCount: 26,
    errorRate: 50,
    avgEaseFactor: 1.91,
    affectedLearners: 15
  },
  {
    id: 'demo_k_3',
    type: 'KANJI',
    term: '働',
    reading: 'ĐỘNG',
    meaning: 'Làm việc (dễ nhầm với 動)',
    level: 'N4',
    totalAttempts: 36,
    wrongCount: 17,
    errorRate: 47,
    avgEaseFactor: 1.95,
    affectedLearners: 9
  },
  {
    id: 'demo_k_4',
    type: 'KANJI',
    term: '議',
    reading: 'NGHỊ',
    meaning: 'Thảo luận, bàn bạc (nhiều nét, hay sai bộ 言)',
    level: 'N3',
    totalAttempts: 28,
    wrongCount: 13,
    errorRate: 46,
    avgEaseFactor: 1.98,
    affectedLearners: 7
  }
];
