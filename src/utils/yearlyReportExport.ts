'use client'

// Shared utilities for Yearly Financial & Events Reports (PDF print & Word .doc export)

export interface ReportHeaderConfig {
  leftOrg: string
  leftCommissariat: string
  leftGroup: string
  rightOrg: string
  rightCommissariat: string
  rightGroup: string
  dateText: string
  refText: string
  addresseeLine1: string
  addresseeLine2: string
  addresseeLine3: string
  subject: string
  greeting: string
  logoUrl: string
  stampUrl: string
  rightSignerTitle: string
  rightSignerName: string
  rightSignerSigUrl: string
  leftSignerTitle: string
  leftSignerName: string
  leftSignerSigUrl: string
}

export interface FinancialReportRow {
  id: string
  description: string
  currency: 'USD' | 'LBP'
  amount: number
}

export interface FinancialReportData extends ReportHeaderConfig {
  year: number
  incomes: FinancialReportRow[]
  expenses: FinancialReportRow[]
  carriedForwardLBP: number
  carriedForwardUSD: number
  lbpWordsOverride?: string
  usdWordsOverride?: string
}

export type EventActivityLevel =
  | 'participation' // مشاركة - Grey
  | 'group'         // نشاطات على صعيد الفوج - Orange
  | 'commissariat'  // نشاطات على صعيد المفوضيّة - Blue
  | 'association'   // نشاطات على صعيد الجمعيّة - Red
  | 'federation'    // نشاطات على صعيد الإتحاد - Purple

export const EVENT_LEVEL_META: Record<
  EventActivityLevel,
  { label: string; bg: string; textColor: string }
> = {
  participation: { label: 'مشاركة', bg: '#A6A6A6', textColor: '#000000' },
  group: { label: 'نشاطات على صعيد الفوج', bg: '#ED7D31', textColor: '#000000' },
  commissariat: { label: 'نشاطات على صعيد المفوضيّة', bg: '#0070C0', textColor: '#000000' },
  association: { label: 'نشاطات على صعيد الجمعيّة', bg: '#FF0000', textColor: '#000000' },
  federation: { label: 'نشاطات على صعيد الإتحاد', bg: '#7030A0', textColor: '#000000' },
}

export interface EventsReportRow {
  id: string
  activityName: string
  dateText: string
  location: string
  count: string
  visitor: string
  level: EventActivityLevel
}

