'use client'

import Link from 'next/link'
import { WifiOff, RefreshCw, Compass } from 'lucide-react'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
          <WifiOff className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-black text-slate-900">Connection or Page Error</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {error?.message || 'Could not reach the server. If you are at a camp without signal, open your cached Offline Camp Hub.'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-900 text-white text-xs font-bold cursor-pointer hover:bg-teal-800"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
          <Link
            href="/offline"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold hover:bg-amber-100"
          >
            <Compass className="h-4 w-4" />
            Open Offline Camp Hub
          </Link>
        </div>
      </div>
    </div>
  )
}
