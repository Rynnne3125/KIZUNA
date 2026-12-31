import { db } from '../../config/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { authService } from './authService';
import { fetchWithBackendJwt } from './backendFetch';
import { fetchPublicSystemStatus } from './systemStatusService';

export interface AiExamExplainResult {
  questionId: string;
  reason: string;
  optionsMeaning: string[];
  kanjiTips: string;
  sentenceTranslation: string;
  model?: string;
  source?: string;
}

export interface AiSenseiEvaluationResult {
  milestoneId?: string;
  milestoneTitle?: string;
  studentInput: string;
  evaluatedScore: number;
  passed: boolean;
  whitelistCompliant: boolean;
  matchedWhitelistTerms?: string[];
  particleErrors: string[];
  pedagogicalFeedback: string;
  naturalExpressionSuggestion: string;
  model: string;
  source: 'GEMINI_LIVE' | 'GEMINI_PRO' | 'LOCAL_LLM' | 'WHITELIST_FALLBACK' | 'LOCAL_CLIENT';
  evaluationEngine?: 'GEMINI_LIVE' | 'GEMINI_PRO' | 'LOCAL_LLM' | 'RULE_ENGINE_LOCAL';
  ruleEngineVersion?: string;
  totalTokens?: number;
  latencyMs: number;
}

export interface RoleplayTurnMessage {
  role: 'SENSEI' | 'USER';
  text: string;
}

export interface RoleplaySessionSummary {
  averageScore: number;
  totalTurns: number;
  repeatedErrors: string[];
  goodVocabularyUsed: string[];
  recommendedSrsTerms: string[];
  naturalnessComment: string;
}

export interface RoleplayTurnResponse {
  turnNumber: number;
  maxTurns: number;
  turnScore: number;
  replyJp: string;
  replyReading?: string;
  replyVi: string;
  turnFeedbackVi: string;
  betterPhrasingJp?: string;
  betterPhrasingVi?: string;
  nextHintJp?: string;
  nextHintVi?: string;
  coachMode?: 'AI_LIVE' | 'LOCAL_LLM' | 'OFFLINE_TUTOR';
  particleErrors: string[];
  matchedWhitelistTerms?: string[];
  completedGoals: string[];
  remainingGoals: string[];
  sessionCompleted: boolean;
  source: string;
  model: string;
  latencyMs: number;
  finalSummary?: RoleplaySessionSummary;
}

export interface SampleDialogueLine {
  speaker: 'female' | 'male';
  speakerName: string;
  textJp: string;
  readingJp: string;
  meaningVi: string;
  focusTag: string;
}

export interface SampleDialogueResponse {
  scenarioSummaryVi: string;
  lines: SampleDialogueLine[];
  cached?: boolean;
  coachMode?: 'AI_LIVE' | 'LOCAL_LLM' | 'CURATED_LESSON' | 'OFFLINE_TUTOR';
}

