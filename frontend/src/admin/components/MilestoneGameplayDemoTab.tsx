import React, { useMemo, useState, useEffect } from 'react';
import {
  Milestone,
  MilestoneQuest,
  MilestoneWhitelistData,
  VocabularyItem,
  KanjiDictionary,
  GrammarItem
} from '../types/adminTypes';
import { aiSenseiService, AiSenseiEvaluationResult } from '../../user/services/aiSenseiService';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import {
  Play,
  RotateCcw,
  Volume2,
  CheckCircle2,
  XCircle,
  Sparkles,
  BookOpen,
  HelpCircle,
  Puzzle,
  MessageCircle,
  Zap,
  Award,
  Lightbulb,
  Send,
  Layers
} from 'lucide-react';

interface MilestoneGameplayDemoTabProps {
  milestone: Milestone;
  xpReward: number;
  activePointsReward: number;
  prerequisiteMilestoneId: string;
  whitelist: MilestoneWhitelistData | null;
  quests: MilestoneQuest[];
  cachedVocab: VocabularyItem[];
  cachedKanji: KanjiDictionary[];
  cachedGrammar: GrammarItem[];
}

interface DemoCard {
  id: string;
  term: string;
  reading: string;
  sinoVietnamese: string;
  meaning: string;
  exampleJp: string;
  exampleVi: string;
  itemType: 'VOCABULARY' | 'KANJI';
}

interface DemoQuizQuestion {
  id: string;
  word?: string;
  prompt: string;
  subText?: string;
  options: string[];
  correctAnswer: string;
}

interface DemoScrambleItem {
  id: string;
  original: string;
  translation: string;
  tokens: string[];
}

interface DemoDialogue {
  title: string;
  partnerName: string;
  partnerRole: string;
  partnerSpeechJp: string;
  partnerSpeechVi: string;
  learnerPrompt: string;
  sampleAnswer: string;
  requiredKeywords: string[];
}

type DemoQuestStep = 1 | 2 | 3 | 4;

function deterministicShuffle<T>(arr: T[], seedOffset = 0): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (i * 7 + seedOffset + 3) % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function splitJapaneseSentenceToTokens(sentence: string): string[] {
  const clean = sentence.trim();
  if (!clean) return [];
  const spaceParts = clean.split(/\s+/).filter(Boolean);
  if (spaceParts.length >= 3) return spaceParts;
  const punctSplit = clean
    .replace(/([はがをにでのへも、。！？])/g, '$1|')
    .split('|')
    .map(s => s.trim())
    .filter(Boolean);
  if (punctSplit.length >= 2) return punctSplit;
  const chunkSize = Math.max(2, Math.ceil(clean.length / 4));
  const chunks: string[] = [];
  for (let i = 0; i < clean.length; i += chunkSize) {
    chunks.push(clean.slice(i, i + chunkSize));
  }
  return chunks;
}

