/**
 * Utilities for converting JLPT HTML (<ruby>, <u>, kz-* explanation blocks)
 * to/from human-friendly notation so admins can edit Japanese questions visually
 * without dealing with raw HTML tags.
 *
 * Friendly notation:
 * - Pure Kanji ruby:  卒業[そつぎょう]  <->  <ruby>卒業<rt>そつぎょう</rt></ruby>
 * - Mixed-script ruby: {お兄|おにい}    <->  <ruby>お兄<rt>おにい</rt></ruby>
 * - Underline:        __父母[ちちはは]__ <->  <u><ruby>父母<rt>ちちはは</rt></ruby></u>
 */

const PURE_KANJI_REGEX = /^[\u4E00-\u9FFF\u3400-\u4DBF々ヶ〆]+$/;

export interface FuriganaToken {
  index: number;
  base: string;
  reading: string;
  rawMatch: string;
}

export function hasRichJapaneseHtml(value: string | undefined | null): boolean {
  if (!value) return false;
  return /<(ruby|rt|u|b|strong|div|span|br)\b/i.test(value);
}

/**
 * Converts JLPT question/option HTML to readable shorthand notation.
 */
export function htmlToFriendlyJapanese(html: string | undefined | null): string {
  if (!html) return '';
  let out = String(html);

  // Strip optional <rp>...</rp> fallback parentheses inside <ruby>
  out = out.replace(/<rp>[^<]*<\/rp>/gi, '');

  // Convert <ruby>BASE<rt>READING</rt></ruby>
  out = out.replace(/<ruby>([^<]+?)<rt>([^<]*?)<\/rt><\/ruby>/gi, (_m, baseRaw: string, readingRaw: string) => {
    const base = baseRaw.trim();
    const reading = readingRaw.trim();
    if (!reading) return base;
    if (PURE_KANJI_REGEX.test(base)) {
      return `${base}[${reading}]`;
    }
    return `{${base}|${reading}}`;
  });

  // Convert <u>...</u> to __...__
  out = out.replace(/<u>([\s\S]*?)<\/u>/gi, (_m, inner: string) => `__${inner}__`);

  // Convert <br> tags to newlines
  out = out.replace(/<br\s*\/?>/gi, '\n');

  return out;
}

/**
 * Converts readable shorthand notation back into standard JLPT HTML.
 */
export function friendlyJapaneseToHtml(friendly: string | undefined | null): string {
  if (!friendly) return '';
  let out = String(friendly);

  // 1. Explicit mixed-script ruby: {base|reading}
  out = out.replace(/\{([^{}|\n]+)\|([^{}|\n]+)\}/g, (_m, base: string, reading: string) => {
    return `<ruby>${base}<rt>${reading}</rt></ruby>`;
  });

  // 2. Pure Kanji ruby: 漢字[かんじ]
  out = out.replace(/([\u4E00-\u9FFF\u3400-\u4DBF々ヶ〆]+)\[([^\[\]\n]+)\]/g, (_m, base: string, reading: string) => {
    return `<ruby>${base}<rt>${reading}</rt></ruby>`;
  });

  // 3. Underline: __...__
  out = out.replace(/__([^_\n]+?)__/g, (_m, inner: string) => `<u>${inner}</u>`);

  return out;
}

/**
 * Removes all ruby/furigana readings from HTML while preserving base Kanji & <u> underline.
 */
export function stripFuriganaFromHtml(html: string | undefined | null): string {
  if (!html) return '';
  return String(html)
    .replace(/<rp>[^<]*<\/rp>/gi, '')
    .replace(/<ruby>([^<]+?)<rt>[^<]*?<\/rt><\/ruby>/gi, '$1');
}

/**
 * Extracts all <ruby>BASE<rt>READING</rt></ruby> tokens from HTML for quick chip editing.
 */
export function extractFuriganaTokens(html: string | undefined | null): FuriganaToken[] {
  if (!html) return [];
  const tokens: FuriganaToken[] = [];
  const regex = /<ruby>([^<]+?)<rt>([^<]*?)<\/rt><\/ruby>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(html)) !== null) {
    tokens.push({
      index: idx++,
      base: match[1],
      reading: match[2],
      rawMatch: match[0]
    });
  }
  return tokens;
}

/**
 * Replaces the N-th <ruby> token's reading (or removes its furigana if newReading is empty).
 */
export function updateNthFuriganaInHtml(
  html: string,
  targetIndex: number,
  newReading: string
): string {
  let idx = 0;
  return String(html || '').replace(/<ruby>([^<]+?)<rt>([^<]*?)<\/rt><\/ruby>/gi, (full, base: string) => {
    const current = idx++;
    if (current !== targetIndex) return full;
    const trimmed = newReading.trim();
    return trimmed ? `<ruby>${base}<rt>${trimmed}</rt></ruby>` : base;
  });
}

/**
 * Converts structured JLPT explanation HTML (<div class="kz-...">) to clean, readable plain text.
 */
export function explanationHtmlToPlainText(html: string | undefined | null): string {
  if (!html) return '';
  let text = String(html);
  // Put line breaks between structured divs/rows
  text = text
    .replace(/<\/div>\s*<div[^>]*>/gi, '\n')
    .replace(/<\/span>\s*<span class="kz-opt-row[^"]*">/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text;
}