export interface EventsReportData extends ReportHeaderConfig {
  year: number
  rows: EventsReportRow[]
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const ARABIC_PHRASE_MAP: Array<[RegExp, string]> = [
  [/^balance\s*lbp$/i, 'رصيد منقول (ليرة لبنانية)'],
  [/^balance\s*usd$/i, 'رصيد منقول (دولار أمريكي)'],
  [/^eftiteh\s*l\s*sene$/i, 'افتتاح السنة'],
  [/^camp\s*noel$/i, 'مخيم الميلاد'],
  [/^journee\s*bp$/i, 'نشاط عيد مؤسس الحركة الكشفية'],
  [/^camp\s*paque$/i, 'مخيم الفصح'],
  [/^mother'?s?\s*day$/i, 'نشاط عيد الأم'],
  [/^chhedet(\s*daraje)?$/i, 'شهادات'],
  [/^skate\s*board$/i, 'تجهيزات'],
  [/^(pere|abouna)\s*simon$/i, 'مساعدة من الأب سيمون'],
  [/^deposit\s*camp\s*sayfe$/i, 'عربون المخيم الصيفي'],
  [/^deposit\s*return$/i, 'استرداد عربون المخيم الصيفي'],
  [/^camp\s*sayfe$/i, 'المخيم الصيفي'],
  [/^toki\s*woki$/i, 'أجهزة لاسلكية'],
  [/^badlet$/i, 'بدلات'],
  [/^refill\s*es3afet$/i, 'شراء إسعافات أولية'],
  [/^3asrouniye\s*to\s*fojj\s*amchit$/i, 'مشاركة في نشاطات الأفواج الصديقة'],
  [/^nede\s*(l\s*)?fidar$/i, 'مساعدة من نادي الفيدار'],
  [/^echtiraket(\s*sanawiye)?$/i, 'اشتراكات أفراد'],
  [/^polo(\s*foj)?$/i, 'بولو الفوج'],
  [/^bagues$/i, 'حلقات كشفية'],
  [/^hadid$/i, 'حديد'],
  [/^tejhizet\s*matbakh$/i, 'تجهيزات مطبخ'],
  [/^nachat\s*cake\s*sale$/i, 'نشاط بيع حلوى'],
  [/^nachid$/i, 'نشيد'],
  [/^chicken$/i, 'دجاج'],
  [/^jebne$/i, 'جبنة'],
  [/^kharaz(\s*shein)?$/i, 'خرز'],
  [/^gifts\s*family\s*day$/i, 'هدايا يوم العائلة'],
  [/^family\s*day\??$/i, 'يوم العائلة'],
  [/^entsibet\s*reya$/i, 'انتسابات'],
  [/^zaharat\s*sandou2\s*broken$/i, 'صندوق الزهرات'],
  [/^dunno\s*where$/i, 'متفرقات'],
  [/^exchange\s*to\s*\$$/i, 'تصريف عملة إلى دولار'],
  [/^\$$/i, 'تصريف عملة'],
]

const ARABIC_WORD_MAP: Record<string, string> = {
  camp: 'مخيم',
  noel: 'الميلاد',
  paque: 'الفصح',
  sayfe: 'الصيفي',
  eftiteh: 'افتتاح',
  sene: 'السنة',
  echtiraket: 'اشتراكات',
  sanawiye: 'سنوية',
  foj: 'الفوج',
  fojj: 'الفوج',
  polo: 'بولو',
  badlet: 'بدلات',
  chhedet: 'شهادات',
  daraje: 'درجة',
  nachat: 'نشاط',
  tejhizet: 'تجهيزات',
  matbakh: 'مطبخ',
  es3afet: 'إسعافات',
  deposit: 'عربون',
  return: 'استرداد',
  income: 'مدخولات',
  expense: 'مصاريف',
  troop: 'فرقة',
  dues: 'اشتراكات',
  handover: 'تسليم صندوق',
  disbursement: 'صرف مبلغ',
  annual: 'سنوي',
  cotisation: 'اشتراك',
  jaramiz: 'الجراميز',
  zaharat: 'الزهرات',
  kechefe: 'الكشافة',
  morshidet: 'المرشدات',
  jouwele: 'الجوالة',
  mounjidet: 'المنجدات',
  ahiram: 'أحيرام',
  alissar: 'أليسار',
  ra3: 'رع',
  afrodit: 'أفروديت',
}

export function toArabicReportText(raw: string): string {
  const trimmed = String(raw || '').replace(/\s+/g, ' ').trim()
  if (!trimmed) return ''
  // Already contains Arabic characters and no Latin letters -> return as-is
  if (/[\u0600-\u06FF]/.test(trimmed) && !/[a-zA-Z]/.test(trimmed)) {
    return trimmed
  }
  for (const [re, ar] of ARABIC_PHRASE_MAP) {
    if (re.test(trimmed)) return ar
  }
  if (/^fojj\s+income/i.test(trimmed)) return 'مدخولات الفوج'
  if (/^fojj\s+expense/i.test(trimmed)) return 'مصاريف الفوج'

  // Token-level fallback for mixed/unmapped Latin text
  const tokens = trimmed.split(' ').map((tok) => {
    const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '')
    return ARABIC_WORD_MAP[clean] || tok
  })
  return tokens.join(' ')
}

export function groupFinancialRows(rows: FinancialReportRow[]): FinancialReportRow[] {
  const map = new Map<string, FinancialReportRow>()
  for (const row of rows) {
    const arDesc = toArabicReportText(row.description)
    const key = `${row.currency}::${arDesc.replace(/\s+/g, ' ').trim().toLowerCase()}`
    const existing = map.get(key)
    if (existing) {
      existing.amount = Number(existing.amount || 0) + Number(row.amount || 0)
    } else {
      map.set(key, {
        ...row,
        description: arDesc,
        amount: Number(row.amount || 0),
      })
    }
  }
  return Array.from(map.values())
}

export function formatMoney(amount: number, currency: 'USD' | 'LBP'): string {
  const formatted = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const sign = amount < 0 ? '-' : ''
  if (currency === 'LBP') return `L£${sign}${formatted}`
  return `${sign}${formatted}$`
}

export function formatTableAmount(amount: number): string {
  return Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة']
const TEENS = [
  'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر',
  'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر',
]
const TENS = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون']
const HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة']

function under1000ToArabic(n: number): string {
  if (n === 0) return ''
  const parts: string[] = []
  const h = Math.floor(n / 100)
  const rem = n % 100
  if (h > 0) parts.push(HUNDREDS[h])
  if (rem > 0) {
    if (rem < 10) parts.push(ONES[rem])
    else if (rem < 20) parts.push(TEENS[rem - 10])
    else {
      const u = rem % 10
      const t = Math.floor(rem / 10)
      if (u > 0) parts.push(`${ONES[u]} و${TENS[t]}`)
      else parts.push(TENS[t])
    }
  }
  return parts.join(' و')
}

export function numberToArabicWords(num: number): string {
  const n = Math.round(Math.abs(num))
  if (n === 0) return 'صفر'
  const prefix = num < 0 ? 'سالب ' : ''

  const billions = Math.floor(n / 1_000_000_000)
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000)
  const thousands = Math.floor((n % 1_000_000) / 1_000)
  const rest = n % 1_000

  const parts: string[] = []
  if (billions > 0) {
    if (billions === 1) parts.push('مليار')
    else if (billions === 2) parts.push('ملياران')
    else if (billions <= 10) parts.push(`${under1000ToArabic(billions)} مليارات`)
    else parts.push(`${under1000ToArabic(billions)} ملياراً`)
  }
  if (millions > 0) {
    if (millions === 1) parts.push('مليون')
    else if (millions === 2) parts.push('مليونان')
    else if (millions <= 10) parts.push(`${under1000ToArabic(millions)} ملايين`)
    else parts.push(`${under1000ToArabic(millions)} مليوناً`)
  }
  if (thousands > 0) {
    if (thousands === 1) parts.push('ألف')
    else if (thousands === 2) parts.push('ألفان')
    else if (thousands <= 10) parts.push(`${under1000ToArabic(thousands)} آلاف`)
    else parts.push(`${under1000ToArabic(thousands)} ألفاً`)
  }
  if (rest > 0) {
    parts.push(under1000ToArabic(rest))
  }
  return prefix + parts.join(' و')
}

export async function resolveImageAsDataUrl(src: string): Promise<string> {
  if (!src) return ''
  if (src.startsWith('data:')) return src
  try {
    const abs = src.startsWith('http') ? src : `${window.location.origin}${src.startsWith('/') ? '' : '/'}${src}`
    const res = await fetch(abs)
    const blob = await res.blob()
    return await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(String(reader.result || src))
      reader.onerror = () => resolve(src)
      reader.readAsDataURL(blob)
    })
  } catch {
    return src
  }
}

