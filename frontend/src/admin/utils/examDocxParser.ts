import type { Exam, QuestionSet, ExamQuestion } from '../../user/types/kizuna';
import { friendlyJapaneseToHtml } from './jpRichText';

export interface ParsedDocxExamResult {
  exam: Exam;
  warnings: string[];
  paragraphCount: number;
}

/**
 * Extracts `word/document.xml` from a `.docx` ArrayBuffer using native browser/Node
 * `DecompressionStream('deflate-raw')` without requiring any third-party ZIP library.
 */
export async function extractDocxDocumentXml(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from the end of file
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('File tải lên không phải định dạng .docx (ZIP) hợp lệ.');
  }

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');

  let pos = cdOffset;
  for (let i = 0; i < cdEntries; i++) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);

    const fileName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    if (fileName === 'word/document.xml') {
      if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
        throw new Error('Cấu trúc ZIP của file .docx bị lỗi (local header).');
      }
      const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
      const compressedData = bytes.subarray(dataStart, dataStart + compressedSize);

      if (compressionMethod === 0) {
        return decoder.decode(compressedData);
      }
      if (compressionMethod === 8) {
        if (typeof DecompressionStream === 'undefined') {
          throw new Error('Trình duyệt không hỗ trợ DecompressionStream để giải nén .docx.');
        }
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        const writePromise = writer.write(compressedData).then(() => writer.close());
        const reader = ds.readable.getReader();
        const chunks: Uint8Array[] = [];
        let totalLen = 0;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            totalLen += value.byteLength;
          }
        }
        await writePromise;
        const merged = new Uint8Array(totalLen);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        return decoder.decode(merged);
      }
      throw new Error(`Phương thức nén ZIP (${compressionMethod}) trong .docx chưa được hỗ trợ.`);
    }
  }

  throw new Error('Không tìm thấy word/document.xml bên trong file .docx.');
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * Extracts paragraphs from OOXML `word/document.xml`, preserving Word `<w:u>`
 * underline formatting as `__...__` so the rich-text converter turns it into `<u>...</u>`.
 */
export function extractParagraphsFromDocumentXml(xml: string): string[] {
  const paragraphs: string[] = [];
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const pBody = pMatch[1];
    const rRegex = /<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g;
    let rMatch: RegExpExecArray | null;
    let line = '';

    while ((rMatch = rRegex.exec(pBody)) !== null) {
      const rBody = rMatch[1];
      const hasUnderline = /<w:u\b(?![^>]*w:val="none")[^>]*\/?>/i.test(rBody);
      let runText = '';
      const tRegex = /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>/g;
      let tMatch: RegExpExecArray | null;
      while ((tMatch = tRegex.exec(rBody)) !== null) {
        if (tMatch[0].startsWith('<w:tab')) {
          runText += ' ';
        } else if (tMatch[0].startsWith('<w:br')) {
          runText += '\n';
        } else if (tMatch[1] !== undefined) {
          runText += decodeXmlEntities(tMatch[1]);
        }
      }
      if (!runText) continue;
      if (hasUnderline && runText.trim().length > 0) {
        line += `__${runText}__`;
      } else {
        line += runText;
      }
    }

    // Merge adjacent underline runs like __日本____語__ -> __日本語__
    line = line.replace(/____/g, '');
    paragraphs.push(line.trim());
  }

  return paragraphs;
}

function normalizeAnswerId(raw: string): string {
  const clean = raw.trim().toUpperCase();
  if (/^[1-4]$/.test(clean)) return clean;
  const letterMap: Record<string, string> = { A: '1', B: '2', C: '3', D: '4' };
  if (letterMap[clean]) return letterMap[clean];
  const digit = clean.match(/[1-4]/);
  return digit ? digit[0] : '1';
}

function isPlaceholderUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) return true;
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) return true;
  return !/^https?:\/\//i.test(trimmed);
}

/**
 * Parses structured JLPT exam lines (from `.docx` or plain text) into a KIZUNA `Exam`.
 */
