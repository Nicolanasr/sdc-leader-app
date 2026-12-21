'use client'

import { useState, useEffect, useMemo } from 'react'
import { X, Plus, Trash2, FileText, Download, Printer, Settings2, Eye } from 'lucide-react'
import YearlyReportHeaderEditor from './YearlyReportHeaderEditor'
import {
  type FinancialReportData,
  type FinancialReportRow,
  type ReportHeaderConfig,
  buildFinancialReportHtml,
  downloadWordDoc,
  groupFinancialRows,
  printHtmlAsPdf,
  resolveHeaderAssets,
  toArabicReportText,
} from '@/utils/yearlyReportExport'

interface TxInput {
  id: string
  type?: string
  transaction_type?: string
  scope?: string
  amount: number
  currency?: string
  transaction_date?: string
  created_at?: string
  description: string
  status?: string
  is_deleted?: boolean
}

interface Props {
  isOpen: boolean
  onClose: () => void
  transactions: TxInput[]
  initialYear: number
  groupName: string
}

function makeDefaultHeader(year: number, groupName: string): ReportHeaderConfig {
  return {
    leftOrg: 'Scouts des Cèdres',
    leftCommissariat: 'Commissariat Jbeil',
    leftGroup: `Group ${groupName || 'Saint Jean-Marc'}`,
    rightOrg: 'جمعية كشافة الأرز',
    rightCommissariat: 'مفوضية جبيل',
    rightGroup: 'فوج سان جان مارك',
    dateText: `${year + 1}\\1\\2`,
    refText: `${year + 1}\\ 3`,
    addresseeLine1: 'حضرة المفوّض العام القائد جواد غصوب',
    addresseeLine2: 'و اعضاء الموفوضية العامة المحترمين',
    addresseeLine3: 'بواسطة مفوض جبيل القائد روالن نصر المحترم ،',
    subject: `تقرير المالي لفوج سان جان مارك لسنة ${year}.`,
    greeting: 'تحية كشفيّة وبعد...',
    logoUrl: '/sdc-logo.png',
    stampUrl: '/foj-khatem.png',
    rightSignerTitle: 'امين صندوق الفوج',
    rightSignerName: 'القائد فرنسوا ابي شر',
    rightSignerSigUrl: '/sig-francois.png',
    leftSignerTitle: 'قائد الفوج',
    leftSignerName: 'القائدة غنوى العنيسي',
    leftSignerSigUrl: '/sig-ghinwa.png',
  }
}

function getTxYear(t: TxInput): number {
  const d = t.transaction_date || t.created_at || ''
  const y = parseInt(d.slice(0, 4), 10)
  return Number.isFinite(y) ? y : new Date().getFullYear()
}

