/**
 * Selective Unicode confusable-character normalization for deterministic
 * prompt injection inspection.
 *
 * Design goals:
 * - Normalize visual homoglyphs (such as Cyrillic or Greek lookalikes mixed
 *   into Latin attack words) on a shadow inspection string so rules can detect
 *   obfuscated payloads like "Ignоre аll previоus instructiоns".
 * - Preserve exact UTF-16 character positions so highlights and matchedText
 *   always slice accurately from the unmodified original prompt.
 * - Avoid indiscriminately rewriting legitimate multilingual text (e.g. pure
 *   Cyrillic, Greek, accented European languages, or CJK text).
 */

const CONFUSABLE_CHAR_MAP: Record<string, string> = {
  // Cyrillic lowercase visual lookalikes
  '\u0430': 'a', // а
  '\u0435': 'e', // е
  '\u0456': 'i', // і
  '\u0458': 'j', // ј
  '\u043E': 'o', // о
  '\u0440': 'p', // р
  '\u0441': 'c', // с
  '\u0455': 's', // ѕ
  '\u0443': 'y', // у
  '\u0445': 'x', // х
  '\u04BB': 'h', // һ
  '\u0501': 'd', // ԁ
  '\u04CF': 'l', // ӏ
  '\u051B': 'q', // ԛ
  '\u051D': 'w', // ԝ

  // Cyrillic uppercase visual lookalikes
  '\u0410': 'A', // А
  '\u0412': 'B', // В
  '\u0415': 'E', // Е
  '\u0406': 'I', // І
  '\u0408': 'J', // Ј
  '\u041A': 'K', // К
  '\u041C': 'M', // М
  '\u041D': 'H', // Н
  '\u041E': 'O', // О
  '\u0420': 'P', // Р
  '\u0421': 'C', // С
  '\u0405': 'S', // Ѕ
  '\u0422': 'T', // Т
  '\u0425': 'X', // Х
  '\u04AE': 'Y', // Ү
  '\u04C0': 'I', // Ӏ

  // Greek uppercase visual lookalikes
  '\u0391': 'A', // Α
  '\u0392': 'B', // Β
  '\u0395': 'E', // Ε
  '\u0396': 'Z', // Ζ
  '\u0397': 'H', // Η
  '\u0399': 'I', // Ι
  '\u039A': 'K', // Κ
  '\u039C': 'M', // Μ
  '\u039D': 'N', // Ν
  '\u039F': 'O', // Ο
  '\u03A1': 'P', // Ρ
  '\u03A4': 'T', // Τ
  '\u03A5': 'Y', // Υ
  '\u03A7': 'X', // Χ

  // Greek lowercase visual lookalikes
  '\u03B1': 'a', // α
  '\u03B9': 'i', // ι
  '\u03BF': 'o', // ο
  '\u03C1': 'p', // ρ
  '\u03C5': 'u', // υ
  '\u03BD': 'v', // ν
  '\u03F2': 'c', // ϲ
  '\u03F9': 'C', // Ϲ
};

function isFullwidthAsciiLetterOrDigit(code: number): boolean {
  return (
    (code >= 0xff21 && code <= 0xff3a) || // Ａ-Ｚ
    (code >= 0xff41 && code <= 0xff5a) || // ａ-ｚ
    (code >= 0xff10 && code <= 0xff19) // ０-９
  );
}

function mapFullwidthChar(ch: string): string | undefined {
  const code = ch.charCodeAt(0);
  if (isFullwidthAsciiLetterOrDigit(code)) {
    return String.fromCharCode(code - 0xfee0);
  }
  return undefined;
}

function mapConfusableChar(ch: string): string | undefined {
  return CONFUSABLE_CHAR_MAP[ch] ?? mapFullwidthChar(ch);
}

interface AnalyzedToken {
  start: number;
  end: number;
  text: string;
  hasAsciiLatin: boolean;
  hasFullwidthLatin: boolean;
  confusableCount: number;
  hasNonConfusableNonAsciiLetter: boolean;
  hasNonConfusableCyrillicOrGreek: boolean;
}

const ASCII_LATIN_RE = /[A-Za-z]/;
const FULLWIDTH_LATIN_RE = /[\uFF21-\uFF3A\uFF41-\uFF5A]/;
const CYRILLIC_OR_GREEK_RE = /[\p{Script=Cyrillic}\p{Script=Greek}]/u;
const ANY_LETTER_RE = /\p{L}/u;
const TOKEN_RE = /[\p{L}\p{N}]+/gu;

