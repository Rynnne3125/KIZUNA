import {
  ActiveQuizItem,
  GatekeeperQuestion,
  RoleplayDialogue,
  ScrambleSentence,
  SrsCardItem,
  shuffleArray
} from './questTypes';

export function buildDisplayVocabList(questData: any, vocabList: any[]): SrsCardItem[] {
  const customCards =
    Array.isArray(questData?.srsCards) && questData.srsCards.length > 0
      ? questData.srsCards.map((c: any, idx: number) => ({
          id: String(c.sourceItemId || c.id || `srs_${idx}`),
          itemType: c.itemType || 'VOCABULARY',
          term: c.term || c.kanji || '',
          reading: c.reading || c.kana || '',
          sinoVietnamese: c.sinoVietnamese || '',
          vietnameseMeaning: c.meaning || c.vietnameseMeaning || '',
          part_of_speech:
            c.wordType ||
            (c.itemType === 'KANJI' ? 'Kanji' : c.itemType === 'GRAMMAR' ? 'Ngữ pháp' : 'Từ vựng'),
          exampleSentenceJp: c.exampleJp || c.exampleSentenceJp || '',
          exampleSentenceVi: c.exampleVi || c.exampleSentenceVi || ''
        }))
      : null;

  let baseList = customCards;
  if (!baseList) {
    if (Array.isArray(questData?.srsCardIds) && questData.srsCardIds.length > 0 && vocabList.length > 0) {
      const idSet = new Set(questData.srsCardIds);
      const filtered = vocabList.filter(v => idSet.has(v.id));
      baseList = filtered.length > 0 ? filtered : vocabList;
    } else {
      baseList = vocabList;
    }
  }

  if (!baseList || baseList.length === 0) return [];
  return baseList.map((item: any, idx: number) => ({
    ...item,
    id: String(item.id || `card_${idx}`)
  }));
}

export function buildGatekeeperQuestions(
  questQuizQuestions: any[] | undefined,
  milestoneQuiz: any[] | undefined,
  displayVocabList: SrsCardItem[],
  vocabList: any[],
  attemptSeed: number
): GatekeeperQuestion[] {
  // Keep attemptSeed bound to re-shuffle questions on full retry
  if (attemptSeed < 0) return [];

  const rawQuestions: GatekeeperQuestion[] = [];

  if (Array.isArray(questQuizQuestions) && questQuizQuestions.length > 0) {
    questQuizQuestions.forEach((q: any) => {
      if (q.word && q.correctAnswer && Array.isArray(q.options) && q.options.length >= 2) {
        const uniqueOpts = Array.from(
          new Set<string>([q.correctAnswer, ...q.options].map(String).filter(Boolean))
        );
        rawQuestions.push({
          word: q.word,
          reading: q.reading || '',
          correctAnswer: q.correctAnswer,
          options: shuffleArray(uniqueOpts)
        });
      }
    });
    if (rawQuestions.length > 0) return shuffleArray(rawQuestions);
  }

  if (Array.isArray(milestoneQuiz) && milestoneQuiz.length > 0) {
    milestoneQuiz.forEach((q: any) => {
      if (q.word && q.correctAnswer && Array.isArray(q.options)) {
        const uniqueOpts = Array.from(
          new Set<string>([q.correctAnswer, ...q.options].map(String).filter(Boolean))
        );
        rawQuestions.push({
          word: q.word,
          reading: q.reading || '',
          correctAnswer: q.correctAnswer,
          options: shuffleArray(uniqueOpts)
        });
      }
    });
    if (rawQuestions.length > 0) return shuffleArray(rawQuestions);
  }

  const sourceItems: any[] = displayVocabList.length >= 4 ? displayVocabList : vocabList;
  if (sourceItems.length < 2) return [];
  const pool = shuffleArray(sourceItems);
  const selected = pool.slice(0, Math.min(8, pool.length));

  return selected.map(item => {
    const correctVi = item.meaning_vi || item.vietnameseMeaning || 'Nghĩa từ vựng';
    const wrongOptions = shuffleArray(
      pool
        .filter(w => w.id !== item.id)
        .map(w => w.meaning_vi || w.vietnameseMeaning)
        .filter((vi): vi is string => Boolean(vi) && vi !== correctVi)
    );
    const uniqueWrongs = Array.from(new Set(wrongOptions)).slice(0, 3);
    const allOptions = shuffleArray([correctVi, ...uniqueWrongs]);

    return {
      word: item.term || item.kanji || item.reading,
      reading: item.reading || item.hiragana || '',
      correctAnswer: correctVi,
      options: allOptions
    };
  });
}

export function buildActiveQuizItems(
  gatekeeperQuestions: GatekeeperQuestion[],
  quizStudyIndices: number[] | null,
  roundSeed: number
): ActiveQuizItem[] {
  if (roundSeed < 0) return [];
  const idxs =
    quizStudyIndices && quizStudyIndices.length > 0
      ? quizStudyIndices
      : gatekeeperQuestions.map((_, i) => i);
  return idxs
    .map(origIdx => {
      const q = gatekeeperQuestions[origIdx];
      if (!q) return null;
      return { ...q, origIdx, options: shuffleArray(q.options) };
    })
    .filter((x): x is ActiveQuizItem => Boolean(x));
}