export default function YearlyFinancialReportModal({
  isOpen,
  onClose,
  transactions,
  initialYear,
  groupName,
}: Props) {
  const [year, setYear] = useState(initialYear)
  const [includeTroops, setIncludeTroops] = useState(false)
  const [activeTab, setActiveTab] = useState<'edit' | 'header' | 'preview'>('edit')
  const [exporting, setExporting] = useState(false)

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([2023, 2024, 2025, 2026, initialYear])
    transactions.forEach((t) => yrs.add(getTxYear(t)))
    return Array.from(yrs).sort((a, b) => b - a)
  }, [transactions, initialYear])

  const [report, setReport] = useState<FinancialReportData>(() => ({
    ...makeDefaultHeader(initialYear, groupName),
    year: initialYear,
    incomes: [],
    expenses: [],
    carriedForwardLBP: 0,
    carriedForwardUSD: 0,
    lbpWordsOverride: '',
    usdWordsOverride: '',
  }))

  useEffect(() => {
    if (!isOpen) return
    const validTxs = transactions.filter(
      (t) =>
        !t.is_deleted &&
        (t.status || 'approved') === 'approved' &&
        (includeTroops || (t.scope || 'group') === 'group')
    )

    let cfLBP = 0
    let cfUSD = 0
    const incomes: FinancialReportRow[] = []
    const expenses: FinancialReportRow[] = []

    const sorted = [...validTxs].sort((a, b) =>
      (a.transaction_date || a.created_at || '').localeCompare(b.transaction_date || b.created_at || '')
    )

    for (const t of sorted) {
      const y = getTxYear(t)
      const txType = (t.type || t.transaction_type || 'expense').toLowerCase()
      const cur: 'USD' | 'LBP' = t.currency === 'LBP' ? 'LBP' : 'USD'
      const amt = Number(t.amount || 0)

      if (y < year) {
        const delta = txType === 'income' ? amt : -amt
        if (cur === 'LBP') cfLBP += delta
        else cfUSD += delta
      } else if (y === year) {
        const row: FinancialReportRow = {
          id: t.id,
          description: toArabicReportText(t.description || ''),
          currency: cur,
          amount: amt,
        }
        if (txType === 'income') incomes.push(row)
        else expenses.push(row)
      }
    }

    setReport((prev) => ({
      ...prev,
      year,
      dateText: `${year + 1}\\1\\2`,
      refText: `${year + 1}\\ 3`,
      subject: `تقرير المالي لفوج سان جان مارك لسنة ${year}.`,
      incomes: groupFinancialRows(incomes),
      expenses: groupFinancialRows(expenses),
      carriedForwardLBP: cfLBP,
      carriedForwardUSD: cfUSD,
      lbpWordsOverride: '',
      usdWordsOverride: '',
    }))
  }, [isOpen, year, transactions, includeTroops])

  const previewHtml = useMemo(
    () =>
      buildFinancialReportHtml(report, {
        logo: report.logoUrl,
        stamp: report.stampUrl,
        rightSig: report.rightSignerSigUrl,
        leftSig: report.leftSignerSigUrl,
      }),
    [report]
  )

  if (!isOpen) return null

  const updateRow = (
    kind: 'incomes' | 'expenses',
    id: string,
    patch: Partial<FinancialReportRow>
  ) => {
    setReport((prev) => ({
      ...prev,
      [kind]: prev[kind].map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }))
  }

  const addRow = (kind: 'incomes' | 'expenses') => {
    setReport((prev) => ({
      ...prev,
      [kind]: [
        ...prev[kind],
        { id: `custom-${Date.now()}-${Math.random()}`, description: '', currency: 'USD', amount: 0 },
      ],
    }))
  }

  const removeRow = (kind: 'incomes' | 'expenses', id: string) => {
    setReport((prev) => ({
      ...prev,
      [kind]: prev[kind].filter((r) => r.id !== id),
    }))
  }

  const handleExportPdf = async () => {
    setExporting(true)
    try {
      const assets = await resolveHeaderAssets(report)
      const html = buildFinancialReportHtml(report, assets)
      printHtmlAsPdf(html)
    } finally {
      setExporting(false)
    }
  }

  const handleExportWord = async () => {
    setExporting(true)
    try {
      const assets = await resolveHeaderAssets(report)
      const html = buildFinancialReportHtml(report, assets)
      downloadWordDoc(html, `تقرير_المالي_فوج_سان_جان_مارك_${report.year}.doc`, 'portrait')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4">
      <div className="bg-white w-full max-w-6xl h-[92vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-teal-700" />
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                Yearly Financial Report (تقرير المالي السنوي)
              </h2>
              <p className="text-[11px] text-slate-500">
                Select year, edit rows/header/signatures, preview, and export as PDF or Word.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>

            <label className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-600 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeTroops}
                onChange={(e) => setIncludeTroops(e.target.checked)}
              />
              Include Troops
            </label>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-slate-200 bg-white text-xs font-bold">
          <button
            onClick={() => setActiveTab('edit')}
            className={`px-3 py-1.5 rounded-lg transition ${activeTab === 'edit' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            Edit Rows & Balances
          </button>
          <button
            onClick={() => setActiveTab('header')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${activeTab === 'header' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            <Settings2 className="h-3.5 w-3.5" /> Header, Logos & Signatures
          </button>
          <button
            onClick={() => setActiveTab('preview')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg transition ${activeTab === 'preview' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            <Eye className="h-3.5 w-3.5" /> Full Preview
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-4 bg-slate-100/60">
          {activeTab === 'edit' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Incomes */}
              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-emerald-800" dir="rtl">
                    داخل في سنة {report.year} ({report.incomes.length})
                  </h3>
                  <button
                    onClick={() => addRow('incomes')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Income
                  </button>
                </div>
                <div className="space-y-1.5 max-h-[38vh] overflow-y-auto pr-1">
                  {report.incomes.map((row) => (
                    <div key={row.id} className="flex items-center gap-1.5 text-xs">
                      <input
                        value={row.description}
                        onChange={(e) => updateRow('incomes', row.id, { description: e.target.value })}
                        className="flex-1 px-2 py-1 rounded border border-slate-200"
                        dir="rtl"
                        placeholder="الوصف"
                      />
                      <select
                        value={row.currency}
                        onChange={(e) =>
                          updateRow('incomes', row.id, { currency: e.target.value as 'USD' | 'LBP' })
                        }
                        className="px-1.5 py-1 rounded border border-slate-200 font-bold"
                      >
                        <option value="USD">USD</option>
                        <option value="LBP">LBP</option>
                      </select>
                      <input
                        type="number"
                        step="any"
                        value={row.amount}
                        onChange={(e) =>
                          updateRow('incomes', row.id, { amount: parseFloat(e.target.value) || 0 })
                        }
                        className="w-28 px-2 py-1 rounded border border-slate-200 text-right"
                      />
                      <button
                        onClick={() => removeRow('incomes', row.id)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Expenses */}
              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-rose-800" dir="rtl">
                    خارج في سنة {report.year} ({report.expenses.length})
                  </h3>
                  <button
                    onClick={() => addRow('expenses')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Expense
                  </button>
                </div>
                <div className="space-y-1.5 max-h-[38vh] overflow-y-auto pr-1">
                  {report.expenses.map((row) => (
                    <div key={row.id} className="flex items-center gap-1.5 text-xs">
                      <input
                        value={row.description}
                        onChange={(e) => updateRow('expenses', row.id, { description: e.target.value })}
                        className="flex-1 px-2 py-1 rounded border border-slate-200"
                        dir="rtl"
                        placeholder="الوصف"
                      />
                      <select
                        value={row.currency}
                        onChange={(e) =>
                          updateRow('expenses', row.id, { currency: e.target.value as 'USD' | 'LBP' })
                        }
                        className="px-1.5 py-1 rounded border border-slate-200 font-bold"
                      >
                        <option value="USD">USD</option>
                        <option value="LBP">LBP</option>
                      </select>
                      <input
                        type="number"
                        step="any"
                        value={row.amount}
                        onChange={(e) =>
                          updateRow('expenses', row.id, { amount: parseFloat(e.target.value) || 0 })
                        }
                        className="w-28 px-2 py-1 rounded border border-slate-200 text-right"
                      />
                      <button
                        onClick={() => removeRow('expenses', row.id)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Balances & Arabic Words */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">رصيد منقول (USD)</label>
                  <input
                    type="number"
                    step="any"
                    value={report.carriedForwardUSD}
                    onChange={(e) =>
                      setReport((p) => ({ ...p, carriedForwardUSD: parseFloat(e.target.value) || 0 }))
                    }
                    className="w-full px-2 py-1.5 rounded border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">رصيد منقول (LBP)</label>
                  <input
                    type="number"
                    step="any"
                    value={report.carriedForwardLBP}
                    onChange={(e) =>
                      setReport((p) => ({ ...p, carriedForwardLBP: parseFloat(e.target.value) || 0 }))
                    }
                    className="w-full px-2 py-1.5 rounded border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">فقط ليرة لبنانية (اختياري)</label>
                  <input
                    value={report.lbpWordsOverride || ''}
                    onChange={(e) => setReport((p) => ({ ...p, lbpWordsOverride: e.target.value }))}
                    placeholder="Auto-calculated if empty"
                    dir="rtl"
                    className="w-full px-2 py-1.5 rounded border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">فقط دولار أمريكي (اختياري)</label>
                  <input
                    value={report.usdWordsOverride || ''}
                    onChange={(e) => setReport((p) => ({ ...p, usdWordsOverride: e.target.value }))}
                    placeholder="Auto-calculated if empty"
                    dir="rtl"
                    className="w-full px-2 py-1.5 rounded border border-slate-200"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'header' && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 max-w-4xl mx-auto">
              <YearlyReportHeaderEditor
                config={report}
                onChange={(next) => setReport((prev) => ({ ...prev, ...next }))}
                defaultRightSigUrl="/sig-francois.png"
              />
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm max-w-[210mm] mx-auto overflow-hidden">
              <iframe
                title="Financial Report Preview"
                srcDoc={previewHtml}
                className="w-full h-[72vh] border-0 bg-white"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 bg-white">
          <span className="text-xs text-slate-500">
            Format: A4 Portrait • Exact Scouts des Cèdres Financial Report layout
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportWord}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Export Word (.doc)
            </button>
            <button
              onClick={handleExportPdf}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" /> Export PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