export interface SubmitAiAppealPayload {
  milestoneId: string;
  milestoneTitle: string;
  questTitle?: string;
  promptText: string;
  studentInput: string;
  aiFeedback: string;
  aiScore: number;
  studentReason: string;
  modelVersion?: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const RULE_ENGINE_VERSION = '1.1.0';
const MAX_STUDENT_INPUT_LENGTH = 500;

/**
 * Deterministic rule engine aligned with backend SenseiLocalEvaluator (v1.1.0).
 */
function evaluateLocally(params: {
  milestoneId?: string;
  milestoneTitle?: string;
  studentInput: string;
  sampleAnswer?: string;
  requiredKeywords?: string[];
  whitelistVocabulary?: string[];
}): AiSenseiEvaluationResult {
  const started = performance.now();
  const rawInput = params.studentInput.trim();
  const input = rawInput.length > MAX_STUDENT_INPUT_LENGTH
    ? rawInput.slice(0, MAX_STUDENT_INPUT_LENGTH)
    : rawInput;
  const particleErrors: string[] = [];
  const matchedWhitelistTerms: string[] = [];

  const isBlank = input.length === 0;
  const isTooLong = rawInput.length > MAX_STUDENT_INPUT_LENGTH;
  const hasJapanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(input);
  const hasVietnameseDiacritics = /[À-ỹ]/.test(input);
  const hasLongLatinRun = /[A-Za-zÀ-ỹ]{4,}/.test(input);
  const hasPolite = /(です|ます|ました|ません|ください|ありがとう|おはよう|こんにちは|よろしく)/.test(input);
  const required = params.requiredKeywords || [];
  const hasRequired = required.length === 0 || required.some(k => k && input.includes(k));

  (params.whitelistVocabulary || []).forEach(term => {
    if (term && term.length >= 1 && input.includes(term) && !matchedWhitelistTerms.includes(term)) {
      matchedWhitelistTerms.push(term);
    }
  });

  if (isBlank) {
    particleErrors.push('Vui lòng nhập câu trả lời bằng tiếng Nhật trước khi gửi chấm.');
  } else if (!hasJapanese) {
    particleErrors.push('Vui lòng nhập câu bằng chữ tiếng Nhật (Hiragana / Katakana / Kanji), tránh chỉ dùng Romaji hoặc tiếng Việt.');
  } else {
    if (isTooLong) {
      particleErrors.push('Câu trả lời vượt quá 500 ký tự nên chỉ chấm phần đầu câu.');
    }
    if (hasVietnameseDiacritics || hasLongLatinRun) {
      particleErrors.push('Phát hiện chữ tiếng Việt/Latin xen lẫn trong câu tiếng Nhật. Hãy chuyển toàn bộ sang chữ Nhật.');
    }
    if (input.includes('私わ') || input.includes('わたしわ')) {
      particleErrors.push('Lỗi trợ từ chủ đề: dùng 「は」 thay vì 「わ」 sau 「私／わたし」.');
    }
    if (input.includes('行きます') && input.includes('を') && !input.includes('へ') && !input.includes('に')) {
      particleErrors.push('Động từ 「行きます」 đi với trợ từ chỉ hướng 「へ」 hoặc 「に」 thay vì 「を」.');
    }
    if (/(はは|をを|にに|がが|でで)/.test(input)) {
      particleErrors.push('Phát hiện lặp trợ từ liên tiếp không tự nhiên trong câu.');
    }
    if (
      input.length >= 6 &&
      !/[はがをにでのへ]/.test(input) &&
      !/(おはよう|初めまして|はじめまして|ありがとう|こんにちは)/.test(input)
    ) {
      particleErrors.push('Câu còn thiếu trợ từ liên kết (như は / が / を / に / で / へ) giữa các thành phần.');
    }
  }

  let score: number;
  if (isBlank) {
    score = 0;
  } else if (!hasJapanese) {
    score = 2;
  } else {
    score = 4;
    if (input.length >= 4) score += 1;
    if (hasPolite) score += 2;
    if (hasRequired) score += 2;
    if (matchedWhitelistTerms.length > 0) score += 1;
    score -= Math.min(3, particleErrors.length * 2);
    score = Math.max(1, Math.min(10, score));
  }

  const passed = !isBlank && score >= 6;
  const feedbackParts: string[] = [];
  if (isBlank) {
    feedbackParts.push('Chưa có nội dung để đánh giá.');
  } else if (!hasJapanese) {
    feedbackParts.push('Câu trả lời chưa sử dụng ký tự tiếng Nhật. Hãy chuyển bàn phím sang Hiragana/Kanji để luyện viết.');
  } else if (passed) {
    feedbackParts.push('Tốt lắm! Câu viết đúng sắc thái lịch sự và phù hợp ngữ cảnh cột mốc.');
    if (matchedWhitelistTerms.length > 0) {
      feedbackParts.push(`(Đã vận dụng tốt từ Whitelist: ${matchedWhitelistTerms.slice(0, 3).join(', ')})`);
    }
    if (particleErrors.length > 0) {
      feedbackParts.push('Lưu ý nhỏ về trợ từ/cấu trúc để câu tự nhiên hơn.');
    }
  } else {
    feedbackParts.push('Câu viết cần chỉnh sửa thêm.');
    if (!hasRequired && required.length > 0) {
      feedbackParts.push(`Hãy vận dụng mẫu câu trọng tâm [${required.join(' / ')}].`);
    }
    if (!hasPolite) {
      feedbackParts.push('Nên dùng đuôi câu lịch sự (〜です / 〜ます).');
    }
    if (particleErrors.length > 0) {
      feedbackParts.push(particleErrors[0]);
    }
  }

  let suggestion: string;
  if (isBlank || !hasJapanese) {
    suggestion = params.sampleAnswer || 'すみません、もう一度お願いします。';
  } else {
    let polished = input
      .replace(/私わ/g, '私は')
      .replace(/わたしわ/g, 'わたしは')
      .replace(/はは/g, 'は')
      .replace(/をを/g, 'を')
      .replace(/にに/g, 'に')
      .replace(/がが/g, 'が')
      .replace(/でで/g, 'で');
    if (polished.includes('行きます') && polished.includes('を') && !polished.includes('へ') && !polished.includes('に')) {
      polished = polished.replace('を', 'へ');
    }
    if (!hasPolite && !/(です|ます)[。？！?!]?$/.test(polished)) {
      polished = polished.replace(/[。？！?!]+$/, '') + 'です。';
    } else if (!/[。？！?!]$/.test(polished)) {
      polished = `${polished}。`;
    }
    suggestion = polished;
  }

  return {
    milestoneId: params.milestoneId,
    milestoneTitle: params.milestoneTitle,
    studentInput: input,
    evaluatedScore: score,
    passed,
    whitelistCompliant: hasJapanese && (matchedWhitelistTerms.length > 0 || hasRequired),
    matchedWhitelistTerms,
    particleErrors,
    pedagogicalFeedback: feedbackParts.join(' '),
    naturalExpressionSuggestion: suggestion,
    model: 'kizuna-whitelist-local',
    source: 'LOCAL_CLIENT',
    evaluationEngine: 'RULE_ENGINE_LOCAL',
    ruleEngineVersion: RULE_ENGINE_VERSION,
    latencyMs: Math.max(12, Math.round(performance.now() - started))
  };
}

export const aiSenseiService = {
  /**
   * Evaluate a learner's free-written Japanese sentence via Spring Boot Gemini endpoint,
   * falling back to the deterministic local whitelist/particle evaluator when offline.
   */
  async evaluateSentence(params: {
    provider?: 'AUTO' | 'GEMINI' | 'GEMINI_PRO' | 'LOCAL_LLM';
    milestoneId: string;
    milestoneTitle: string;
    dialogueTitle?: string;
    partnerSpeechJp?: string;
    learnerPrompt?: string;
    sampleAnswer?: string;
    studentInput: string;
    requiredKeywords?: string[];
    whitelistVocabulary?: string[];
    whitelistGrammar?: string[];
  }): Promise<AiSenseiEvaluationResult> {
    const sysStatus = await fetchPublicSystemStatus();
    if (!sysStatus.aiSenseiEnabled) {
      throw new Error('Tính năng chấm viết câu AI Sensei Quest 4 hiện đang tạm tắt bởi Quản trị viên.');
    }

    const provider = params.provider ?? 'AUTO';
    const requestBody = { ...params, provider };
    const endpoint = `${API_BASE_URL}/api/v1/ai/sensei/evaluate`;
    if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
      try {
        const jwt = authService.getBackendJwt();
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(jwt ? { Authorization: `Bearer ${jwt}` } : {})
          },
          body: JSON.stringify(requestBody),
          signal: AbortSignal.timeout(provider === 'LOCAL_LLM' ? 60000 : 20000)
        });
        if (res.status === 503) {
          const errJson = await res.json().catch(() => null);
          throw new Error(errJson?.message || 'Tính năng chấm viết câu AI Sensei Quest 4 hiện đang tạm tắt bởi Quản trị viên.');
        }
        if (res.ok) {
          const envelope = await res.json();
          const data = envelope?.data;
          if (data && typeof data.evaluatedScore === 'number') {
            return {
              milestoneId: data.milestoneId || params.milestoneId,
              milestoneTitle: data.milestoneTitle || params.milestoneTitle,
              studentInput: data.studentInput || params.studentInput,
              evaluatedScore: data.evaluatedScore,
              passed: Boolean(data.passed),
              whitelistCompliant: data.whitelistCompliant !== false,
              matchedWhitelistTerms: Array.isArray(data.matchedWhitelistTerms) ? data.matchedWhitelistTerms : [],
              particleErrors: Array.isArray(data.particleErrors) ? data.particleErrors : [],
              pedagogicalFeedback: data.pedagogicalFeedback || 'Bài làm hợp lệ.',
              naturalExpressionSuggestion: data.naturalExpressionSuggestion || params.sampleAnswer || params.studentInput,
              model: data.model || 'gemini-3.5-flash-lite',
              source: data.source || 'GEMINI_LIVE',
              evaluationEngine: data.evaluationEngine || (data.source === 'WHITELIST_FALLBACK' ? 'RULE_ENGINE_LOCAL' : data.source),
              ruleEngineVersion: data.ruleEngineVersion,
              totalTokens: typeof data.totalTokens === 'number' ? data.totalTokens : undefined,
              latencyMs: Number(data.latencyMs || 0)
            };
          }
        }
      } catch (err: any) {
        if (err instanceof Error && err.message.includes('tạm tắt bởi Quản trị viên')) {
          throw err;
        }
        // Fallback to local Whitelist evaluator when backend is unreachable
      }
    }

    return evaluateLocally(params);
  },

  /**
   * Submit a learner grading appeal to both the Spring Boot audit queue and Firestore.
   */
  async submitAppeal(payload: SubmitAiAppealPayload): Promise<{ ok: boolean; id: string; error?: string }> {
    const sysStatus = await fetchPublicSystemStatus();
    if (!sysStatus.aiSenseiEnabled) {
      return {
        ok: false,
        id: '',
        error: 'Tính năng khiếu nại AI Quest 4 hiện đang tạm tắt bởi Quản trị viên.'
      };
    }

    const currentUser = authService.getCurrentUser();
    const userId = currentUser?.id || 'anonymous';
    const username = currentUser?.username || currentUser?.fullName || currentUser?.email || 'hocvien';
    const nowIso = new Date().toISOString();
    let auditId = `audit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    // 1. Gửi lên Backend Spring Boot API
    try {
      const jwt = authService.getBackendJwt();
      const res = await fetch(`${API_BASE_URL}/api/v1/ai/appeals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(jwt ? { Authorization: `Bearer ${jwt}` } : {})
        },
        body: JSON.stringify({
          userId,
          username,
          milestoneId: payload.milestoneId,
          milestoneTitle: payload.milestoneTitle,
          questTitle: payload.questTitle || 'Quest 4: Thực hành viết câu AI Sensei',
          promptText: payload.promptText,
          studentInput: payload.studentInput,
          aiFeedback: payload.aiFeedback,
          aiScore: payload.aiScore,
          studentReason: payload.studentReason,
          ...(payload.modelVersion ? { modelVersion: payload.modelVersion } : {})
        }),
        signal: AbortSignal.timeout(5000)
      });
      if (res.status === 503) {
        const errJson = await res.json().catch(() => null);
        return {
          ok: false,
          id: '',
          error: errJson?.message || 'Tính năng khiếu nại AI Quest 4 hiện đang tạm tắt bởi Quản trị viên.'
        };
      }
      if (res.ok) {
        const envelope = await res.json();
        if (envelope?.data?.id) {
          auditId = envelope.data.id;
        }
      }
    } catch {
      // Continue to persist to Firestore so Admin sees the appeal even without backend
    }

    // 2. Đồng bộ trực tiếp vào Firestore `ai_evaluation_audits`
    if (db) {
      try {
        await setDoc(doc(db, 'ai_evaluation_audits', auditId), {
          id: auditId,
          userId,
          username,
          milestoneId: payload.milestoneId,
          milestoneTitle: payload.milestoneTitle,
          questTitle: payload.questTitle || 'Quest 4: Thực hành viết câu AI Sensei',
          promptText: payload.promptText,
          studentInput: payload.studentInput,
          userSubmission: payload.studentInput,
          aiResponse: payload.aiFeedback,
          aiFeedback: payload.aiFeedback,
          aiScore: payload.aiScore,
          studentReason: payload.studentReason,
          studentAppealReason: payload.studentReason,
          status: 'PENDING',
          submittedAt: nowIso,
          createdAt: Date.now()
        });
      } catch (err) {
        console.warn('[AiSenseiService] Firestore appeal write error:', err);
      }
    }

    return { ok: true, id: auditId };
  },

  async getSampleDialogue(params: {
    milestoneId: string;
    milestoneTitle?: string;
    scenarioTitle?: string;
    scenarioContext?: string;
    partnerOpeningJp?: string;
    partnerOpeningVi?: string;
    sampleAnswer?: string;
    jlptLevel?: string;
    femaleName?: string;
    maleName?: string;
    vocabulary?: string[];
    grammar?: string[];
    requiredKeywords?: string[];
  }): Promise<SampleDialogueResponse> {
    if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
      try {
        const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/ai/sensei/sample-dialogue`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
          signal: AbortSignal.timeout(22000)
        });
        if (res.ok) {
          const envelope = await res.json();
          const data = envelope?.data as SampleDialogueResponse | undefined;
          if (data && Array.isArray(data.lines) && data.lines.length >= 2) {
            return data;
          }
        }
      } catch {
        // Fall through to lesson-grounded local sample dialogue
      }
    }

    const femaleName = params.femaleName || 'Aoi (葵)';
    const maleName = params.maleName || 'Haruto (陽翔)';
    return {
      scenarioSummaryVi: 'Đoạn hội thoại làm quen ngắn giữa Haruto và Aoi có đủ mở đầu, hỏi đáp và kết thúc lịch sự.',
      coachMode: 'OFFLINE_TUTOR',
      lines: [
        {
          speaker: 'male',
          speakerName: maleName,
          textJp: 'はじめまして！はるとです。よろしく おねがいします。',
          readingJp: 'はじめまして！はるとです。よろしく おねがいします。',
          meaningVi: 'Rất vui được gặp bạn! Tôi là Haruto. Mong được bạn giúp đỡ.',
          focusTag: 'はじめまして'
        },
        {
          speaker: 'female',
          speakerName: femaleName,
          textJp: 'はじめまして、あおいです。ベトナムから きました。',
          readingJp: 'はじめまして、あおいです。ベトナムから きました。',
          meaningVi: 'Rất vui được gặp anh, tôi là Aoi. Tôi đến từ Việt Nam.',
          focusTag: '〜から きました'
        },
        {
          speaker: 'male',
          speakerName: maleName,
          textJp: 'そうなんですね！ベトナムの どちらですか。',
          readingJp: 'そうなんですね！ベトナムの どちらですか。',
          meaningVi: 'Ra là vậy nhỉ! Bạn ở vùng nào của Việt Nam thế?',
          focusTag: '〜ですか'
        },
        {
          speaker: 'female',
          speakerName: femaleName,
          textJp: 'ハノイです。どうぞ よろしく おねがいします！',
          readingJp: 'ハノイです。どうぞ よろしく おねがいします！',
          meaningVi: 'Tôi ở Hà Nội ạ. Rất mong được anh chỉ giáo!',
          focusTag: 'よろしく おねがいします'
        }
      ]
    };
  },

  async evaluateRoleplayTurn(params: {
    milestoneId: string;
    milestoneTitle: string;
    scenarioTitle: string;
    partnerName?: string;
    partnerRole?: string;
    partnerGender?: 'female' | 'male';
    learnerRole?: 'female' | 'male';
    jlptLevel?: string;
    partnerOpeningJp?: string;
    partnerOpeningVi?: string;
    learnerPrompt?: string;
    sampleAnswer?: string;
    studentInput: string;
    turnNumber: number;
    maxTurns: number;
    goals: string[];
    completedGoals: string[];
    requiredKeywords?: string[];
    whitelistVocabulary?: string[];
    whitelistGrammar?: string[];
    history: RoleplayTurnMessage[];
    sampleDialogue?: RoleplayTurnMessage[];
    priorScores: number[];
    priorErrors: string[];
  }): Promise<RoleplayTurnResponse> {
    if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
      try {
        const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/ai/sensei/roleplay-turn`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
          signal: AbortSignal.timeout(25000)
        });
        if (res.status === 503) {
          const errJson = await res.json().catch(() => null);
          throw new Error(errJson?.message || 'Tính năng luyện hội thoại hiện đang tạm tắt.');
        }
        if (res.ok) {
          const envelope = await res.json();
          if (envelope?.data?.replyJp) {
            return envelope.data as RoleplayTurnResponse;
          }
        }
      } catch (err: any) {
        if (err instanceof Error && err.message.includes('tạm tắt')) throw err;
      }
    }

    // Offline client-side stateful fallback aligned with backend RoleplaySessionService
    const localEval = evaluateLocally({
      milestoneId: params.milestoneId,
      milestoneTitle: params.milestoneTitle,
      studentInput: params.studentInput,
      sampleAnswer: params.sampleAnswer,
      requiredKeywords: params.requiredKeywords,
      whitelistVocabulary: params.whitelistVocabulary
    });
    const text = params.studentInput.trim();
    const isQuestion = /[か？?]|どこ|いくら|何/.test(text);
    const hasGreeting = /はじめまして|初めまして|こんにちは|おはよう|すみません/.test(text);
    const hasClosing = /ありがとう|よろしく|失礼|また/.test(text);
    const completed = [...params.completedGoals];
    const remainingBefore = params.goals.filter(g => !completed.includes(g));
    if (remainingBefore.length > 0 && localEval.evaluatedScore >= 6) {
      completed.push(remainingBefore[0]);
    }
    const remaining = params.goals.filter(g => !completed.includes(g));
    const sessionCompleted = remaining.length === 0 || params.turnNumber >= params.maxTurns;
    const replyJp = isQuestion
      ? 'いい質問ですね！もちろん大丈夫です。もう少し教えてください。'
      : hasGreeting
      ? 'はい、よろしくお願いします！今日はどのようなご用件ですか。'
      : hasClosing || sessionCompleted
      ? 'ありがとうございました！とても上手な会話でした。'
      : 'わかりました！続けてもう一言、具体的に話してみてください。';
    const replyVi = isQuestion
      ? 'Câu hỏi hay đấy! Tất nhiên là được. Bạn nói cụ thể thêm nhé.'
      : hasGreeting
      ? 'Rất vui được trò chuyện! Hôm nay bạn cần trao đổi việc gì nhỉ?'
      : hasClosing || sessionCompleted
      ? 'Cảm ơn bạn! Cuộc hội thoại rất tốt.'
      : 'Mình hiểu rồi! Bạn thử nói tiếp thêm một câu cụ thể nhé.';
    const allScores = [...params.priorScores, localEval.evaluatedScore];
    const avg = Math.round((allScores.reduce((a, b) => a + b, 0) / allScores.length) * 10) / 10;
    return {
      turnNumber: params.turnNumber,
      maxTurns: params.maxTurns,
      turnScore: localEval.evaluatedScore,
      replyJp,
      replyReading: '',
      replyVi,
      turnFeedbackVi: localEval.pedagogicalFeedback.replace(/Whitelist/gi, 'từ vựng bài học'),
      betterPhrasingJp: localEval.naturalExpressionSuggestion !== text ? localEval.naturalExpressionSuggestion : '',
      betterPhrasingVi: localEval.naturalExpressionSuggestion !== text ? 'Gợi ý cách nói tự nhiên và lịch sự hơn.' : '',
      nextHintJp: sessionCompleted ? '' : (params.sampleAnswer || 'ありがとうございます。よろしくお願いします。'),
      nextHintVi: sessionCompleted ? '' : 'Bạn có thể đáp lại ngắn gọn, lịch sự rồi cảm ơn.',
      coachMode: 'OFFLINE_TUTOR',
      particleErrors: localEval.particleErrors,
      matchedWhitelistTerms: localEval.matchedWhitelistTerms,
      completedGoals: completed,
      remainingGoals: remaining,
      sessionCompleted,
      source: 'LOCAL_CLIENT',
      model: 'kizuna-roleplay-local',
      latencyMs: localEval.latencyMs,
      finalSummary: sessionCompleted
        ? {
            averageScore: avg,
            totalTurns: params.turnNumber,
            repeatedErrors: [...params.priorErrors, ...localEval.particleErrors].slice(0, 3),
            goodVocabularyUsed: localEval.matchedWhitelistTerms || [],
            recommendedSrsTerms: (localEval.matchedWhitelistTerms || params.requiredKeywords || []).slice(0, 5),
            naturalnessComment: avg >= 7 ? 'Hội thoại mạch lạc và đúng sắc thái lịch sự.' : 'Cần luyện thêm trợ từ và đuôi câu lịch sự.'
          }
        : undefined
    };
  },

  async explainExamQuestion(params: {
    questionId: string;
    examId?: string;
    level?: string;
    sectionTitle?: string;
    questionText: string;
    passageContext?: string;
    options: string[];
    correctAnswer: string;
  }): Promise<AiExamExplainResult | null> {
    const safeId = params.questionId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const localKey = `kizuna_ai_exam_exp_v2_${safeId}`;
    try {
      const local = localStorage.getItem(localKey);
      if (local) return JSON.parse(local) as AiExamExplainResult;
    } catch {}

    // 1. Check shared Firestore cache first
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'exam_ai_explanations_v2', safeId));
        if (snap.exists()) {
          const data = snap.data() as AiExamExplainResult;
          try { localStorage.setItem(localKey, JSON.stringify(data)); } catch {}
          return data;
        }
      } catch {}
    }

    // 2. Call Spring Boot Gemini API (also saves back into Firestore cache)
    const jwt = authService.getBackendJwt();
    const res = await fetch(`${API_BASE_URL}/api/v1/ai/exam/explain`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(jwt ? { Authorization: `Bearer ${jwt}` } : {})
      },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(25000)
    });
    if (!res.ok) {
      throw new Error(`AI Sensei HTTP ${res.status}`);
    }
    const envelope = await res.json();
    const data = envelope?.data as AiExamExplainResult | undefined;
    if (!data || !data.reason) {
      throw new Error('Không nhận được phân tích hợp lệ từ AI Sensei');
    }
    try { localStorage.setItem(localKey, JSON.stringify(data)); } catch {}
    return data;
  }
};