export function parseJlptExamParagraphs(
  paragraphs: string[],
  fallbackFileName = 'de_thi_jlpt'
): ParsedDocxExamResult {
  const warnings: string[] = [];
  const baseName = fallbackFileName.replace(/\.docx$/i, '').trim() || 'Đề thi JLPT mới';
  const examId = `exam_docx_${Date.now().toString(36)}`;

  let label = baseName;
  let level = 'N4';
  let durationMinutes = 105;
  let year = new Date().getFullYear();
  let month = 7;
  let examAudioUrl = '';

  const questionSets: QuestionSet[] = [];
  let currentSet: QuestionSet | null = null;
  let currentQuestion: ExamQuestion | null = null;
  let collectingMode: 'none' | 'passage' | 'explanation' = 'none';

  const ensureCurrentSet = (): QuestionSet => {
    if (!currentSet) {
      currentSet = {
        id: `${examId}_qs_1`,
        index: 1,
        part: 1,
        title: '問題 1',
        content: '',
        audioUrl: null,
        imageUrl: null,
        script: '',
        questionCount: 0,
        questions: []
      };
      questionSets.push(currentSet);
    }
    return currentSet;
  };

  for (const rawLine of paragraphs) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    // Ignore the top info banner
    if (/^={2,}\s*THÔNG TIN ĐỀ THI/i.test(line)) {
      collectingMode = 'none';
      continue;
    }

    // Section / Mondai header: === PHẦN 1 | ... === or === MONDAI 1 ===
    const sectionMatch = line.match(/^[=-]{2,}\s*(?:PHẦN|PHAN|MONDAI|SECTION)\s*([^=-]*?)\s*[=-]{2,}$/i);
    if (sectionMatch) {
      const headerText = sectionMatch[1].trim();
      const isListening = /NGHE|CHOUKAI|LISTENING|聴解/i.test(headerText);
      const nextIdx = questionSets.length + 1;
      currentSet = {
        id: `${examId}_qs_${nextIdx}`,
        index: nextIdx,
        part: isListening ? 2 : 1,
        title: headerText || `問題 ${nextIdx}`,
        content: '',
        audioUrl: null,
        imageUrl: null,
        script: '',
        questionCount: 0,
        questions: []
      };
      questionSets.push(currentSet);
      currentQuestion = null;
      collectingMode = 'none';
      continue;
    }

    // Metadata lines (only before first section or standalone)
    if (!currentSet) {
      const labelMatch = line.match(/^(?:Tên đề thi|Ten de thi|Title|Label)\s*[:：]\s*(.+)$/i);
      if (labelMatch) {
        label = labelMatch[1].trim();
        continue;
      }
      const levelMatch = line.match(/^(?:Cấp độ|Cap do|Level|JLPT)\s*[:：]\s*(N[1-5])/i);
      if (levelMatch) {
        level = levelMatch[1].toUpperCase();
        continue;
      }
      const durMatch = line.match(/^(?:Thời lượng|Thoi luong|Duration)\s*[:：]\s*(\d+)/i);
      if (durMatch) {
        durationMinutes = Math.max(5, Number(durMatch[1]) || 105);
        continue;
      }
      const periodMatch = line.match(/^(?:Kỳ thi|Ky thi|Period)\s*[:：]\s*(\d{1,2})\s*[/\-]\s*(\d{4})/i);
      if (periodMatch) {
        month = Math.min(12, Math.max(1, Number(periodMatch[1]) || 7));
        year = Number(periodMatch[2]) || year;
        continue;
      }
      const audioMatch = line.match(/^(?:Audio|Link Audio|File nghe)\s*[:：]\s*(.*)$/i);
      if (audioMatch) {
        const val = audioMatch[1].trim();
        if (!isPlaceholderUrl(val)) examAudioUrl = val;
        continue;
      }
    }

    // Inside a section: Tiêu đề / Audio / Đoạn văn
    const setTitleMatch = line.match(/^(?:Tiêu đề|Tieu de|Mondai Title)\s*[:：]\s*(.+)$/i);
    if (setTitleMatch && !currentQuestion) {
      const s = ensureCurrentSet();
      s.title = friendlyJapaneseToHtml(setTitleMatch[1].trim());
      collectingMode = 'none';
      continue;
    }

    const setAudioMatch = line.match(/^(?:Audio|File nghe)\s*[:：]\s*(.*)$/i);
    if (setAudioMatch && !currentQuestion) {
      const s = ensureCurrentSet();
      const val = setAudioMatch[1].trim();
      if (!isPlaceholderUrl(val)) s.audioUrl = val;
      collectingMode = 'none';
      continue;
    }

    const passageMatch = line.match(/^(?:Đoạn văn|Doan van|Passage|Bài đọc)\s*[:：]\s*(.*)$/i);
    if (passageMatch && !currentQuestion) {
      const s = ensureCurrentSet();
      const firstText = passageMatch[1].trim();
      if (firstText) {
        s.content = friendlyJapaneseToHtml(firstText);
      }
      collectingMode = 'passage';
      continue;
    }

    // Question start: Câu 1: ... or Q1: ...
    const qMatch = line.match(/^(?:Câu|Cau|Question|Q)\s*(\d+)\s*[:：.]\s*(.+)$/i);
    if (qMatch) {
      const s = ensureCurrentSet();
      const qIdx = s.questions.length + 1;
      currentQuestion = {
        id: `${examId}_q_${s.index}_${qIdx}`,
        index: Number(qMatch[1]) || qIdx,
        question: friendlyJapaneseToHtml(qMatch[2].trim()),
        content: '',
        options: [],
        correctAnswer: '1',
        explanation: ''
      };
      s.questions.push(currentQuestion);
      collectingMode = 'none';
      continue;
    }

    // Option lines: 1. ... / 2) ... / A. ...
    if (currentQuestion) {
      const optMatch = line.match(/^([1-4A-Da-d])\s*[.)．、]\s*(.+)$/);
      if (optMatch && collectingMode !== 'explanation') {
        const optId = normalizeAnswerId(optMatch[1]);
        currentQuestion.options.push({
          id: optId,
          value: friendlyJapaneseToHtml(optMatch[2].trim())
        });
        continue;
      }

      const ansMatch = line.match(/^(?:Đáp án|Dap an|Answer|Ans)\s*[:：]\s*(.+)$/i);
      if (ansMatch) {
        currentQuestion.correctAnswer = normalizeAnswerId(ansMatch[1]);
        collectingMode = 'none';
        continue;
      }

      const expMatch = line.match(/^(?:Giải thích|Giai thich|Explanation|Note)\s*[:：]\s*(.*)$/i);
      if (expMatch) {
        currentQuestion.explanation = friendlyJapaneseToHtml(expMatch[1].trim());
        collectingMode = 'explanation';
        continue;
      }

      if (collectingMode === 'explanation') {
        currentQuestion.explanation = [currentQuestion.explanation, friendlyJapaneseToHtml(line)]
          .filter(Boolean)
          .join('\n');
        continue;
      }
    }

    // Multi-line passage continuation
    if (collectingMode === 'passage' && currentSet) {
      currentSet.content = [currentSet.content, friendlyJapaneseToHtml(line)].filter(Boolean).join('\n');
    }
  }

  // Finalize numbering, option defaults & collect helpful warnings
  let globalQIndex = 0;
  let explanationCount = 0;
  const nonEmptySets = questionSets.filter(s => s.questions.length > 0);
  nonEmptySets.forEach((s, sIdx) => {
    s.index = sIdx + 1;
    s.questionCount = s.questions.length;
    s.questions.forEach((q, qIdx) => {
      globalQIndex += 1;
      q.index = globalQIndex;
      if (q.options.length < 2) {
        warnings.push(`Phần ${sIdx + 1} - Câu ${qIdx + 1} chỉ có ${q.options.length} phương án trả lời.`);
        while (q.options.length < 4) {
          q.options.push({ id: String(q.options.length + 1), value: '' });
        }
      }
      if (!q.options.some(o => o.id === q.correctAnswer)) {
        warnings.push(`Phần ${sIdx + 1} - Câu ${qIdx + 1} có đáp án '${q.correctAnswer}' chưa khớp phương án, tạm đặt về 1.`);
        q.correctAnswer = q.options[0]?.id || '1';
      }
      if (q.explanation && q.explanation.trim()) {
        explanationCount += 1;
      }
    });
  });

  if (nonEmptySets.length === 0) {
    warnings.push(
      'Không tìm thấy câu hỏi nào theo mẫu chuẩn (Câu 1:, 1., 2., 3., 4., Đáp án:). Vui lòng dùng file template_jlpt_exam.docx để định dạng đúng.'
    );
  }

  const exam: Exam = {
    id: examId,
    label,
    level,
    type: `jlpt-${level.toLowerCase()}`,
    year,
    month,
    durationMinutes,
    totalQuestions: globalQIndex,
    actualQuestionCount: globalQIndex,
    audioUrl: examAudioUrl,
    questionSetCount: nonEmptySets.length,
    explanationCount,
    questionSets: nonEmptySets
  };

  return {
    exam,
    warnings,
    paragraphCount: paragraphs.length
  };
}

export async function parseJlptExamDocxFile(file: File): Promise<ParsedDocxExamResult> {
  const buffer = await file.arrayBuffer();
  const xml = await extractDocxDocumentXml(buffer);
  const paragraphs = extractParagraphsFromDocumentXml(xml);
  return parseJlptExamParagraphs(paragraphs, file.name);
}