export async function resolveHeaderAssets(cfg: ReportHeaderConfig): Promise<{
  logo: string
  stamp: string
  rightSig: string
  leftSig: string
}> {
  const [logo, stamp, rightSig, leftSig] = await Promise.all([
    resolveImageAsDataUrl(cfg.logoUrl),
    resolveImageAsDataUrl(cfg.stampUrl),
    resolveImageAsDataUrl(cfg.rightSignerSigUrl),
    resolveImageAsDataUrl(cfg.leftSignerSigUrl),
  ])
  return { logo, stamp, rightSig, leftSig }
}

function buildLetterheadHtml(cfg: ReportHeaderConfig, logoSrc: string): string {
  return `
    <table style="width:100%; border-collapse:collapse; border-bottom:1.5px solid #000; margin-bottom:10px;">
      <tr>
        <td style="width:36%; text-align:left; vertical-align:middle; font-family:Arial, Helvetica, sans-serif; font-size:13px; line-height:1.4; padding-bottom:8px;" dir="ltr">
          <div>${escapeHtml(cfg.leftOrg)}</div>
          <div>${escapeHtml(cfg.leftCommissariat)}</div>
          <div>${escapeHtml(cfg.leftGroup)}</div>
        </td>
        <td style="width:28%; text-align:center; vertical-align:middle; padding-bottom:8px;">
          ${logoSrc ? `<img src="${logoSrc}" alt="Logo" style="height:82px; width:auto; object-fit:contain;" />` : ''}
        </td>
        <td style="width:36%; text-align:right; vertical-align:middle; font-size:14px; line-height:1.45; padding-bottom:8px;" dir="rtl">
          <div>${escapeHtml(cfg.rightOrg)}</div>
          <div>${escapeHtml(cfg.rightCommissariat)}</div>
          <div>${escapeHtml(cfg.rightGroup)}</div>
        </td>
      </tr>
    </table>
    <div style="text-align:left; font-size:13px; line-height:1.6; margin-bottom:8px;" dir="rtl">
      <div>التاريخ: ${escapeHtml(cfg.dateText)}</div>
      <div>المرجع: ${escapeHtml(cfg.refText)}</div>
    </div>
    <div style="text-align:center; font-size:15px; font-weight:700; line-height:1.65; margin:6px 0 14px;" dir="rtl">
      <div>${escapeHtml(cfg.addresseeLine1)}</div>
      <div>${escapeHtml(cfg.addresseeLine2)}</div>
      <div>${escapeHtml(cfg.addresseeLine3)}</div>
    </div>
    <div style="text-align:right; font-size:14px; font-weight:700; margin-bottom:8px;" dir="rtl">
      الموضــوع: ${escapeHtml(cfg.subject)}
    </div>
    <div style="text-align:right; font-size:13.5px; padding-right:100px; margin-bottom:14px;" dir="rtl">
      ${escapeHtml(cfg.greeting)}
    </div>
  `
}

