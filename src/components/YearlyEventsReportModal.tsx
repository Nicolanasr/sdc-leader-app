'use client'

import { useState, useEffect, useMemo } from 'react'
import { X, Plus, Trash2, FileText, Download, Printer, Settings2, Eye } from 'lucide-react'
import YearlyReportHeaderEditor from './YearlyReportHeaderEditor'
import {
  type EventActivityLevel,
  type EventsReportData,
  type EventsReportRow,
  type ReportHeaderConfig,
  EVENT_LEVEL_META,
  buildEventsReportHtml,
  downloadWordDoc,
  printHtmlAsPdf,
  resolveHeaderAssets,
  toArabicReportText,
} from '@/utils/yearlyReportExport'

interface EventInput {
  id: string
  title: string
  event_type?: string
  start_time: string
  end_time?: string
  location?: string | null
  scope?: string
  event_staff?: unknown[]
  event_participants?: unknown[]
}

interface Props {
  isOpen: boolean
  onClose: () => void
  events: EventInput[]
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
    dateText: `${year + 1}/1/2`,
    refText: '24/24',
    addresseeLine1: 'حضرة المفوّض العام القائد جواد غصوب',
    addresseeLine2: 'واعضاء المفوضية العامة المحترمين',
    addresseeLine3: 'بواسطة مفوض جبيل القائد روالن نصر المحترم،',
    subject: `تقريرعن نشاطات الفوج لسنة ${year}.`,
    greeting: 'تحية كشفيّة وبعد...',
    logoUrl: '/sdc-logo.png',
    stampUrl: '/foj-khatem.png',
    rightSignerTitle: 'أمين سرّ الفوج',
    rightSignerName: 'القائدة بيتينا ابي حنا',
    rightSignerSigUrl: '/sig-petina.png',
    leftSignerTitle: 'قائد الفوج',
    leftSignerName: 'القائدة غنوى العنيسي',
    leftSignerSigUrl: '/sig-ghinwa.png',
  }
}

function formatEventDateRange(startIso: string, endIso?: string): string {
  if (!startIso) return ''
  const s = startIso.slice(0, 10).replace(/-/g, '/')
  if (!endIso) return s
  const e = endIso.slice(0, 10).replace(/-/g, '/')
  if (s === e) return s
  return `${s} - ${e}`
}