export const MilestoneGameplayDemoTab: React.FC<MilestoneGameplayDemoTabProps> = ({
  milestone,
  xpReward,
  activePointsReward,
  prerequisiteMilestoneId,
  whitelist,
  quests,
  cachedVocab,
  cachedKanji,
  cachedGrammar
}) => {
  const [activeStep, setActiveStep] = useState<DemoQuestStep>(1);
  const [completedSteps, setCompletedSteps] = useState<Set<DemoQuestStep>>(new Set());

  // Quest 1: Flashcards
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [masteredCards, setMasteredCards] = useState<Set<string>>(new Set());

  // Quest 2: Quiz
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);

  // Quest 3: Scramble
  const [scrambleIdx, setScrambleIdx] = useState(0);
  const [pickedTokenIndices, setPickedTokenIndices] = useState<number[]>([]);
  const [scrambleFeedback, setScrambleFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [scrambleSolvedCount, setScrambleSolvedCount] = useState(0);

  // Quest 4: AI Sensei Roleplay
  const [roleplayInput, setRoleplayInput] = useState('');
  const [showSample, setShowSample] = useState(false);
  const [showPartnerVi, setShowPartnerVi] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [senseiResult, setSenseiResult] = useState<AiSenseiEvaluationResult | null>(null);
  const [senseiError, setSenseiError] = useState<string | null>(null);

  // Reset demo whenever Admin switches to a different milestone
  useEffect(() => {
    setActiveStep(1);
    setCompletedSteps(new Set());
    setCardIdx(0);
    setCardFlipped(false);
    setMasteredCards(new Set());
    setQuizIdx(0);
    setSelectedOption(null);
    setQuizCorrectCount(0);
    setScrambleIdx(0);
    setPickedTokenIndices([]);
    setScrambleFeedback('idle');
    setScrambleSolvedCount(0);
    setRoleplayInput('');
    setShowSample(false);
    setShowPartnerVi(false);
    setSenseiResult(null);
    setSenseiError(null);
  }, [milestone.id]);

  const vocabPool = useMemo(() => {
    const wl = whitelist?.vocabulary || [];
    if (wl.length > 0) return wl;
    return cachedVocab.filter(v => (v.milestoneId || v.milestone_id) === milestone.id);
  }, [whitelist?.vocabulary, cachedVocab, milestone.id]);

  const kanjiPool = useMemo(() => {
    const wl = whitelist?.kanji || [];
    if (wl.length > 0) return wl;
    return cachedKanji.filter(k => (k.milestoneId || k.milestone_id) === milestone.id);
  }, [whitelist?.kanji, cachedKanji, milestone.id]);

  const grammarPool = useMemo(() => {
    const wl = whitelist?.grammar || [];
    if (wl.length > 0) return wl;
    return cachedGrammar.filter(g => (g.milestoneId || g.milestone_id) === milestone.id);
  }, [whitelist?.grammar, cachedGrammar, milestone.id]);

  const quest1 = useMemo(
    () => quests.find(q => q.questType === 'FLASHCARD_SRS' || q.stepIndex === 1),
    [quests]
  );
  const quest2 = useMemo(
    () => quests.find(q => q.questType === 'VOCAB_GATEKEEPER' || q.stepIndex === 2),
    [quests]
  );
  const quest3 = useMemo(
    () => quests.find(q => q.questType === 'GRAMMAR_SCRAMBLE' || q.stepIndex === 3),
    [quests]
  );
  const quest4 = useMemo(
    () => quests.find(q => q.questType === 'ROLEPLAY_SPEAKING' || q.questType === 'AI_SENSEI' || q.stepIndex === 4),
    [quests]
  );

  // Build Flashcard Deck
  const demoCards: DemoCard[] = useMemo(() => {
    const explicit = Array.isArray(quest1?.srsCards) ? quest1.srsCards : [];
    if (explicit.length > 0) {
      const mapped = explicit.slice(0, 12).map((c: any, idx) => ({
        id: c.id || `srs_${idx}`,
        term: String(c.term || c.word || c.kanji || '').trim(),
        reading: String(c.reading || c.kana || '').trim(),
        sinoVietnamese: String(c.sinoVietnamese || c.hanviet || '').trim(),
        meaning: String(c.meaning || c.vietnameseMeaning || '').trim(),
        exampleJp: String(c.exampleJp || c.exampleSentenceJp || '').trim(),
        exampleVi: String(c.exampleVi || c.exampleSentenceVi || '').trim(),
        itemType: (c.itemType === 'KANJI' ? 'KANJI' : 'VOCABULARY') as 'VOCABULARY' | 'KANJI'
      })).filter(c => c.term);
      if (mapped.length > 0) return mapped;
    }
    const fromVocab: DemoCard[] = vocabPool.slice(0, 8).map(v => ({
      id: v.id,
      term: v.term || v.kanji || '',
      reading: v.reading || v.kana || '',
      sinoVietnamese: v.sinoVietnamese || '',
      meaning: v.vietnameseMeaning || v.meaning || '',
      exampleJp: v.exampleSentenceJp || '',
      exampleVi: v.exampleSentenceVi || '',
      itemType: 'VOCABULARY'
    }));
    const fromKanji: DemoCard[] = kanjiPool.slice(0, 4).map(k => ({
      id: k.id,
      term: k.kanji || k.id,
      reading: [k.onyomi, k.kunyomi].filter(Boolean).join(' / '),
      sinoVietnamese: k.sinoVietnamese || k.hanviet || '',
      meaning: k.vietnameseMeaning || k.meaning || '',
      exampleJp: k.mnemonicStory || '',
      exampleVi: '',
      itemType: 'KANJI'
    }));
    const merged = [...fromVocab, ...fromKanji].filter(c => c.term);
    if (merged.length > 0) return merged;
    return [
      {
        id: 'demo_card_1',
        term: '初めまして',
        reading: 'はじめまして',
        sinoVietnamese: 'SƠ',
        meaning: 'Rất vui được gặp lần đầu',
        exampleJp: '初めまして。どうぞよろしくお願いします。',
        exampleVi: 'Xin chào lần đầu gặp mặt. Rất mong được giúp đỡ.',
        itemType: 'VOCABULARY'
      },
      {
        id: 'demo_card_2',
        term: '日本語',
        reading: 'にほんご',
        sinoVietnamese: 'NHẬT BẢN NGỮ',
        meaning: 'Tiếng Nhật',
        exampleJp: '毎日日本語を勉強します。',
        exampleVi: 'Mỗi ngày tôi học tiếng Nhật.',
        itemType: 'VOCABULARY'
      }
    ];
  }, [quest1?.srsCards, vocabPool, kanjiPool]);

  // Build Quiz Questions
  const demoQuizzes: DemoQuizQuestion[] = useMemo(() => {
    const explicit = Array.isArray(quest2?.quizQuestions) ? quest2.quizQuestions : [];
    if (explicit.length > 0) {
      const mapped = explicit
        .slice(0, 8)
        .map((q: any, idx: number) => {
          const rawWord = String(q.word || q.term || '').trim();
          const rawQuestion = String(q.question || q.prompt || '').trim();
          const normalizedOptions: string[] = Array.isArray(q.options)
            ? q.options
                .map((opt: any) => (typeof opt === 'string' ? opt.trim() : String(opt?.value || opt?.label || '').trim()))
                .filter(Boolean)
            : [];
          const resolvedCorrect =
            String(q.correctAnswer || q.answer || '').trim() ||
            (typeof q.correctIndex === 'number' && normalizedOptions[q.correctIndex]
              ? normalizedOptions[q.correctIndex]
              : normalizedOptions[0] || '');
          const prompt = rawQuestion || (rawWord ? `Nghĩa của 「${rawWord}」 là gì?` : '');
          const readingText = String(q.reading || q.subPrompt || '').trim();
          return {
            id: q.id || `qz_${idx}`,
            word: rawWord || undefined,
            prompt,
            subText: readingText && readingText !== rawWord ? `Cách đọc: ${readingText}` : readingText || undefined,
            options: normalizedOptions,
            correctAnswer: resolvedCorrect
          };
        })
        .filter(q => q.prompt && q.options.length >= 2);
      if (mapped.length > 0) return mapped;
    }

    const meaningsPool = [
      ...demoCards.map(c => c.meaning).filter(Boolean),
      'Sinh viên',
      'Giáo viên',
      'Bệnh viện',
      'Thư viện',
      'Công ty',
      'Nhật Bản'
    ];
    const uniqueMeanings = [...new Set(meaningsPool)];

    return demoCards.slice(0, 5).map((card, idx) => {
      const distractors = uniqueMeanings
        .filter(m => m !== card.meaning)
        .slice(idx % Math.max(1, uniqueMeanings.length - 3), (idx % Math.max(1, uniqueMeanings.length - 3)) + 3);
      while (distractors.length < 3) {
        distractors.push(`Nghĩa nhiễu #${distractors.length + 1}`);
      }
      return {
        id: `auto_qz_${card.id}`,
        word: card.term,
        prompt: `Nghĩa của 「${card.term}」 là gì?`,
        subText: card.reading && card.reading !== card.term ? `Cách đọc: ${card.reading}` : undefined,
        options: deterministicShuffle([card.meaning, ...distractors.slice(0, 3)], idx),
        correctAnswer: card.meaning
      };
    });
  }, [quest2?.quizQuestions, demoCards]);

  // Build Scramble Sentences
  const demoScrambles: DemoScrambleItem[] = useMemo(() => {
    const explicit = Array.isArray(quest3?.scrambleSentences) ? quest3.scrambleSentences : [];
    if (explicit.length > 0) {
      const mapped = explicit.slice(0, 6).map((s: any, idx: number) => {
        const original = String(s.original || s.sentence || '').trim();
        const tokens = Array.isArray(s.tokens) && s.tokens.length >= 2
          ? s.tokens.map(String)
          : splitJapaneseSentenceToTokens(original);
        return {
          id: s.id || `sc_${idx}`,
          original,
          translation: String(s.translation || s.meaning || 'Sắp xếp các mảnh ghép thành câu đúng.'),
          tokens
        };
      }).filter(s => s.original && s.tokens.length >= 2);
      if (mapped.length > 0) return mapped;
    }

    const fromGrammar: DemoScrambleItem[] = grammarPool
      .filter(g => g.masterExampleJp && g.masterExampleJp.trim().length >= 5)
      .slice(0, 4)
      .map((g, idx) => ({
        id: `sc_g_${g.id || idx}`,
        original: g.masterExampleJp!.trim(),
        translation: g.masterExampleVi || g.titleVi || g.meaning || 'Ghép câu theo mẫu ngữ pháp của mốc.',
        tokens: splitJapaneseSentenceToTokens(g.masterExampleJp!)
      }))
      .filter(s => s.tokens.length >= 2);

    if (fromGrammar.length > 0) return fromGrammar;

    const fromCards: DemoScrambleItem[] = demoCards
      .filter(c => c.exampleJp && c.exampleJp.trim().length >= 5)
      .slice(0, 3)
      .map((c, idx) => ({
        id: `sc_c_${idx}`,
        original: c.exampleJp.trim(),
        translation: c.exampleVi || `Câu ví dụ với từ 「${c.term}」`,
        tokens: splitJapaneseSentenceToTokens(c.exampleJp)
      }))
      .filter(s => s.tokens.length >= 2);

    if (fromCards.length > 0) return fromCards;

    return [
      {
        id: 'sc_default_1',
        original: '私は日本語を勉強します。',
        translation: 'Tôi học tiếng Nhật.',
        tokens: ['私は', '日本語を', '勉強します。']
      }
    ];
  }, [quest3?.scrambleSentences, grammarPool, demoCards]);

  // Build Roleplay Dialogue
  const demoDialogue: DemoDialogue = useMemo(() => {
    const explicit = Array.isArray(quest4?.roleplayDialogues) ? quest4.roleplayDialogues : [];
    if (explicit.length > 0) {
      const d: any = explicit[0];
      return {
        title: d.title || `Đối thoại tình huống: ${milestone.title}`,
        partnerName: d.partnerName || 'AI Sensei',
        partnerRole: d.partnerRole || 'Giáo viên bản xứ',
        partnerSpeechJp: d.partnerSpeechJp || 'こんにちは！今日の勉強はどうですか。',
        partnerSpeechVi: d.partnerSpeechVi || 'Xin chào! Việc học hôm nay thế nào?',
        learnerPrompt: d.learnerPrompt || 'Hãy viết câu trả lời tiếng Nhật lịch sự sử dụng từ vựng/ngữ pháp của mốc này.',
        sampleAnswer: d.sampleAnswer || '初めまして。私は学生です。どうぞよろしくお願いします。',
        requiredKeywords: Array.isArray(d.requiredKeywords) ? d.requiredKeywords : []
      };
    }

    const firstGram = grammarPool[0];
    const firstVocab = vocabPool[0];
    return {
      title: `Thực hành hội thoại: ${milestone.title || milestone.id}`,
      partnerName: 'Tanaka Sensei',
      partnerRole: 'Giáo viên KIZUNA',
      partnerSpeechJp: 'こんにちは！この課の表現を使って、一つ文を作ってみましょう。',
      partnerSpeechVi: 'Xin chào! Hãy dùng mẫu câu/từ vựng của bài này để đặt thử một câu tiếng Nhật nhé.',
      learnerPrompt:
        milestone.communicationContext ||
        `Hãy viết 1 câu tiếng Nhật áp dụng ${firstGram?.pattern ? `mẫu 「${firstGram.pattern}」` : 'từ vựng trọng tâm của mốc'}.`,
      sampleAnswer:
        firstGram?.masterExampleJp ||
        firstVocab?.exampleSentenceJp ||
        '私は毎日日本語を勉強しています。',
      requiredKeywords: [firstVocab?.term || firstGram?.pattern || 'です'].filter(Boolean) as string[]
    };
  }, [quest4?.roleplayDialogues, milestone.title, milestone.id, milestone.communicationContext, grammarPool, vocabPool]);

  const currentScramble = demoScrambles[Math.min(scrambleIdx, demoScrambles.length - 1)];
  const shuffledTokens = useMemo(
    () => (currentScramble ? deterministicShuffle(currentScramble.tokens.map((text, idx) => ({ text, idx })), scrambleIdx + 1) : []),
    [currentScramble, scrambleIdx]
  );

  const speakJapanese = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ja-JP';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const markStepCompleted = (step: DemoQuestStep) => {
    setCompletedSteps(prev => new Set(prev).add(step));
  };

  const handleResetDemo = () => {
    setCompletedSteps(new Set());
    setActiveStep(1);
    setCardIdx(0);
    setCardFlipped(false);
    setMasteredCards(new Set());
    setQuizIdx(0);
    setSelectedOption(null);
    setQuizCorrectCount(0);
    setScrambleIdx(0);
    setPickedTokenIndices([]);
    setScrambleFeedback('idle');
    setScrambleSolvedCount(0);
    setRoleplayInput('');
    setSenseiResult(null);
    setSenseiError(null);
  };

  const handleEvaluateDemoRoleplay = async () => {
    if (!roleplayInput.trim() || evaluating) return;
    setEvaluating(true);
    setSenseiError(null);
    try {
      const result = await aiSenseiService.evaluateSentence({
        milestoneId: milestone.id,
        milestoneTitle: milestone.title || milestone.id,
        dialogueTitle: demoDialogue.title,
        partnerSpeechJp: demoDialogue.partnerSpeechJp,
        learnerPrompt: demoDialogue.learnerPrompt,
        sampleAnswer: demoDialogue.sampleAnswer,
        studentInput: roleplayInput.trim(),
        requiredKeywords: demoDialogue.requiredKeywords,
        whitelistVocabulary: vocabPool.map(v => v.term || v.kanji || '').filter(Boolean).slice(0, 40),
        whitelistGrammar: grammarPool.map(g => g.pattern || g.title || '').filter(Boolean).slice(0, 15)
      });
      setSenseiResult(result);
      if (result.passed) {
        markStepCompleted(4);
      }
    } catch (err: any) {
      setSenseiError(err?.message || 'Không thể chấm điểm AI Sensei lúc này.');
    } finally {
      setEvaluating(false);
    }
  };

  const simulatedXp = Math.round((completedSteps.size / 4) * (Number(xpReward) || 50));
  const simulatedAp = Math.round((completedSteps.size / 4) * (Number(activePointsReward) || 70));

  const currentCard = demoCards[Math.min(cardIdx, demoCards.length - 1)];
  const currentQuiz = demoQuizzes[Math.min(quizIdx, demoQuizzes.length - 1)];

  return (
    <div className="space-y-4">
      {/* Sandbox header & live balance summary */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Play className="w-4 h-4 fill-current" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5 flex-wrap">
                <span>Demo Gameplay Cột Mốc (Sandbox)</span>
                <Badge variant="outline" className="text-[10px] border-emerald-300 bg-white/80 text-emerald-700 dark:bg-slate-900 dark:text-emerald-300">
                  Không ghi tiến độ học viên
                </Badge>
              </div>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                Chơi thử trực tiếp 4 chặng bài học bằng đúng dữ liệu Whitelist, Quests & cấu hình phần thưởng của mốc này.
              </p>
            </div>
          </div>

          <Button type="button" size="sm" variant="outline" onClick={handleResetDemo} className="h-8 text-xs rounded-xl cursor-pointer bg-white dark:bg-slate-900">
            <RotateCcw className="w-3.5 h-3.5 mr-1" /> Chơi lại
          </Button>
        </div>

        {/* Live configured metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-100 dark:border-slate-800">
            <div className="text-[10px] text-slate-400 font-bold uppercase">Thưởng XP mốc</div>
            <div className="font-extrabold text-slate-800 dark:text-white flex items-center gap-1 mt-0.5">
              <Award className="w-3.5 h-3.5 text-emerald-600" />
              <span>{simulatedXp} / {xpReward} XP</span>
            </div>
          </div>
          <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-100 dark:border-slate-800">
            <div className="text-[10px] text-slate-400 font-bold uppercase">Điểm Năng Động</div>
            <div className="font-extrabold text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-0.5">
              <Zap className="w-3.5 h-3.5" />
              <span>{simulatedAp} / {activePointsReward} AP</span>
            </div>
          </div>
          <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-100 dark:border-slate-800">
            <div className="text-[10px] text-slate-400 font-bold uppercase">Nguồn dữ liệu</div>
            <div className="font-bold text-slate-700 dark:text-slate-200 mt-0.5 truncate">
              {vocabPool.length} Từ • {kanjiPool.length} Kanji • {grammarPool.length} NP
            </div>
          </div>
          <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-100 dark:border-slate-800">
            <div className="text-[10px] text-slate-400 font-bold uppercase">Mốc tiên quyết</div>
            <div className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 mt-0.5 truncate">
              {prerequisiteMilestoneId || 'Mở sẵn'}
            </div>
          </div>
        </div>
      </div>

      {/* 4-Quest Step Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { step: 1 as const, label: 'Quest 1: SRS', sub: `${demoCards.length} thẻ`, icon: BookOpen },
          { step: 2 as const, label: 'Quest 2: Quiz', sub: `${demoQuizzes.length} câu`, icon: HelpCircle },
          { step: 3 as const, label: 'Quest 3: Ghép câu', sub: `${demoScrambles.length} câu`, icon: Puzzle },
          { step: 4 as const, label: 'Quest 4: Sensei', sub: 'AI chấm câu', icon: MessageCircle }
        ].map(item => {
          const Icon = item.icon;
          const isCurrent = activeStep === item.step;
          const isDone = completedSteps.has(item.step);
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => setActiveStep(item.step)}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                isCurrent
                  ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <Icon className={`w-4 h-4 ${isCurrent ? 'text-emerald-600' : 'text-slate-400'}`} />
                {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              </div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-white mt-1 truncate">{item.label}</div>
              <div className="text-[10px] text-slate-500 truncate">{item.sub}</div>
            </button>
          );
        })}
      </div>

      {/* QUEST 1: FLASHCARD SRS */}
      {activeStep === 1 && currentCard && (
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-600" />
              {quest1?.title || 'Quest 1: Thẻ Ghi Nhớ SRS'}
            </span>
            <span>
              Thẻ {cardIdx + 1}/{demoCards.length} • Đã thuộc: <strong className="text-emerald-600">{masteredCards.size}</strong>
            </span>
          </div>

          <div
            onClick={() => setCardFlipped(prev => !prev)}
            className="min-h-[190px] p-6 rounded-2xl border-2 border-dashed border-emerald-200 dark:border-emerald-800/70 bg-gradient-to-br from-slate-50 to-emerald-50/40 dark:from-slate-800/70 dark:to-emerald-950/20 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:border-emerald-400 select-none"
          >
            {!cardFlipped ? (
              <>
                <Badge variant="outline" className="mb-3 text-[10px] border-emerald-200 text-emerald-700">
                  {currentCard.itemType === 'KANJI' ? 'CHỮ HÁN (KANJI)' : 'TỪ VỰNG'} • Bấm để lật thẻ
                </Badge>
                <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-wide">
                  {currentCard.term}
                </div>
                {currentCard.reading && (
                  <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mt-1.5">
                    {currentCard.reading}
                  </div>
                )}
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    speakJapanese(currentCard.term);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-400 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600" /> Nghe phát âm
                </button>
              </>
            ) : (
              <>
                {currentCard.sinoVietnamese && (
                  <Badge className="mb-2 bg-amber-100 text-amber-800 border border-amber-200 text-[10px]">
                    Hán Việt: {currentCard.sinoVietnamese}
                  </Badge>
                )}
                <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                  {currentCard.meaning}
                </div>
                {currentCard.exampleJp && (
                  <div className="mt-3 p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs max-w-md">
                    <div className="font-bold text-slate-800 dark:text-white">{currentCard.exampleJp}</div>
                    {currentCard.exampleVi && (
                      <div className="text-slate-500 mt-0.5">{currentCard.exampleVi}</div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setCardFlipped(false);
                setCardIdx(prev => (prev + 1) % demoCards.length);
              }}
              className="rounded-xl cursor-pointer"
            >
              Chưa nhớ — Xem thẻ tiếp
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const nextMastered = new Set(masteredCards).add(currentCard.id);
                setMasteredCards(nextMastered);
                setCardFlipped(false);
                if (nextMastered.size >= Math.min(3, demoCards.length)) {
                  markStepCompleted(1);
                }
                if (cardIdx < demoCards.length - 1) {
                  setCardIdx(prev => prev + 1);
                } else {
                  markStepCompleted(1);
                  setActiveStep(2);
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" /> Đã thuộc (Tiếp theo)
            </Button>
          </div>
        </div>
      )}

      {/* QUEST 2: QUIZ GATEKEEPER */}
      {activeStep === 2 && currentQuiz && (
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold text-slate-800 dark:text-white">
              {quest2?.title || 'Quest 2: Trắc Nghiệm Phản Xạ (Gatekeeper)'}
            </span>
            <span>
              Câu {quizIdx + 1}/{demoQuizzes.length} • Đúng: <strong className="text-emerald-600">{quizCorrectCount}</strong>
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3">
            <div className="min-w-0">
              {currentQuiz.word && (
                <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mb-1">
                  {currentQuiz.word}
                </div>
              )}
              <div className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">{currentQuiz.prompt}</div>
              {currentQuiz.subText && <div className="text-xs text-slate-500 mt-1">{currentQuiz.subText}</div>}
            </div>
            {(currentQuiz.word || currentQuiz.prompt) && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => speakJapanese(currentQuiz.word || currentQuiz.prompt)}
                title="Nghe phát âm tiếng Nhật"
                className="shrink-0 rounded-xl cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-emerald-600" />
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQuiz.options.map((opt, idx) => {
              const isSelected = selectedOption === opt;
              const isCorrect = opt === currentQuiz.correctAnswer;
              let cls = 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-400';
              if (selectedOption) {
                if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                else if (isSelected) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(selectedOption)}
                  onClick={() => {
                    setSelectedOption(opt);
                    if (isCorrect) {
                      setQuizCorrectCount(prev => prev + 1);
                    }
                  }}
                  className={`p-3 rounded-xl border text-left text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center justify-between gap-2 ${cls}`}
                >
                  <span>{opt}</span>
                  {selectedOption && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  {selectedOption && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                </button>
              );
            })}
          </div>

          {selectedOption && (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setSelectedOption(null);
                  if (quizIdx < demoQuizzes.length - 1) {
                    setQuizIdx(prev => prev + 1);
                  } else {
                    markStepCompleted(2);
                    setActiveStep(3);
                  }
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer"
              >
                {quizIdx < demoQuizzes.length - 1 ? 'Câu tiếp theo ➔' : 'Hoàn thành Quest 2 → Quest 3'}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* QUEST 3: GRAMMAR SCRAMBLE */}
      {activeStep === 3 && currentScramble && (
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold text-slate-800 dark:text-white">
              {quest3?.title || 'Quest 3: Ghép Câu Ngữ Pháp'}
            </span>
            <span>
              Câu {scrambleIdx + 1}/{demoScrambles.length} • Đạt: <strong className="text-emerald-600">{scrambleSolvedCount}</strong>
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-xs">
            <div className="font-bold text-amber-900 dark:text-amber-300">Nghĩa cần ghép:</div>
            <div className="text-sm font-extrabold text-slate-800 dark:text-white mt-0.5">{currentScramble.translation}</div>
          </div>

          {/* Answer drop zone */}
          <div className="min-h-[58px] p-3 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 flex flex-wrap gap-2 items-center">
            {pickedTokenIndices.length === 0 ? (
              <span className="text-xs text-slate-400">Bấm các mảnh từ bên dưới theo đúng thứ tự câu tiếng Nhật...</span>
            ) : (
              pickedTokenIndices.map((shufflePos, orderPos) => {
                const tokenObj = shuffledTokens[shufflePos];
                return (
                  <button
                    key={`${shufflePos}_${orderPos}`}
                    type="button"
                    onClick={() => {
                      setPickedTokenIndices(prev => prev.filter((_, i) => i !== orderPos));
                      setScrambleFeedback('idle');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-bold shadow-xs cursor-pointer hover:bg-emerald-700"
                  >
                    {tokenObj?.text}
                  </button>
                );
              })
            )}
          </div>

          {/* Shuffled token chips */}
          <div className="flex flex-wrap gap-2">
            {shuffledTokens.map((tok, shufflePos) => {
              const used = pickedTokenIndices.includes(shufflePos);
              return (
                <button
                  key={shufflePos}
                  type="button"
                  disabled={used}
                  onClick={() => {
                    setPickedTokenIndices(prev => [...prev, shufflePos]);
                    setScrambleFeedback('idle');
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-sm font-bold transition-all ${
                    used
                      ? 'border-slate-200 bg-slate-100 text-slate-300 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-600 cursor-not-allowed'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-white hover:border-emerald-500 cursor-pointer'
                  }`}
                >
                  {tok.text}
                </button>
              );
            })}
          </div>

          {scrambleFeedback !== 'idle' && (
            <div
              className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                scrambleFeedback === 'correct'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {scrambleFeedback === 'correct' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Chính xác! Đáp án: {currentScramble.original}</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>Chưa khớp thứ tự. Đáp án chuẩn: {currentScramble.original}</span>
                </>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPickedTokenIndices([]);
                setScrambleFeedback('idle');
              }}
              className="rounded-xl cursor-pointer"
            >
              Xếp lại
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={pickedTokenIndices.length === 0}
                onClick={() => {
                  const built = pickedTokenIndices.map(p => shuffledTokens[p]?.text || '').join('');
                  const normalize = (s: string) => s.replace(/[\s。、.!？?]/g, '');
                  const ok = normalize(built) === normalize(currentScramble.original);
                  setScrambleFeedback(ok ? 'correct' : 'wrong');
                  if (ok) {
                    setScrambleSolvedCount(prev => prev + 1);
                  }
                }}
                className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl cursor-pointer"
              >
                Kiểm tra câu
              </Button>
              {scrambleFeedback === 'correct' && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setPickedTokenIndices([]);
                    setScrambleFeedback('idle');
                    if (scrambleIdx < demoScrambles.length - 1) {
                      setScrambleIdx(prev => prev + 1);
                    } else {
                      markStepCompleted(3);
                      setActiveStep(4);
                    }
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer"
                >
                  {scrambleIdx < demoScrambles.length - 1 ? 'Câu tiếp ➔' : 'Qua Quest 4 (AI Sensei)'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUEST 4: ROLEPLAY & AI SENSEI */}
      {activeStep === 4 && (
        <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              {demoDialogue.title}
            </span>
            <Badge variant="outline" className="text-[10px] border-indigo-200 bg-indigo-50 text-indigo-700">
              AI Sensei Whitelist Check
            </Badge>
          </div>

          <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2">
            <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
              {demoDialogue.partnerName} · {demoDialogue.partnerRole}
            </div>
            <div className="text-sm font-extrabold text-slate-900 dark:text-white">{demoDialogue.partnerSpeechJp}</div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => speakJapanese(demoDialogue.partnerSpeechJp)}
                className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:underline cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" /> Nghe Sensei
              </button>
              <button
                type="button"
                onClick={() => setShowPartnerVi(prev => !prev)}
                className="text-xs font-semibold text-slate-500 hover:underline cursor-pointer"
              >
                {showPartnerVi ? 'Ẩn nghĩa' : 'Xem nghĩa tiếng Việt'}
              </button>
            </div>
            {showPartnerVi && (
              <div className="text-xs italic text-sky-800 dark:text-sky-300 pt-1 border-t border-sky-200/70">
                {demoDialogue.partnerSpeechVi}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Yêu cầu cho học viên: <span className="font-semibold text-slate-900 dark:text-white">{demoDialogue.learnerPrompt}</span>
            </div>
            <textarea
              rows={3}
              value={roleplayInput}
              onChange={e => setRoleplayInput(e.target.value)}
              placeholder="Nhập câu tiếng Nhật thử nghiệm (hoặc bấm Điền câu mẫu để test nhanh)..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowSample(prev => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:underline cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" /> {showSample ? 'Ẩn câu mẫu' : 'Xem câu mẫu'}
                </button>
                <button
                  type="button"
                  onClick={() => setRoleplayInput(demoDialogue.sampleAnswer)}
                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Điền nhanh câu mẫu
                </button>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={!roleplayInput.trim() || evaluating}
                onClick={handleEvaluateDemoRoleplay}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 mr-1.5" />
                {evaluating ? 'AI Sensei đang chấm...' : 'Chấm thử với AI Sensei'}
              </Button>
            </div>
            {showSample && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                Câu mẫu tham khảo: <strong className="text-slate-900 dark:text-white">{demoDialogue.sampleAnswer}</strong>
              </div>
            )}
          </div>

          {senseiError && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
              {senseiError}
            </div>
          )}

          {senseiResult && (
            <div
              className={`p-3.5 rounded-2xl border space-y-2 text-xs ${
                senseiResult.passed
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Điểm AI Sensei: {senseiResult.evaluatedScore}/10 ({senseiResult.passed ? 'ĐẠT' : 'CHƯA ĐẠT'})
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {senseiResult.source} · {senseiResult.model}
                </Badge>
              </div>
              <p className="text-slate-700 dark:text-slate-200">{senseiResult.pedagogicalFeedback}</p>
              {senseiResult.particleErrors.length > 0 && (
                <ul className="list-disc pl-4 text-rose-700 dark:text-rose-300 space-y-0.5">
                  {senseiResult.particleErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
              {senseiResult.naturalExpressionSuggestion && (
                <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-700">
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">Gợi ý tự nhiên: </span>
                  <span className="font-semibold text-slate-900 dark:text-white">{senseiResult.naturalExpressionSuggestion}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* All 4 Quests Demo Cleared Celebration */}
      {completedSteps.size === 4 && (
        <div className="p-4 rounded-2xl bg-emerald-600 text-white flex items-center justify-between gap-3 shadow-md">
          <div>
            <div className="text-sm font-extrabold">Hoàn tất Demo 4/4 Quests của cột mốc!</div>
            <div className="text-xs text-emerald-100">
              Mô phỏng thưởng: +{xpReward} XP · +{activePointsReward} AP (không ghi vào hồ sơ học viên).
            </div>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={handleResetDemo} className="bg-white text-emerald-700 hover:bg-emerald-50 border-0 rounded-xl cursor-pointer shrink-0">
            Chạy lại Demo
          </Button>
        </div>
      )}
    </div>
  );
};
