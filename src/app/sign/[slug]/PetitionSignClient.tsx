'use client'

import { useState, useEffect, useRef } from 'react'
import {
  Printer,
  Copy,
  Check,
  PenTool,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Eraser,
  Loader2,
  ArrowUp,
  ArrowDown,
  Pencil,
  X,
} from 'lucide-react'

interface SignatureRow {
  id: string
  fullName: string
  roleTitle: string
  signatureUrl: string
  createdAt: string
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const BRAND_STORAGE_KEY = 'sdc_official_letter_branding_v1'

export default function PetitionSignClient({ slug }: { slug: string }) {
  const [signatures, setSignatures] = useState<SignatureRow[]>([])
  const [canManage, setCanManage] = useState(false)
  const [loading, setLoading] = useState(true)

  // Branding loaded if leader previously saved custom overrides, defaulting to official transparent assets
  const [logoUrl, setLogoUrl] = useState('/sdc-logo.png')
  const [stampUrl, setStampUrl] = useState('/foj-khatem.png')
  const [secSigUrl, setSecSigUrl] = useState('/sig-petina.png')
  const [chefSigUrl, setChefSigUrl] = useState('/sig-ghinwa.png')

  // Form state
  const [fullName, setFullName] = useState('')
  const [roleTitle, setRoleTitle] = useState('')
  const [sigMode, setSigMode] = useState<'draw' | 'upload'>('draw')
  const [uploadedSigUrl, setUploadedSigUrl] = useState('')
  const [hasDrawn, setHasDrawn] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Edit modal state (logged-in leaders only)
  const [editingSig, setEditingSig] = useState<SignatureRow | null>(null)
  const [editName, setEditName] = useState('')
  const [editRole, setEditRole] = useState('')
  const [editSigUrl, setEditSigUrl] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const isDrawingRef = useRef(false)

  const fetchSignatures = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/public/petition?slug=${encodeURIComponent(slug)}`)
      const data = await res.json()
      if (res.ok) {
        setSignatures(data.signatures || [])
        setCanManage(Boolean(data.canManage))
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSignatures()
    try {
      const saved = localStorage.getItem(BRAND_STORAGE_KEY)
      if (saved) {
        const b = JSON.parse(saved)
        if (b.logoDataUrl) setLogoUrl(b.logoDataUrl)
        if (b.stampDataUrl) setStampUrl(b.stampDataUrl)
        if (b.secSigDataUrl) setSecSigUrl(b.secSigDataUrl)
        if (b.chefSigDataUrl) setChefSigUrl(b.chefSigDataUrl)
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  // Canvas drawing handlers (mouse + touch)
  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pt = getPoint(e)
    ctx.strokeStyle = '#000000'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(pt.x, pt.y)
    isDrawingRef.current = true
    setHasDrawn(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d')
    if (!ctx) return
    const pt = getPoint(e)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
  }

  const handlePointerUp = () => {
    isDrawingRef.current = false
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasDrawn(false)
  }

  const handleUploadSignature = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : ''
      if (!rawUrl) return
      // Resize to max 500x200 PNG for fast DB storage & crisp PDF rendering
      const img = new Image()
      img.onload = () => {
        const maxW = 500
        const maxH = 200
        const scale = Math.min(1, maxW / img.width, maxH / img.height)
        const c = document.createElement('canvas')
        c.width = Math.max(1, Math.round(img.width * scale))
        c.height = Math.max(1, Math.round(img.height * scale))
        const ctx = c.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, c.width, c.height)
          setUploadedSigUrl(c.toDataURL('image/png'))
        } else {
          setUploadedSigUrl(rawUrl)
        }
      }
      img.src = rawUrl
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatusMsg(null)

    const trimmedName = fullName.trim()
    if (!trimmedName) {
      setStatusMsg({ type: 'err', text: 'يرجى إدخال الاسم الكامل.' })
      return
    }

    let signatureUrl = ''
    if (sigMode === 'draw') {
      if (!hasDrawn || !canvasRef.current) {
        setStatusMsg({ type: 'err', text: 'يرجى رسم التوقيع في المربع المخصّص.' })
        return
      }
      signatureUrl = canvasRef.current.toDataURL('image/png')
    } else {
      if (!uploadedSigUrl) {
        setStatusMsg({ type: 'err', text: 'يرجى رفع صورة التوقيع.' })
        return
      }
      signatureUrl = uploadedSigUrl
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/public/petition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          fullName: trimmedName,
          roleTitle: roleTitle.trim(),
          signatureUrl,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'تعذّر حفظ التوقيع')

      setSignatures((prev) => [...prev, data.signature])
      setFullName('')
      setRoleTitle('')
      setUploadedSigUrl('')
      clearCanvas()
      setStatusMsg({ type: 'ok', text: 'تمت إضافة توقيعك بنجاح في الجدول أدناه.' })
    } catch (err: unknown) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذّر حفظ التوقيع',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteSig = async (id: string) => {
    try {
      const res = await fetch(`/api/public/petition?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setSignatures((prev) => prev.filter((s) => s.id !== id))
      }
    } catch {
      // ignore
    }
  }

  const handleMoveSig = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= signatures.length) return
    const next = [...signatures]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    setSignatures(next)
    try {
      await fetch('/api/public/petition', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: next.map((s) => s.id) }),
      })
    } catch {
      // ignore
    }
  }

  const openEditModal = (sig: SignatureRow) => {
    setEditingSig(sig)
    setEditName(sig.fullName)
    setEditRole(sig.roleTitle)
    setEditSigUrl('')
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSig || !editName.trim()) return
    setSavingEdit(true)
    try {
      const res = await fetch('/api/public/petition', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingSig.id,
          fullName: editName.trim(),
          roleTitle: editRole.trim(),
          ...(editSigUrl ? { signatureUrl: editSigUrl } : {}),
        }),
      })
      const data = await res.json()
      if (res.ok && data.signature) {
        setSignatures((prev) => prev.map((s) => (s.id === editingSig.id ? data.signature : s)))
        setEditingSig(null)
      }
    } finally {
      setSavingEdit(false)
    }
  }

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const totalRows = Math.max(15, signatures.length)

  const handleExportPdf = () => {
    const origin = window.location.origin
    const resolveAsset = (u: string) => (u.startsWith('/') ? `${origin}${u}` : u)
    const logoHtml = `<img src="${resolveAsset(logoUrl || '/sdc-logo.png')}" alt="Scouts des Cèdres" style="height:92px;width:92px;object-fit:contain;" />`
    const absStampUrl = stampUrl ? resolveAsset(stampUrl) : `${origin}/foj-khatem.png`
    const absSecSigUrl = secSigUrl ? resolveAsset(secSigUrl) : `${origin}/sig-petina.png`
    const absChefSigUrl = chefSigUrl ? resolveAsset(chefSigUrl) : `${origin}/sig-ghinwa.png`

    const letterheadHtml = `
      <div class="header">
        <div class="header-left" dir="ltr">
          <div>Scouts des Cèdres</div>
          <div>Commissariat Jbeil</div>
          <div>Group Saint Jean-Marc</div>
        </div>
        <div style="display:flex;justify-content:center;">${logoHtml}</div>
        <div class="header-right" dir="rtl">
          <div>جمعية كشافة الأرز</div>
          <div>مفوضية جبيل</div>
          <div>فوج سان جان مارك</div>
        </div>
      </div>`

    const rowsHtml = Array.from({ length: totalRows }, (_, idx) => {
      const sig = signatures[idx]
      return `
        <tr>
          <td style="width:42px;text-align:center;">${idx + 1}</td>
          <td style="width:32%;padding:6px 10px;">${sig ? escapeHtml(sig.fullName) : ''}</td>
          <td style="width:28%;padding:6px 10px;">${sig ? escapeHtml(sig.roleTitle) : ''}</td>
          <td style="text-align:center;height:46px;padding:3px;">
            ${sig?.signatureUrl ? `<img src="${sig.signatureUrl}" style="height:36px;width:110px;object-fit:contain;margin:auto;display:block;filter:grayscale(100%) contrast(180%) brightness(85%);" />` : ''}
          </td>
        </tr>`
    }).join('')

    const html = `<!doctype html>
<html lang="ar">
<head>
  <meta charset="utf-8" />
  <title>كتاب رسمي ص ٢٠٢٦/٤٧</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;700&family=Tinos:wght@400;700&display=swap');
    @page { size: A4 portrait; margin: 11mm 15mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: 'Times New Roman', 'Tinos', 'Noto Naskh Arabic', Times, serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-1 {
      min-height: 268mm;
      max-height: 274mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .header {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 10px;
      padding-bottom: 6px;
      border-bottom: 1.5px solid #0f172a;
    }
    .header-left { text-align: left; font-size: 12.5px; line-height: 1.38; font-family: Arial, Helvetica, sans-serif; }
    .header-right { text-align: right; font-size: 13px; line-height: 1.42; font-weight: 700; }
    .meta { display: flex; justify-content: flex-end; padding-top: 6px; font-size: 12.5px; line-height: 1.45; }
    .salutation { text-align: center; font-size: 17px; font-weight: 700; margin: 8px 0 4px; }
    .cc { text-align: center; font-size: 14px; font-weight: 700; margin-bottom: 10px; }
    .subject { font-size: 15px; font-weight: 700; margin-bottom: 6px; line-height: 1.55; }
    .greeting { text-align: center; font-size: 15px; font-weight: 700; margin-bottom: 8px; }
    .p { font-size: 14.5px; line-height: 1.66; margin: 0 0 6px; text-align: justify; }
    .ol { font-size: 14.5px; line-height: 1.62; margin: 0 0 6px; padding-right: 22px; }
    .ol li { margin-bottom: 4px; text-align: justify; }
    .closing { font-size: 14.5px; font-weight: 700; margin-top: 10px; text-align: left; }
    .footer {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      align-items: center;
      text-align: center;
      gap: 12px;
      padding-top: 10px;
      font-size: 13.5px;
      font-weight: 700;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .page-break { page-break-before: always; break-before: page; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 13px; }
    th, td { border: 1px solid #0f172a; }
    th { background: #f8fafc; padding: 7px 6px; font-weight: 700; text-align: center; }
  </style>
</head>
<body>
  <div class="page-1">
    <div>
    ${letterheadHtml}
    <div class="meta" dir="rtl">
      <div style="text-align:left;">
        <div>في ٢٠٢٦/١٢/١٤</div>
        <div>ص ٢٠٢٦/٤٧</div>
      </div>
    </div>

    <div class="salutation" dir="rtl">حضرة المفوض العام / القيادة العامة لجمعية كشافة الأرز المحترمين،</div>
    <div class="cc" dir="rtl">نسخة إلى: مفوض منطقة جبيل، القائد رولان نصر</div>

    <div dir="rtl">
      <div class="subject">الموضوع: موقف قيادة فوج سان جان مارك – جبيل من التعامل مع مفوضية جبيل وطلب تدخّل المفوضية العامة</div>
      <div class="greeting">تحية كشفية وبعد...</div>

      <p class="p">
        نرفع إليكم هذا الكتاب باسم قيادة فوج سان جان مارك – جبيل مجتمعةً، لنؤكّد أولاً على انتمائنا الراسخ والتزامنا الكامل بجمعية كشافة الأرز وأنظمتها ومبادئها، وعلى علاقتنا الأخوية المتينة مع القيادة العامة وسائر الأفواج، مشدّدين على أنّه لا يوجد لدينا أيّ إشكالٍ مع الجمعية أو مع أيّ فوجٍ آخر.
      </p>
      <p class="p">
        إلّا أننا نجد أنفسنا مضطرّين لرفع هذا الأمر إلى قيادتكم بسبب التصرّفات المتكرّرة وغير اللائقة الصادرة عن مفوض منطقة جبيل، القائد رولان نصر، في تعامله معنا على الصعيدين الشخصي والكشفي، والتي بلغت مؤخّراً حدّاً لا يمكن القبول به.
      </p>
      <p class="p">
        فقد سبق للمفوض المذكور أن طلب من قائدة الفوج إعداد لوائح بأسماء القادة واحتياجاتهم التدريبية تحضيراً لدورةٍ مقرّرة في ١٦ كانون الثاني. وخلال تلك الفترة، ألمّ بنا ظرفٌ إنسانيٌّ وعائليٌّ أليم تمثّل بوفاة طفلٍ (١٢ عاماً) من عائلة مساعد قائد الفوج، ما أثّر بشكلٍ مباشر على قائدة الفوج والقيادة وانشغالهم بمراسم الحداد والعزاء، وأدّى إلى تأخّرٍ غير مقصود في تسليم المطلوب.
      </p>
      <p class="p">
        وبدلاً من أن يبدي مفوض المنطقة الحدّ الأدنى من التعاطف والأخوّة الكشفية في هذا الظرف، بادر إلى إرسال رسائل صوتية تتضمّن عبارات استخفافٍ وتقليلِ احترامٍ وتهكّمٍ بحق قائدة الفوج وعملها القيادي (علماً أن التسجيلات الصوتية محفوظة لدينا وجاهزة لتقديمها للمفوضية العامة عند الطلب).
      </p>
      <p class="p">
        إنّ قيادة فوج سان جان مارك – جبيل، بكامل أعضائها وبالإجماع، ترفض رفضاً قاطعاً هذا الأسلوب الذي يسيء إلى كرامة القادة وإلى الروح الكشفية، وبناءً عليه نعلن ما يلي:
      </p>

      <ol class="ol">
        <li><strong>مطالبة المفوضية العامة بالتدخّل الفوري</strong> للنظر في هذه التجاوزات ومساءلة مفوض منطقة جبيل، القائد رولان نصر، عمّا بدر منه من إساءة متكررة.</li>
        <li><strong>تعليق أيّ تعاملٍ إداريٍّ أو كشفيٍّ أو مشاركةٍ في أنشطة ودورات مفوضية جبيل</strong> بشكلٍ كامل، طالما أنّ القائد رولان نصر يتولّى مهام مفوض المنطقة.</li>
        <li><strong>استمرار الفوج</strong> في نشاطاته الداخلية وتعاونه المباشر والكامل مع الجمعية الأم والمفوضية العامة وسائر الأفواج، وفاءً لوعدنا الكشفي ولمسيرة الجمعية.</li>
      </ol>

      <p class="p">آملين من قيادتكم الحكيمة اتخاذ الإجراءات المناسبة بما يصون كرامة القادة وهيبة العمل الكشفي في جمعيتنا.</p>
      <div class="closing">ودمتم ذخراً للحركة الكشفية ...</div>
    </div>
    </div>

    <div class="footer" dir="rtl">
      <div>
        <div>أمين سرّ الفوج</div>
        <div style="height:38px;display:flex;align-items:center;justify-content:center;">
          <img src="${absSecSigUrl}" style="max-height:34px;max-width:102px;object-fit:contain;" />
        </div>
        <div>القائدة بيتينا أبي حنا</div>
      </div>
      <div style="color:#94a3b8;font-weight:400;">
        <img src="${absStampUrl}" style="height:102px;width:102px;object-fit:contain;margin:auto;" />
      </div>
      <div>
        <div>قائد الفوج</div>
        <div style="height:38px;display:flex;align-items:center;justify-content:center;">
          <img src="${absChefSigUrl}" style="max-height:34px;max-width:102px;object-fit:contain;" />
        </div>
        <div>القائدة غنوى العنيسي</div>
      </div>
    </div>
  </div>

  <div class="page-break">
    ${letterheadHtml}
    <div dir="rtl" style="text-align:center;margin-top:16px;">
      <div style="font-size:17px;font-weight:700;">تواقيع أعضاء قيادة فوج سان جان مارك – جبيل (بالإجماع)</div>
      <div style="font-size:13px;color:#475569;margin-top:4px;">ملحق بالكتاب الصادر بتاريخ ٢٠٢٦/١٢/١٤ — رقم ص ٢٠٢٦/٤٧</div>
    </div>

    <table dir="rtl">
      <thead>
        <tr>
          <th style="width:42px;">#</th>
          <th>الاسم الكامل</th>
          <th>الصفة / المهمة</th>
          <th>التوقيع</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</body>
</html>`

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
        }, 1000)
      }, 250)
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 py-4 sm:py-8 px-2 sm:px-4">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;700&family=Tinos:wght@400;700&display=swap');
      `}</style>
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Top Public / Leader Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm sm:text-base font-black text-slate-900">
              كتاب رسمي ص ٢٠٢٦/٤٧ — تواقيع القيادة
            </h1>
            <p className="text-xs text-slate-500">
              عدد التواقيع المسجّلة: <span className="font-bold text-teal-800">{signatures.length}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'تم نسخ الرابط' : 'نسخ الرابط'}
            </button>

            {canManage && (
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-900 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                تصدير PDF
              </button>
            )}
          </div>
        </div>

        {/* Letter HTML Document */}
        <article
          style={{ fontFamily: "'Times New Roman', 'Tinos', 'Noto Naskh Arabic', Times, serif" }}
          className="bg-white border border-slate-300 shadow-sm rounded-2xl p-5 sm:p-12 text-slate-900 space-y-5"
        >
          {/* Letterhead */}
          <div className="grid grid-cols-3 items-center gap-3 pb-3 border-b-2 border-slate-900">
            <div className="text-left text-xs sm:text-sm leading-snug" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }} dir="ltr">
              <div>Scouts des Cèdres</div>
              <div>Commissariat Jbeil</div>
              <div>Group Saint Jean-Marc</div>
            </div>

            <div className="flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoUrl || '/sdc-logo.png'} alt="Scouts des Cèdres" className="h-24 w-24 sm:h-28 sm:w-28 object-contain" />
            </div>

            <div className="text-right text-xs sm:text-sm leading-snug font-bold" dir="rtl">
              <div>جمعية كشافة الأرز</div>
              <div>مفوضية جبيل</div>
              <div>فوج سان جان مارك</div>
            </div>
          </div>

          <div dir="rtl" className="flex justify-end">
            <div className="text-left text-xs sm:text-sm leading-relaxed">
              <div>في ٢٠٢٦/١٢/١٤</div>
              <div>ص ٢٠٢٦/٤٧</div>
            </div>
          </div>

          <div dir="rtl" className="text-center space-y-1.5">
            <div className="text-base sm:text-lg font-bold">
              حضرة المفوض العام / القيادة العامة لجمعية كشافة الأرز المحترمين،
            </div>
            <div className="text-xs sm:text-sm font-bold text-slate-700">
              نسخة إلى: مفوض منطقة جبيل، القائد رولان نصر
            </div>
          </div>

          <div dir="rtl" className="space-y-3 text-base sm:text-[17px] leading-relaxed">
            <div className="font-bold">
              الموضوع: موقف قيادة فوج سان جان مارك – جبيل من التعامل مع مفوضية جبيل وطلب تدخّل المفوضية العامة
            </div>
            <div className="text-center font-bold">تحية كشفية وبعد...</div>

            <p className="text-justify leading-loose">
              نرفع إليكم هذا الكتاب باسم قيادة فوج سان جان مارك – جبيل مجتمعةً، لنؤكّد أولاً على انتمائنا الراسخ والتزامنا الكامل بجمعية كشافة الأرز وأنظمتها ومبادئها، وعلى علاقتنا الأخوية المتينة مع القيادة العامة وسائر الأفواج، مشدّدين على أنّه لا يوجد لدينا أيّ إشكالٍ مع الجمعية أو مع أيّ فوجٍ آخر.
            </p>
            <p className="text-justify leading-loose">
              إلّا أننا نجد أنفسنا مضطرّين لرفع هذا الأمر إلى قيادتكم بسبب التصرّفات المتكرّرة وغير اللائقة الصادرة عن مفوض منطقة جبيل، القائد رولان نصر، في تعامله معنا على الصعيدين الشخصي والكشفي، والتي بلغت مؤخّراً حدّاً لا يمكن القبول به.
            </p>
            <p className="text-justify leading-loose">
              فقد سبق للمفوض المذكور أن طلب من قائدة الفوج إعداد لوائح بأسماء القادة واحتياجاتهم التدريبية تحضيراً لدورةٍ مقرّرة في ١٦ كانون الثاني. وخلال تلك الفترة، ألمّ بنا ظرفٌ إنسانيٌّ وعائليٌّ أليم تمثّل بوفاة طفلٍ (١٢ عاماً) من عائلة مساعد قائد الفوج، ما أثّر بشكلٍ مباشر على قائدة الفوج والقيادة وانشغالهم بمراسم الحداد والعزاء، وأدّى إلى تأخّرٍ غير مقصود في تسليم المطلوب.
            </p>
            <p className="text-justify leading-loose">
              وبدلاً من أن يبدي مفوض المنطقة الحدّ الأدنى من التعاطف والأخوّة الكشفية في هذا الظرف، بادر إلى إرسال رسائل صوتية تتضمّن عبارات استخفافٍ وتقليلِ احترامٍ وتهكّمٍ بحق قائدة الفوج وعملها القيادي (علماً أن التسجيلات الصوتية محفوظة لدينا وجاهزة لتقديمها للمفوضية العامة عند الطلب).
            </p>
            <p className="text-justify leading-loose">
              إنّ قيادة فوج سان جان مارك – جبيل، بكامل أعضائها وبالإجماع، ترفض رفضاً قاطعاً هذا الأسلوب الذي يسيء إلى كرامة القادة وإلى الروح الكشفية، وبناءً عليه نعلن ما يلي:
            </p>

            <ol className="list-decimal pr-6 space-y-2 text-justify leading-loose">
              <li>
                <strong>مطالبة المفوضية العامة بالتدخّل الفوري</strong> للنظر في هذه التجاوزات ومساءلة مفوض منطقة جبيل، القائد رولان نصر، عمّا بدر منه من إساءة متكررة.
              </li>
              <li>
                <strong>تعليق أيّ تعاملٍ إداريٍّ أو كشفيٍّ أو مشاركةٍ في أنشطة ودورات مفوضية جبيل</strong> بشكلٍ كامل، طالما أنّ القائد رولان نصر يتولّى مهام مفوض المنطقة.
              </li>
              <li>
                <strong>استمرار الفوج</strong> في نشاطاته الداخلية وتعاونه المباشر والكامل مع الجمعية الأم والمفوضية العامة وسائر الأفواج، وفاءً لوعدنا الكشفي ولمسيرة الجمعية.
              </li>
            </ol>

            <p className="text-justify leading-loose">
              آملين من قيادتكم الحكيمة اتخاذ الإجراءات المناسبة بما يصون كرامة القادة وهيبة العمل الكشفي في جمعيتنا.
            </p>
            <div className="text-left font-bold pt-2">ودمتم ذخراً للحركة الكشفية ...</div>
          </div>

          <div dir="rtl" className="grid grid-cols-3 items-center text-center gap-3 pt-8 text-xs sm:text-sm font-bold">
            <div className="space-y-1">
              <div>أمين سرّ الفوج</div>
              {secSigUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={secSigUrl} alt="Secretary sig" className="max-h-10 max-w-[105px] mx-auto object-contain" />
              )}
              <div>القائدة بيتينا أبي حنا</div>
            </div>
            <div className="text-slate-400 font-normal">
              {stampUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={stampUrl} alt="Stamp" className="h-28 w-28 mx-auto object-contain" />
              ) : (
                '(ختم الفوج)'
              )}
            </div>
            <div className="space-y-1">
              <div>قائد الفوج</div>
              {chefSigUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={chefSigUrl} alt="Chef sig" className="max-h-10 max-w-[105px] mx-auto object-contain" />
              )}
              <div>القائدة غنوى العنيسي</div>
            </div>
          </div>
        </article>

        {/* Public Sign Form */}
        <section dir="rtl" className="bg-white rounded-2xl border-2 border-teal-700/30 p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <PenTool className="h-5 w-5 text-teal-800" />
            <h2 className="text-base sm:text-lg font-black text-slate-900">
              أضف اسمك وتوقيعك في الجدول (لأعضاء القيادة)
            </h2>
          </div>

          {statusMsg && (
            <div
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {statusMsg.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: القائد / القائدة ..."
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الصفة / المهمة</label>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="مثال: قائد وحدة / أمين تجهيزات"
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">التوقيع *</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSigMode('draw')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      sigMode === 'draw' ? 'bg-teal-900 text-white border-teal-900' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    رسم باليد
                  </button>
                  <button
                    type="button"
                    onClick={() => setSigMode('upload')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      sigMode === 'upload' ? 'bg-teal-900 text-white border-teal-900' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    رفع صورة التوقيع
                  </button>
                </div>
              </div>

              {sigMode === 'draw' ? (
                <div className="space-y-1.5">
                  <canvas
                    ref={canvasRef}
                    width={600}
                    height={180}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    className="w-full h-36 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl touch-none cursor-crosshair"
                  />
                  <div className="flex justify-between items-center text-[11px] text-slate-500">
                    <span>وقّع بالإصبع أو بالماوس داخل المربع</span>
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="inline-flex items-center gap-1 text-rose-700 font-bold hover:underline cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      مسح
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <label className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-slate-300 hover:bg-slate-50 cursor-pointer text-xs font-bold text-slate-700">
                    <Upload className="h-4 w-4" />
                    <span>{uploadedSigUrl ? 'تغيير صورة التوقيع' : 'اختر صورة التوقيع'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadSignature(e.target.files?.[0])}
                    />
                  </label>
                  {uploadedSigUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={uploadedSigUrl} alt="Preview" className="h-16 object-contain border border-slate-200 rounded-lg p-1 bg-white" />
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-teal-900 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {submitting ? 'جارٍ الحفظ...' : 'إضافة الاسم والتوقيع إلى الجدول'}
            </button>
          </form>
        </section>

        {/* Page 3: Signature Table */}
        <section
          style={{ fontFamily: "'Times New Roman', 'Tinos', 'Noto Naskh Arabic', Times, serif" }}
          className="bg-white border border-slate-300 shadow-sm rounded-2xl p-4 sm:p-10 text-slate-900 space-y-4"
        >
          <div dir="rtl" className="text-center space-y-1">
            <h2 className="text-base sm:text-lg font-bold">
              تواقيع أعضاء قيادة فوج سان جان مارك – جبيل (بالإجماع)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              ملحق بالكتاب الصادر بتاريخ ٢٠٢٦/١٢/١٤ — رقم ص ٢٠٢٦/٤٧
            </p>
          </div>

          <div className="overflow-x-auto">
            <table dir="rtl" className="w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="border border-slate-900 py-2 px-2 w-10 text-center">#</th>
                  <th className="border border-slate-900 py-2 px-3 text-right">الاسم الكامل</th>
                  <th className="border border-slate-900 py-2 px-3 text-right">الصفة / المهمة</th>
                  <th className="border border-slate-900 py-2 px-3 text-center">التوقيع</th>
                  {canManage && <th className="border border-slate-900 py-2 px-2 w-28 text-center">إدارة</th>}
                </tr>
              </thead>
              <tbody>
                {loading && signatures.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 5 : 4} className="border border-slate-900 py-6 text-center text-slate-400">
                      جارٍ تحميل التواقيع...
                    </td>
                  </tr>
                ) : (
                  Array.from({ length: totalRows }, (_, idx) => {
                    const sig = signatures[idx]
                    return (
                      <tr key={sig ? sig.id : `empty-${idx}`}>
                        <td className="border border-slate-900 py-2 px-2 text-center font-bold">{idx + 1}</td>
                        <td className="border border-slate-900 py-2 px-3">{sig?.fullName || ''}</td>
                        <td className="border border-slate-900 py-2 px-3">{sig?.roleTitle || ''}</td>
                        <td className="border border-slate-900 py-1 px-2 text-center h-12">
                          {sig?.signatureUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={sig.signatureUrl}
                              alt={sig.fullName}
                              className="h-10 w-28 object-contain mx-auto grayscale contrast-150 brightness-90"
                            />
                          )}
                        </td>
                        {canManage && (
                          <td className="border border-slate-900 py-1 px-1 text-center">
                            {sig && (
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleMoveSig(idx, -1)}
                                  disabled={idx === 0}
                                  title="تحريك للأعلى"
                                  className="p-1 text-slate-600 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveSig(idx, 1)}
                                  disabled={idx >= signatures.length - 1}
                                  title="تحريك للأسفل"
                                  className="p-1 text-slate-600 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(sig)}
                                  title="تعديل"
                                  className="p-1 text-teal-700 hover:bg-teal-50 rounded cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSig(sig.id)}
                                  title="حذف التوقيع"
                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {editingSig && (
          <div
            data-modal="true"
            dir="rtl"
            className="fixed inset-0 z-[75] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setEditingSig(null)}
          >
            <form
              onSubmit={handleSaveEdit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900">تعديل بيانات التوقيع</h3>
                <button
                  type="button"
                  onClick={() => setEditingSig(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الصفة / المهمة</label>
                <input
                  type="text"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">تغيير صورة التوقيع (اختياري)</label>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 hover:bg-slate-50 cursor-pointer text-xs font-bold text-slate-700">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{editSigUrl ? 'تم اختيار صورة جديدة ✓' : 'رفع صورة جديدة'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const r = new FileReader()
                      r.onload = () => {
                        if (typeof r.result === 'string') setEditSigUrl(r.result)
                      }
                      r.readAsDataURL(file)
                    }}
                  />
                </label>
              </div>

              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setEditingSig(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-teal-900 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? 'جارٍ الحفظ...' : 'حفظ التعديل'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
