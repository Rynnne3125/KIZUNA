import type { StrokeData, StrokeNumberData } from '../kanji/kanjiConstants';

interface LocalKanjiVgEntry {
  s: string[];
  n: [string, string][];
}

export interface CharStrokeBundle {
  char: string;
  hex: string;
  charType: 'KANJI' | 'HIRAGANA' | 'KATAKANA' | 'OTHER';
  strokes: StrokeData[];
  numbers: StrokeNumberData[];
  source: 'LOCAL_KANJIVG' | 'CDN_KANJIVG' | 'FONT_GUIDE';
}

let localBundlePromise: Promise<Record<string, LocalKanjiVgEntry> | null> | null = null;
const memoryCache = new Map<string, CharStrokeBundle>();

function loadLocalBundle(): Promise<Record<string, LocalKanjiVgEntry> | null> {
  if (!localBundlePromise) {
    localBundlePromise = fetch('/kanjivg/n5-n3.json')
      .then(res => (res.ok ? (res.json() as Promise<Record<string, LocalKanjiVgEntry>>) : null))
      .catch(() => null);
  }
  return localBundlePromise;
}

export function extractWritableChars(term: string): string[] {
  if (!term) return [];
  const chars = Array.from(term);
  return chars.filter(ch => /[\u3040-\u309f\u30a0-\u30ff\u3400-\u9faf\u3005]/.test(ch));
}

export function classifyJapaneseChar(ch: string): CharStrokeBundle['charType'] {
  const code = ch.charCodeAt(0);
  if (code >= 0x3040 && code <= 0x309f) return 'HIRAGANA';
  if (code >= 0x30a0 && code <= 0x30ff) return 'KATAKANA';
  if ((code >= 0x3400 && code <= 0x9faf) || code === 0x3005) return 'KANJI';
  return 'OTHER';
}

export function getCharTypeLabel(type: CharStrokeBundle['charType']): string {
  if (type === 'KANJI') return 'Chữ Hán (Kanji)';
  if (type === 'HIRAGANA') return 'Hiragana';
  if (type === 'KATAKANA') return 'Katakana';
  return 'Ký tự';
}

/**
 * Loads KanjiVG stroke geometry for Kanji, Hiragana, or Katakana characters.
 * Order: in-memory cache -> local /kanjivg/n5-n3.json (offline) -> jsDelivr KanjiVG CDN -> font template fallback.
 */
export async function loadCharStrokeData(ch: string): Promise<CharStrokeBundle> {
  const cached = memoryCache.get(ch);
  if (cached) return cached;

  const hex = ch.codePointAt(0)?.toString(16).padStart(5, '0') || '';
  const charType = classifyJapaneseChar(ch);

  const localBundle = await loadLocalBundle();
  const localEntry = hex ? localBundle?.[hex] : undefined;
  if (localEntry && Array.isArray(localEntry.s) && localEntry.s.length > 0) {
    const bundle: CharStrokeBundle = {
      char: ch,
      hex,
      charType,
      strokes: localEntry.s.map((d, idx) => ({ id: `kvg_${hex}-s${idx + 1}`, num: idx + 1, d })),
      numbers: localEntry.n.map(([text, transform], idx) => ({
        num: parseInt(text, 10) || idx + 1,
        transform,
        text
      })),
      source: 'LOCAL_KANJIVG'
    };
    memoryCache.set(ch, bundle);
    return bundle;
  }

  if (hex && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    try {
      const res = await fetch(`https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${hex}.svg`, {
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const svgText = await res.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(svgText, 'image/svg+xml');
        const pathEls = Array.from(doc.querySelectorAll('path[id*="-s"]'));
        if (pathEls.length > 0) {
          const strokes: StrokeData[] = pathEls.map((el, idx) => {
            const id = el.getAttribute('id') || `s${idx + 1}`;
            const numMatch = id.match(/-s(\d+)$/);
            return { id, num: numMatch ? parseInt(numMatch[1], 10) : idx + 1, d: el.getAttribute('d') || '' };
          });
          const numbers: StrokeNumberData[] = Array.from(doc.querySelectorAll('g[id*="StrokeNumbers"] text')).map((el, idx) => {
            const text = el.textContent || `${idx + 1}`;
            return { num: parseInt(text, 10) || idx + 1, transform: el.getAttribute('transform') || '', text };
          });
          const bundle: CharStrokeBundle = {
            char: ch,
            hex,
            charType,
            strokes,
            numbers,
            source: 'CDN_KANJIVG'
          };
          memoryCache.set(ch, bundle);
          return bundle;
        }
      }
    } catch {
      // Fall through to font template guide
    }
  }

  const fallback: CharStrokeBundle = {
    char: ch,
    hex,
    charType,
    strokes: [],
    numbers: [],
    source: 'FONT_GUIDE'
  };
  memoryCache.set(ch, fallback);
  return fallback;
}
