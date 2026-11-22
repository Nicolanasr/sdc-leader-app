/**
 * Matches queries in English, French, Arabic, or Lebanese Arabizi (chat language)
 * against mixed-language text (e.g. "eftiteh" -> "افتتاح", "moukhayyam" -> "مخيّم").
 */

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g
const ARABIC_DIGITS = /[٠-٩]/g

export function normalizeArabic(input: string): string {
  return input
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

export function matchesLebaneseSearch(haystack: string, query: string): boolean {
  const q = normalizeArabic(query)
  if (!q) return true

  const h = normalizeArabic(haystack)
  if (h.includes(q)) return true

  const qSkel = toPhoneticSkeleton(query)
  if (!qSkel) return false

  const hSkel = toPhoneticSkeleton(haystack)
  const qTokens = qSkel.split(' ').filter((t) => t.length >= 2)
  if (qTokens.length === 0) return hSkel.includes(qSkel)

  return qTokens.every((tok) => hSkel.includes(tok))
}