export function buildScrambleSentences(
  presetSentences: any[] | undefined,
  grammarList: any[],
  displayVocabList: SrsCardItem[],
  attemptSeed: number
): ScrambleSentence[] {
  if (attemptSeed < 0) return [];
  const list: ScrambleSentence[] = [];
  const seenOrig = new Set<string>();

  const pushSentence = (orig: string, trans: string, presetTokens?: string[]) => {
    const cleanOrig = String(orig || '').trim();
    const cleanTrans = String(trans || '').trim();
    if (!cleanOrig || !cleanTrans || seenOrig.has(cleanOrig)) return;
    const cleanNoPunct = cleanOrig.replace(/[。？！?!]+$/, '');
    const rawTokens =
      Array.isArray(presetTokens) && presetTokens.length >= 2
        ? presetTokens
        : cleanNoPunct.match(
            /[\u4e00-\u9faf]+[\u3041-\u309f]*|[ぁ-ん]+|[ァ-ヴー]+|[A-Za-z0-9]+/g
          ) || [cleanNoPunct];
    if (rawTokens.length < 2) return;
    seenOrig.add(cleanOrig);
    list.push({
      original: cleanOrig,
      translation: cleanTrans,
      tokens: shuffleArray(rawTokens)
    });
  };

  if (Array.isArray(presetSentences) && presetSentences.length > 0) {
    presetSentences.forEach((s: any) => {
      pushSentence(s.original, s.translation, s.tokens);
    });
  }

  if (list.length < 5) {
    grammarList.forEach(g => {
      if (Array.isArray(g.examples)) {
        g.examples.forEach((ex: any) => {
          if (list.length < 5 && ex.sentence && ex.translation && ex.sentence.length <= 45) {
            pushSentence(ex.sentence, ex.translation);
          }
        });
      }
      if (list.length < 5 && g.masterExampleJp && g.masterExampleVi) {
        pushSentence(g.masterExampleJp, g.masterExampleVi);
      }
    });
  }

  if (list.length < 4) {
    displayVocabList.forEach((v: any) => {
      if (list.length < 5 && v.exampleSentenceJp && v.exampleSentenceVi) {
        pushSentence(v.exampleSentenceJp, v.exampleSentenceVi);
      }
    });
  }

  if (list.length === 0) {
    pushSentence('私は学生です。', 'Tôi là học sinh / sinh viên.', ['私は', '学生', 'です']);
    pushSentence('田中さんは先生です。', 'Anh Tanaka là giáo viên.', ['田中さんは', '先生', 'です']);
    pushSentence('これは私の本です。', 'Cái này là sách của tôi.', ['これは', '私の', '本です']);
    pushSentence('初めまして、どうぞよろしくお願いします。', 'Rất hân hạnh được làm quen với bạn.', [
      '初めまして、',
      'どうぞ',
      'よろしく',
      'お願いします'
    ]);
  }

  return list.slice(0, 6);
}

export const DEFAULT_ROLEPLAY_DIALOGUES: RoleplayDialogue[] = [
  {
    id: 'dial_default_01',
    title: 'Tình huống 1: Gặp gỡ đồng nghiệp mới ở văn phòng',
    partnerName: 'Tanaka-san (田中さん)',
    partnerRole: 'Đồng nghiệp công ty Nhật',
    partnerSpeechJp: '初めまして！営業部の田中です。お名前は何ですか。',
    partnerSpeechVi: 'Rất vui được gặp bạn! Tôi là Tanaka ở phòng kinh doanh. Tên bạn là gì vậy?',
    learnerPrompt: 'Hãy chào lại Tanaka-san, tự giới thiệu tên và quốc tịch của bạn bằng cấu trúc 「私は〜です」.',
    sampleAnswer: '初めまして。私はアンです。ベトナム人です。どうぞよろしくお願いします。',
    requiredKeywords: ['です', '初めまして']
  },
  {
    id: 'dial_default_02',
    title: 'Tình huống 2: Xác nhận nghề nghiệp tại lớp học',
    partnerName: 'Yamada Sensei (山田先生)',
    partnerRole: 'Giáo viên tiếng Nhật',
    partnerSpeechJp: 'アンさんは会社員ですか、それとも学生ですか。',
    partnerSpeechVi: 'An-san là nhân viên công ty hay là học sinh/sinh viên vậy?',
    learnerPrompt: 'Hãy trả lời xác nhận bạn là sinh viên, đồng thời phủ định nghề còn lại bằng 「〜ではありません」.',
    sampleAnswer: '私は学生です。会社員ではありません。',
    requiredKeywords: ['です', 'ではありません', 'じゃありません']
  }
];