function buildFooterSignaturesHtml(
  cfg: ReportHeaderConfig,
  assets: { stamp: string; rightSig: string; leftSig: string }
): string {
  return `
    <table style="width:100%; border-collapse:collapse; margin-top:28px; page-break-inside:avoid;" dir="rtl">
      <tr>
        <td style="width:34%; text-align:center; vertical-align:top; font-size:13.5px;">
          <div style="margin-bottom:6px;">${escapeHtml(cfg.rightSignerTitle)}</div>
          <div style="height:54px; display:flex; align-items:center; justify-content:center;">
            ${assets.rightSig ? `<img src="${assets.rightSig}" alt="Signature" style="max-height:48px; max-width:130px; object-fit:contain;" />` : ''}
          </div>
          <div style="margin-top:4px;">${escapeHtml(cfg.rightSignerName)}</div>
        </td>
        <td style="width:32%; text-align:center; vertical-align:middle;">
          ${assets.stamp ? `<img src="${assets.stamp}" alt="Stamp" style="height:90px; width:auto; object-fit:contain;" />` : ''}
        </td>
        <td style="width:34%; text-align:center; vertical-align:top; font-size:13.5px;">
          <div style="margin-bottom:6px;">${escapeHtml(cfg.leftSignerTitle)}</div>
          <div style="height:54px; display:flex; align-items:center; justify-content:center;">
            ${assets.leftSig ? `<img src="${assets.leftSig}" alt="Signature" style="max-height:48px; max-width:130px; object-fit:contain;" />` : ''}
          </div>
          <div style="margin-top:4px;">${escapeHtml(cfg.leftSignerName)}</div>
        </td>
      </tr>
    </table>
  `
}

export function buildFinancialReportHtml(
  data: FinancialReportData,
  assets: { logo: string; stamp: string; rightSig: string; leftSig: string }
): string {
  const sum = (rows: FinancialReportRow[], cur: 'USD' | 'LBP') =>
    rows.filter((r) => r.currency === cur).reduce((acc, r) => acc + Number(r.amount || 0), 0)

  const currentLBP = sum(data.incomes, 'LBP') - sum(data.expenses, 'LBP')
  const currentUSD = sum(data.incomes, 'USD') - sum(data.expenses, 'USD')
  const finalLBP = Number(data.carriedForwardLBP || 0) + currentLBP
  const finalUSD = Number(data.carriedForwardUSD || 0) + currentUSD

  const lbpWords = data.lbpWordsOverride?.trim() || numberToArabicWords(finalLBP)
  const usdWords = data.usdWordsOverride?.trim() || numberToArabicWords(finalUSD)

  const tdStyle = 'border:1px solid #000; padding:5px 8px; text-align:center; font-size:13px;'
  const secHeaderStyle =
    'border:1px solid #000; padding:5px 8px; text-align:center; font-size:13.5px; font-weight:700; background-color:#BFBFBF;'

  const incomeRowsHtml = groupFinancialRows(data.incomes)
    .map(
      (r) => `
      <tr>
        <td style="${tdStyle}">${escapeHtml(r.description)}</td>
        <td style="${tdStyle}">${r.currency}</td>
        <td style="${tdStyle}" dir="ltr">${formatTableAmount(r.amount)}</td>
      </tr>`
    )
    .join('')

  const expenseRowsHtml = groupFinancialRows(data.expenses)
    .map(
      (r) => `
      <tr>
        <td style="${tdStyle}">${escapeHtml(r.description)}</td>
        <td style="${tdStyle}">${r.currency}</td>
        <td style="${tdStyle}" dir="ltr">${formatTableAmount(r.amount)}</td>
      </tr>`
    )
    .join('')

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.subject)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 22mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: 'Times New Roman', 'Noto Naskh Arabic', Times, serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    table { border-collapse: collapse; }
  </style>
