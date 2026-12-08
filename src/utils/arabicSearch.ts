/**
 * Multilingual, Arabizi, phonetic, and fuzzy search engine.
 * Supports English, French (accent-folded), Arabic (diacritic-folded),
 * and Lebanese Arabizi (e.g. "etihad" -> "اتحاد", "eftiteh" -> "افتتاح")
 * with relevance scoring and typo tolerance.
 */

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g
const ARABIC_DIGITS = /[٠-٩]/g
const LATIN_DIACRITICS = /[\u0300-\u036f]/g

export function normalizeArabic(input: string): string {
  return input
    .normalize('NFD')
    .replace(LATIN_DIACRITICS, '')
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, '')
    .replace(ARABIC_DIGITS, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim()
}

const AR_TO_LATIN: Record<string, string> = {
  ا: 'a',
  ب: 'b',
  ت: 't',
  ث: 's',
  ج: 'j',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'z',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'd',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'k',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  و: 'w',
  ي: 'y',
  ئ: 'y',
  ؤ: 'w',
  ء: '',
}

/** Consonant skeleton so "eftiteh", "iftitah", and "افتتاح" all reduce to "ftth". */
function toPhoneticSkeleton(raw: string): string {
  const norm = normalizeArabic(raw)
  let latin = ''
  for (const ch of norm) {
    latin += ch in AR_TO_LATIN ? AR_TO_LATIN[ch] : ch
  }
  return latin
    .replace(/ch/g, 'sh')
    .replace(/ph/g, 'f')
    .replace(/qu|q/g, 'k')
    .replace(/3/g, 'a')
    .replace(/7/g, 'h')
    .replace(/5/g, 'kh')
    .replace(/6/g, 't')
    .replace(/8/g, 'gh')
    .replace(/9/g, 's')
    .replace(/2/g, '')
    .replace(/ou|oo|ee|ei|ai|ay|ie/g, '')
    .replace(/[aeiouwy']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenizeWords(normalized: string): string[] {
  return normalized
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

function boundedLevenshtein(a: string, b: string, maxDist: number): number {
  const la = a.length
  const lb = b.length
  if (Math.abs(la - lb) > maxDist) return maxDist + 1
  if (a === b) return 0

  let prev = Array.from({ length: lb + 1 }, (_, j) => j)
  for (let i = 1; i <= la; i++) {
    const curr = [i]
    let rowMin = i
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
      curr[j] = val
      if (val < rowMin) rowMin = val
    }
    if (rowMin > maxDist) return maxDist + 1
    prev = curr
  }
  return prev[lb]
}

function scoreTokenAgainstWords(
  tok: string,
  words: string[],
  exactScore: number,
  prefixScore: number,
  fuzzyScore: number,
  substringScore: number
): number {
  let best = 0
  const maxDist = tok.length >= 7 ? 2 : tok.length >= 4 ? 1 : 0

  for (const w of words) {
    if (w === tok) return exactScore
    if (w.startsWith(tok)) {
      if (prefixScore > best) best = prefixScore
      continue
    }
    if (tok.length >= 3 && w.includes(tok)) {
      if (substringScore > best) best = substringScore
      continue
    }
    if (maxDist > 0 && w.length >= 3) {
      const dist = boundedLevenshtein(tok, w, maxDist)
      if (dist <= maxDist && fuzzyScore > best) {
        best = fuzzyScore - (dist - 1) * 4
      }
    }
  }
  return best
}

/**
 * Returns a relevance score (> 0 if matched, 0 if not matched).
 * Higher scores indicate closer/word-level matches vs loose substring/fuzzy matches.
 */
export function scoreLebaneseSearch(haystack: string, query: string): number {
  const q = normalizeArabic(query)
  if (!q) return 1

  const h = normalizeArabic(haystack)
  if (!h) return 0

  const hWords = tokenizeWords(h)
  const hSkelWords = toPhoneticSkeleton(haystack).split(' ').filter(Boolean)
  const qRawTokens = tokenizeWords(q)

  let totalScore = h.includes(q) ? 80 : 0

  if (qRawTokens.length === 0) return totalScore

  for (const qTok of qRawTokens) {
    let tokBest = scoreTokenAgainstWords(qTok, hWords, 50, 35, 20, 12)

    const qSkel = toPhoneticSkeleton(qTok)
    if (qSkel) {
      const skelScore = scoreTokenAgainstWords(qSkel, hSkelWords, 42, 26, 18, 8)
      if (skelScore > tokBest) tokBest = skelScore
    }

    if (tokBest === 0) return 0
    totalScore += tokBest
  }

  return totalScore
}

export function matchesLebaneseSearch(haystack: string, query: string): boolean {
  return scoreLebaneseSearch(haystack, query) > 0
}
