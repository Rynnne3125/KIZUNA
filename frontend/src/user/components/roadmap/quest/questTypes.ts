export type QuestMode = 'SRS' | 'GATEKEEPER' | 'SCRAMBLE' | 'ROLEPLAY';

export interface SrsCardItem {
  id: string;
  itemType?: string;
  term?: string;
  kanji?: string;
  reading?: string;
  hiragana?: string;
  sinoVietnamese?: string;
  meaning_vi?: string;
  vietnameseMeaning?: string;
  part_of_speech?: string;
  exampleSentenceJp?: string;
  exampleSentenceVi?: string;
}

export interface GatekeeperQuestion {
  word: string;
  reading: string;
  correctAnswer: string;
  options: string[];
}

export interface ActiveQuizItem extends GatekeeperQuestion {
  origIdx: number;
}

export interface ScrambleSentence {
  original: string;
  translation: string;
  tokens: string[];
}

export interface ActiveScrambleSentence extends ScrambleSentence {
  origIdx: number;
}

export interface RoleplayDialogue {
  id: string;
  title: string;
  partnerName: string;
  partnerRole: string;
  partnerSpeechJp: string;
  partnerSpeechVi: string;
  learnerPrompt: string;
  sampleAnswer: string;
  requiredKeywords?: string[];
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