</head>
<body>
  <div style="width:100%;">
    ${buildLetterheadHtml(data, assets.logo)}

    <table style="width:100%; border-collapse:collapse;" dir="rtl">
      <tr>
        <td colspan="3" style="${secHeaderStyle}">داخل في سنة ${data.year}</td>
      </tr>
      <tr>
        <td style="${tdStyle} font-weight:700; width:46%;">داخل</td>
        <td style="${tdStyle} font-weight:700; width:22%;">عملة</td>
        <td style="${tdStyle} font-weight:700; width:32%;">مبلغ</td>
      </tr>
      ${incomeRowsHtml || `<tr><td colspan="3" style="${tdStyle} color:#666;">لا يوجد مدخولات مسجلة</td></tr>`}
      <tr>
        <td colspan="3" style="${secHeaderStyle}">خارج في سنة ${data.year}</td>
      </tr>
      <tr>
        <td style="${tdStyle} font-weight:700;">خارج</td>
        <td style="${tdStyle} font-weight:700;">عملة</td>
        <td style="${tdStyle} font-weight:700;">مبلغ</td>
      </tr>
      ${expenseRowsHtml || `<tr><td colspan="3" style="${tdStyle} color:#666;">لا يوجد مصاريف مسجلة</td></tr>`}
    </table>

    <table style="width:100%; border-collapse:collapse; margin-top:4px;" dir="rtl">
      <tr>
        <td style="${tdStyle} font-weight:700; width:24%;"></td>
        <td style="${tdStyle} font-weight:700; width:36%;">USD</td>
        <td style="${tdStyle} font-weight:700; width:40%;">LBP</td>
      </tr>
      <tr>
        <td style="${tdStyle} font-weight:700;">رصيد منقول</td>
        <td style="${tdStyle}" dir="ltr">${formatMoney(data.carriedForwardUSD, 'USD')}</td>
        <td style="${tdStyle}" dir="ltr">${formatMoney(data.carriedForwardLBP, 'LBP')}</td>
      </tr>
      <tr>
        <td style="${tdStyle} font-weight:700;">رصيد حالي</td>
        <td style="${tdStyle}" dir="ltr">${formatMoney(currentUSD, 'USD')}</td>
        <td style="${tdStyle}" dir="ltr">${formatMoney(currentLBP, 'LBP')}</td>
      </tr>
      <tr>
        <td style="${tdStyle} font-weight:700;">رصيد نهائي</td>
        <td style="${tdStyle} font-weight:700;" dir="ltr">${formatMoney(finalUSD, 'USD')}</td>
        <td style="${tdStyle} font-weight:700;" dir="ltr">${formatMoney(finalLBP, 'LBP')}</td>
      </tr>
    </table>

    <table style="width:100%; border-collapse:collapse; margin-top:4px;" dir="rtl">
      <tr>
        <td style="${tdStyle} font-weight:700; width:16%;">فقط</td>
        <td style="${tdStyle} width:62%;">${escapeHtml(lbpWords)}</td>
        <td style="${tdStyle} font-weight:700; width:22%;">ليرة لبنانية</td>
      </tr>
      <tr>
        <td style="${tdStyle} font-weight:700;">فقط</td>
        <td style="${tdStyle}">${escapeHtml(usdWords)}</td>
        <td style="${tdStyle} font-weight:700;">دولار أمريكي</td>
      </tr>
    </table>

    ${buildFooterSignaturesHtml(data, assets)}
  </div>