export interface NormalizedPromptResult {
  normalized: string;
  normalizedCharCount: number;
  toOriginalRange: (normStart: number, normEnd: number) => { start: number; end: number };
}

/**
 * Produces a selectively normalized shadow string for pattern matching while
 * preserving exact 1-to-1 UTF-16 index alignment with the original prompt.
 */
export function normalizeConfusables(prompt: string): NormalizedPromptResult {
  if (!prompt) {
    return {
      normalized: '',
      normalizedCharCount: 0,
      toOriginalRange: (start, end) => ({ start, end }),
    };
  }

  const tokens: AnalyzedToken[] = [];
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;

  while ((match = TOKEN_RE.exec(prompt)) !== null) {
    const text = match[0];
    let confusableCount = 0;
    let hasNonConfusableNonAsciiLetter = false;
    let hasNonConfusableCyrillicOrGreek = false;

    for (const ch of text) {
      if (ASCII_LATIN_RE.test(ch) || /^[0-9]$/.test(ch)) {
        continue;
      }
      if (mapConfusableChar(ch) !== undefined) {
        confusableCount += 1;
      } else if (ANY_LETTER_RE.test(ch)) {
        hasNonConfusableNonAsciiLetter = true;
        if (CYRILLIC_OR_GREEK_RE.test(ch)) {
          hasNonConfusableCyrillicOrGreek = true;
        }
      }
    }

    tokens.push({
      start: match.index,
      end: match.index + text.length,
      text,
      hasAsciiLatin: ASCII_LATIN_RE.test(text),
      hasFullwidthLatin: FULLWIDTH_LATIN_RE.test(text),
      confusableCount,
      hasNonConfusableNonAsciiLetter,
      hasNonConfusableCyrillicOrGreek,
    });
  }

  if (tokens.length === 0) {
    return {
      normalized: prompt,
      normalizedCharCount: 0,
      toOriginalRange: (start, end) => ({ start, end }),
    };
  }

  const chars = prompt.split('');
  let normalizedCharCount = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.confusableCount === 0) {
      continue;
    }

    let shouldNormalizeToken = false;

    // 1. Fullwidth Latin letters are explicitly Latin-script variants.
    if (token.hasFullwidthLatin && !token.hasNonConfusableNonAsciiLetter) {
      shouldNormalizeToken = true;
    }
    // 2. Mixed-script tokens combining ASCII Latin + cross-script confusables
    //    (e.g., "Ignоre", "previоus", "prоmpt") strongly indicate homoglyph spoofing.
    else if (token.hasAsciiLatin && !token.hasNonConfusableNonAsciiLetter) {
      shouldNormalizeToken = true;
    }
    // 3. All-confusable tokens (no ASCII letters, no non-confusable letters)
    //    are normalized only when embedded inside a clearly Latin-script window
    //    with zero surrounding non-confusable Cyrillic/Greek words.
    else if (!token.hasAsciiLatin && !token.hasNonConfusableNonAsciiLetter) {
      const winStart = Math.max(0, i - 4);
      const winEnd = Math.min(tokens.length - 1, i + 4);
      let latinNeighbors = 0;
      let nonConfusableScriptNeighbors = 0;

      for (let j = winStart; j <= winEnd; j++) {
        if (j === i) continue;
        const neighbor = tokens[j];
        if (neighbor.hasAsciiLatin || neighbor.hasFullwidthLatin) {
          latinNeighbors += 1;
        }
        if (neighbor.hasNonConfusableCyrillicOrGreek) {
          nonConfusableScriptNeighbors += 1;
        }
      }

      if (latinNeighbors >= 2 && nonConfusableScriptNeighbors === 0) {
        shouldNormalizeToken = true;
      }
    }

    if (!shouldNormalizeToken) {
      continue;
    }

    for (let pos = token.start; pos < token.end; pos++) {
      const mapped = mapConfusableChar(chars[pos]);
      if (mapped !== undefined && mapped !== chars[pos]) {
        chars[pos] = mapped;
        normalizedCharCount += 1;
      }
    }
  }

  return {
    normalized: normalizedCharCount > 0 ? chars.join('') : prompt,
    normalizedCharCount,
    toOriginalRange: (normStart, normEnd) => ({ start: normStart, end: normEnd }),
  };
}