export default function YearlyEventsReportModal({
  isOpen,
  onClose,
  events,
  groupName,
}: Props) {
  const currentYear = new Date().getFullYear()
  const availableYears = useMemo(() => {
    const yrs = new Set<number>([2024, 2025, 2026, currentYear])
    events.forEach((ev) => {
      const y = parseInt((ev.start_time || '').slice(0, 4), 10)
      if (Number.isFinite(y)) yrs.add(y)
    })
    return Array.from(yrs).sort((a, b) => b - a)
  }, [events, currentYear])

  const [year, setYear] = useState<number>(() => availableYears[0] || currentYear)
  const [activeTab, setActiveTab] = useState<'edit' | 'header' | 'preview'>('edit')
  const [exporting, setExporting] = useState(false)

  const [report, setReport] = useState<EventsReportData>(() => ({
    ...makeDefaultHeader(year, groupName),
    year,
    rows: [],
  }))

  useEffect(() => {
    if (!isOpen) return
    const yearEvents = events
      .filter((ev) => (ev.start_time || '').startsWith(String(year)))
      .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''))

    const rows: EventsReportRow[] = yearEvents.map((ev) => {
      const countNum = (ev.event_participants?.length || 0) + (ev.event_staff?.length || 0)
      return {
        id: ev.id,
        activityName: toArabicReportText(ev.title || ''),
        dateText: formatEventDateRange(ev.start_time, ev.end_time),
        location: toArabicReportText(ev.location || ''),
        count: countNum > 0 ? String(countNum) : '',
        visitor: '',
        level: 'group',
      }
    })

    setReport((prev) => ({
      ...prev,
      year,
      dateText: `${year + 1}/1/2`,
      subject: `تقريرعن نشاطات الفوج لسنة ${year}.`,
      rows,
    }))
  }, [isOpen, year, events])

  const previewHtml = useMemo(
    () =>
      buildEventsReportHtml(report, {
        logo: report.logoUrl,
        stamp: report.stampUrl,
        rightSig: report.rightSignerSigUrl,
        leftSig: report.leftSignerSigUrl,
      }),
    [report]
  )

  if (!isOpen) return null

  const updateRow = (id: string, patch: Partial<EventsReportRow>) => {
    setReport((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }))
  }

  const addRow = () => {
    setReport((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        {
          id: `custom-${Date.now()}-${Math.random()}`,
          activityName: '',
          dateText: `${year}/`,
          location: '',
          count: '',
          visitor: '',
          level: 'group',
        },
      ],
    }))
  }

  const removeRow = (id: string) => {
    setReport((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== id),
    }))
  }

  const handleExportPdf = async () => {
    setExporting(true)
    try {
      const assets = await resolveHeaderAssets(report)
      const html = buildEventsReportHtml(report, assets)
      printHtmlAsPdf(html)
    } finally {
      setExporting(false)
    }
  }

  const handleExportWord = async () => {
    setExporting(true)
    try {
      const assets = await resolveHeaderAssets(report)
      const html = buildEventsReportHtml(report, assets)
      downloadWordDoc(html, `تقرير_النشاطات_فوج_سان_جان_مارك_${report.year}.doc`, 'landscape')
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
                Yearly Events Report (تقرير النشاطات السنوي)
              </h2>
              <p className="text-[11px] text-slate-500">
                Select year, edit activities/colors/header/signatures, preview, and export as PDF or Word.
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
            Edit Activities ({report.rows.length})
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
            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">
                  Color legend: Grey (مشاركة) • Orange (الفوج) • Blue (المفوضيّة) • Red (الجمعيّة) • Purple (الإتحاد)
                </span>
                <button
                  onClick={addRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 text-xs font-bold hover:bg-teal-100"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Activity
                </button>
              </div>

              <div className="space-y-2 max-h-[58vh] overflow-y-auto pr-1">
                {report.rows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-12 gap-1.5 items-center text-xs p-2 rounded-lg border border-slate-200 bg-slate-50/70"
                    dir="rtl"
                  >
                    <span className="col-span-1 font-bold text-center text-slate-500">
                      {idx + 1}
                    </span>
                    <input
                      value={row.activityName}
                      onChange={(e) => updateRow(row.id, { activityName: e.target.value })}
                      className="col-span-3 px-2 py-1 rounded border border-slate-200 bg-white"
                      placeholder="نوع النشاط"
                    />
                    <input
                      value={row.dateText}
                      onChange={(e) => updateRow(row.id, { dateText: e.target.value })}
                      className="col-span-2 px-2 py-1 rounded border border-slate-200 bg-white text-center"
                      dir="ltr"
                      placeholder="الزمان"
                    />
                    <input
                      value={row.location}
                      onChange={(e) => updateRow(row.id, { location: e.target.value })}
                      className="col-span-2 px-2 py-1 rounded border border-slate-200 bg-white"
                      placeholder="المكان"
                    />
                    <input
                      value={row.count}
                      onChange={(e) => updateRow(row.id, { count: e.target.value })}
                      className="col-span-1 px-2 py-1 rounded border border-slate-200 bg-white text-center"
                      placeholder="عدد"
                    />
                    <input
                      value={row.visitor}
                      onChange={(e) => updateRow(row.id, { visitor: e.target.value })}
                      className="col-span-1 px-2 py-1 rounded border border-slate-200 bg-white"
                      placeholder="زارنا"
                    />
                    <div className="col-span-2 flex items-center gap-1">
                      <select
                        value={row.level}
                        onChange={(e) =>
                          updateRow(row.id, { level: e.target.value as EventActivityLevel })
                        }
                        style={{ backgroundColor: EVENT_LEVEL_META[row.level].bg }}
                        className="flex-1 px-1.5 py-1 rounded border border-slate-300 text-[11px] font-bold text-black"
                      >
                        {(Object.keys(EVENT_LEVEL_META) as EventActivityLevel[]).map((lvl) => (
                          <option key={lvl} value={lvl} style={{ backgroundColor: '#fff' }}>
                            {EVENT_LEVEL_META[lvl].label}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => removeRow(row.id)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'header' && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 max-w-4xl mx-auto">
              <YearlyReportHeaderEditor
                config={report}
                onChange={(next) => setReport((prev) => ({ ...prev, ...next }))}
                defaultRightSigUrl="/sig-petina.png"
              />
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm max-w-[297mm] mx-auto overflow-hidden">
              <iframe
                title="Events Report Preview"
                srcDoc={previewHtml}
                className="w-full h-[72vh] border-0 bg-white"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-slate-200 bg-white">
          <span className="text-xs text-slate-500">
            Format: A4 Landscape • Exact Scouts des Cèdres Events Report layout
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