</body>
</html>`
}

export function buildEventsReportHtml(
  data: EventsReportData,
  assets: { logo: string; stamp: string; rightSig: string; leftSig: string }
): string {
  const thStyle =
    'border:1px solid #000; padding:6px 8px; text-align:center; font-size:13.5px; font-weight:700; background-color:#ffffff;'
  const tdBase = 'border:1px solid #000; padding:5px 8px; text-align:center; font-size:13px;'

  const rowsHtml = data.rows
    .map((r, idx) => {
      const meta = EVENT_LEVEL_META[r.level] || EVENT_LEVEL_META.group
      const rowBg = `background-color:${meta.bg}; color:${meta.textColor};`
      return `
        <tr>
          <td style="${tdBase} ${rowBg}">${idx + 1}</td>
          <td style="${tdBase} ${rowBg}">${escapeHtml(r.activityName)}</td>
          <td style="${tdBase} ${rowBg}" dir="ltr">${escapeHtml(r.dateText)}</td>
          <td style="${tdBase} ${rowBg}">${escapeHtml(r.location)}</td>
          <td style="${tdBase} ${rowBg}">${escapeHtml(r.count)}</td>
          <td style="${tdBase} ${rowBg}">${escapeHtml(r.visitor)}</td>
        </tr>`
    })
    .join('')

  const legendOrder: EventActivityLevel[] = [
    'participation',
    'group',
    'commissariat',
    'association',
    'federation',
  ]

  const legendHtml = `
    <table style="width:100%; border-collapse:collapse; margin-top:20px; page-break-inside:avoid;" dir="rtl">
      <tr>
        ${legendOrder
          .map((lvl) => {
            const m = EVENT_LEVEL_META[lvl]
            return `
              <td style="width:20%; text-align:center; vertical-align:top; padding:4px;">
                <div style="display:inline-block; width:24px; height:14px; background-color:${m.bg}; border:1px solid #555; border-radius:3px; margin-bottom:4px;"></div>
                <div style="font-size:12px; font-weight:700;">${escapeHtml(m.label)}</div>
              </td>`
          })
          .join('')}
      </tr>
    </table>
  `

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.subject)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm 22mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: 'Times New Roman', 'Noto Naskh Arabic', Times, serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    table { border-collapse: collapse; }
  </style>
</head>
<body>
  <div style="width:100%;">
    ${buildLetterheadHtml(data, assets.logo)}

    <table style="width:100%; border-collapse:collapse;" dir="rtl">
      <thead>
        <tr>
          <th style="${thStyle} width:5%;">#</th>
          <th style="${thStyle} width:31%;">نوع النشاط</th>
          <th style="${thStyle} width:18%;">الزمان</th>
          <th style="${thStyle} width:24%;">المكان</th>
          <th style="${thStyle} width:7%;">عدد</th>
          <th style="${thStyle} width:15%;">زارنا من الجمعية</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="6" style="${tdBase} color:#666;">لا يوجد نشاطات مسجلة لهذه السنة</td></tr>`}
      </tbody>
    </table>

    ${legendHtml}
    ${buildFooterSignaturesHtml(data, assets)}
  </div>
</body>
</html>`
}

export function printHtmlAsPdf(html: string) {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe)
    return
  }
  doc.open()
  doc.write(html)
  doc.close()

  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
      setTimeout(() => {
        if (iframe.parentNode) document.body.removeChild(iframe)
      }, 1500)
    }, 250)
  }
}

export function downloadWordDoc(html: string, filename: string, orientation: 'portrait' | 'landscape' = 'portrait') {
  const wordDoc = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:w="urn:schemas-microsoft-com:office:word"
          xmlns="http://www.w3.org/TR/REC-html40"
          dir="rtl" lang="ar">
    <head>
      <meta charset="utf-8" />
      <xml>
        <w:WordDocument>
          <w:View>Print</w:View>
          <w:Zoom>100</w:Zoom>
          <w:DoNotOptimizeForBrowser/>
        </w:WordDocument>
      </xml>
      <style>
        @page Section1 {
          size: ${orientation === 'landscape' ? '297mm 210mm' : '210mm 297mm'};
          mso-page-orientation: ${orientation};
          margin: 14mm 22mm;
        }
        div.Section1 { page: Section1; }
      </style>
    </head>
    <body>
      <div class="Section1">
        ${html.replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '')}
      </div>
    </body>
    </html>
  `
  const blob = new Blob(['\ufeff', wordDoc], { type: 'application/msword;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.doc') ? filename : `${filename}.doc`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
