'use client'

import { Upload, RotateCcw } from 'lucide-react'
import type { ReportHeaderConfig } from '@/utils/yearlyReportExport'

interface Props {
  config: ReportHeaderConfig
  onChange: (next: ReportHeaderConfig) => void
  defaultRightSigUrl: string
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result || ''))
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

export default function YearlyReportHeaderEditor({
  config,
  onChange,
  defaultRightSigUrl,
}: Props) {
  const set = (key: keyof ReportHeaderConfig, val: string) =>
    onChange({ ...config, [key]: val })

  const handleImageUpload = async (
    key: 'logoUrl' | 'stampUrl' | 'rightSignerSigUrl' | 'leftSignerSigUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    const dataUrl = await readFileAsDataUrl(file)
    set(key, dataUrl)
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
          <p className="font-bold text-slate-700">Header (English)</p>
          <input
            value={config.leftOrg}
            onChange={(e) => set('leftOrg', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
            placeholder="Scouts des Cèdres"
          />
          <input
            value={config.leftCommissariat}
            onChange={(e) => set('leftCommissariat', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
            placeholder="Commissariat Jbeil"
          />
          <input
            value={config.leftGroup}
            onChange={(e) => set('leftGroup', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
            placeholder="Group Saint Jean-Marc"
          />
        </div>

        <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200" dir="rtl">
          <p className="font-bold text-slate-700">الترويسة (عربي)</p>
          <input
            value={config.rightOrg}
            onChange={(e) => set('rightOrg', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
          <input
            value={config.rightCommissariat}
            onChange={(e) => set('rightCommissariat', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
          <input
            value={config.rightGroup}
            onChange={(e) => set('rightGroup', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2" dir="rtl">
        <div>
          <label className="block font-bold text-slate-600 mb-0.5">التاريخ</label>
          <input
            value={config.dateText}
            onChange={(e) => set('dateText', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-600 mb-0.5">المرجع</label>
          <input
            value={config.refText}
            onChange={(e) => set('refText', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
        </div>
      </div>

      <div className="space-y-1.5" dir="rtl">
        <label className="block font-bold text-slate-600">المرسل إليهم</label>
        <input
          value={config.addresseeLine1}
          onChange={(e) => set('addresseeLine1', e.target.value)}
          className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
        />
        <input
          value={config.addresseeLine2}
          onChange={(e) => set('addresseeLine2', e.target.value)}
          className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
        />
        <input
          value={config.addresseeLine3}
          onChange={(e) => set('addresseeLine3', e.target.value)}
          className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" dir="rtl">
        <div>
          <label className="block font-bold text-slate-600 mb-0.5">الموضوع</label>
          <input
            value={config.subject}
            onChange={(e) => set('subject', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-600 mb-0.5">التحية</label>
          <input
            value={config.greeting}
            onChange={(e) => set('greeting', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" dir="rtl">
        <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
          <p className="font-bold text-slate-700">التوقيع الأيمن</p>
          <input
            value={config.rightSignerTitle}
            onChange={(e) => set('rightSignerTitle', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
          <input
            value={config.rightSignerName}
            onChange={(e) => set('rightSignerName', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
          <div className="flex items-center gap-2 pt-1">
            <label className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 cursor-pointer hover:bg-slate-100">
              <Upload className="h-3 w-3" /> تغيير التوقيع
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload('rightSignerSigUrl', e)}
              />
            </label>
            <button
              type="button"
              onClick={() => set('rightSignerSigUrl', defaultRightSigUrl)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-600 hover:bg-slate-200"
              title="Reset"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
          <p className="font-bold text-slate-700">التوقيع الأيسر</p>
          <input
            value={config.leftSignerTitle}
            onChange={(e) => set('leftSignerTitle', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
          <input
            value={config.leftSignerName}
            onChange={(e) => set('leftSignerName', e.target.value)}
            className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
          />
          <div className="flex items-center gap-2 pt-1">
            <label className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 cursor-pointer hover:bg-slate-100">
              <Upload className="h-3 w-3" /> تغيير التوقيع
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload('leftSignerSigUrl', e)}
              />
            </label>
            <button
              type="button"
              onClick={() => set('leftSignerSigUrl', '/sig-ghinwa.png')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-600 hover:bg-slate-200"
              title="Reset"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200" dir="rtl">
        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 cursor-pointer hover:bg-slate-100 font-semibold">
          <Upload className="h-3.5 w-3.5" /> تغيير الشعار (Logo)
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleImageUpload('logoUrl', e)}
          />
        </label>
        <button
          type="button"
          onClick={() => set('logoUrl', '/sdc-logo.png')}
          className="text-slate-500 hover:text-slate-800"
          title="Reset Logo"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 cursor-pointer hover:bg-slate-100 font-semibold">
          <Upload className="h-3.5 w-3.5" /> تغيير الختم (Stamp)
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleImageUpload('stampUrl', e)}
          />
        </label>
        <button
          type="button"
          onClick={() => set('stampUrl', '/foj-khatem.png')}
          className="text-slate-500 hover:text-slate-800"
          title="Reset Stamp"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
