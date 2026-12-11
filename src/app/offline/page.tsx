'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import {
  WifiOff,
  RefreshCw,
  Users,
  Calendar,
  UtensilsCrossed,
  Package,
  BookOpen,
  Search,
  Phone,
  HeartPulse,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react'
import { readOfflineSnapshot, syncOfflineSnapshot, type OfflineSnapshot } from '@/lib/offlineCache'
import { matchesLebaneseSearch } from '@/utils/arabicSearch'

type TabKey = 'members' | 'events' | 'pantry' | 'equipment' | 'library'

export default function OfflineCampHubPage() {
  const [snapshot, setSnapshot] = useState<OfflineSnapshot | null>(null)
  const [tab, setTab] = useState<TabKey>('members')
  const [search, setSearch] = useState('')
  const [isOnline, setIsOnline] = useState(false)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    setSnapshot(readOfflineSnapshot())
    const updateOnline = () => {
      const online = navigator.onLine
      setIsOnline(online)
      if (online) {
        syncOfflineSnapshot(false).then((fresh) => {
          if (fresh) setSnapshot(fresh)
        })
      }
    }
    updateOnline()
    window.addEventListener('online', updateOnline)
    window.addEventListener('offline', updateOnline)
    return () => {
      window.removeEventListener('online', updateOnline)
      window.removeEventListener('offline', updateOnline)
    }
  }, [])

  const handleManualSync = async () => {
    if (!navigator.onLine) return
    setSyncing(true)
    const fresh = await syncOfflineSnapshot(true)
    if (fresh) setSnapshot(fresh)
    setSyncing(false)
  }

  const filteredMembers = useMemo(() => {
    const list = snapshot?.members || []
    if (!search.trim()) return list
    return list.filter((m) =>
      matchesLebaneseSearch(
        `${m.first_name} ${m.last_name} ${m.current_rank || ''} ${m.blood_type || ''} ${m.medical_info || ''} ${m.emergency_contact_name || ''}`,
        search
      )
    )
  }, [snapshot, search])

  const filteredEvents = useMemo(() => {
    const list = snapshot?.events || []
    if (!search.trim()) return list
    return list.filter((e) =>
      matchesLebaneseSearch(`${e.title} ${e.location || ''} ${e.event_type || ''}`, search)
    )
  }, [snapshot, search])

  const filteredPantry = useMemo(() => {
    const list = snapshot?.pantry || []
    if (!search.trim()) return list
    return list.filter((p) =>
      matchesLebaneseSearch(`${p.name} ${p.category || ''}`, search)
    )
  }, [snapshot, search])

  const filteredEquipment = useMemo(() => {
    const list = snapshot?.equipment || []
    if (!search.trim()) return list
    return list.filter((eq) =>
      matchesLebaneseSearch(`${eq.name} ${eq.category || ''} ${eq.location_stored || ''}`, search)
    )
  }, [snapshot, search])

  const filteredLibrary = useMemo(() => {
    const list = snapshot?.library || []
    if (!search.trim()) return list
    return list.filter((doc) =>
      matchesLebaneseSearch(`${doc.title} ${doc.category || ''} ${doc.description || ''}`, search)
    )
  }, [snapshot, search])

  const tabs: { key: TabKey; label: string; count: number; icon: typeof Users }[] = [
    { key: 'members', label: 'Scouts & Medical', count: snapshot?.members.length || 0, icon: Users },
    { key: 'events', label: 'Events', count: snapshot?.events.length || 0, icon: Calendar },
    { key: 'pantry', label: 'Pantry', count: snapshot?.pantry.length || 0, icon: UtensilsCrossed },
    { key: 'equipment', label: 'Equipment', count: snapshot?.equipment.length || 0, icon: Package },
    { key: 'library', label: 'Library', count: snapshot?.library.length || 0, icon: BookOpen },
  ]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-10">
      <header className="bg-teal-900 text-white px-4 py-4 shadow-sm">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
              {isOnline ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-300" />
              ) : (
                <WifiOff className="h-5 w-5 text-amber-300" />
              )}
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black">
                {snapshot?.groupName || 'Scouts des Cèdres'} — Offline Camp Hub
              </h1>
              <p className="text-xs text-teal-100">
                {snapshot?.syncedAt
                  ? `Last synced: ${new Date(snapshot.syncedAt).toLocaleString()}`
                  : 'No offline snapshot saved yet — open the dashboard once while online.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isOnline && (
              <button
                type="button"
                onClick={handleManualSync}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-800 hover:bg-teal-700 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Sync Now
              </button>
            )}
            <Link
              href="/group/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-teal-900 text-xs font-bold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-3 sm:px-6 pt-4 space-y-4">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search cached scouts, blood types, events, pantry, gear..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm focus:outline-none focus:border-teal-600"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {tabs.map((t) => {
            const Icon = t.icon
            const active = tab === t.key
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-teal-900 text-white border-teal-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] ${active ? 'bg-teal-800' : 'bg-slate-100'}`}>
                  {t.count}
                </span>
              </button>
            )
          })}
        </div>

        {!snapshot ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800">No cached data available yet.</p>
            <p className="text-xs text-slate-500">
              Sign in and open the Dashboard once while connected to the internet—your camp snapshot will sync automatically.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {tab === 'members' &&
              (filteredMembers.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">No cached scouts match your search.</p>
              ) : (
                filteredMembers.map((m) => (
                  <div key={m.id} className="p-3.5 sm:p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold text-slate-900">
                          {m.first_name} {m.last_name}
                        </span>
                        {m.current_rank && (
                          <span className="ml-2 text-xs text-slate-500">{m.current_rank}</span>
                        )}
                      </div>
                      {m.blood_type && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
                          <HeartPulse className="h-3 w-3" />
                          {m.blood_type}
                        </span>
                      )}
                    </div>
                    {m.medical_info && (
                      <p className="text-xs text-rose-700 bg-rose-50/70 px-2.5 py-1 rounded-lg">
                        Medical: {m.medical_info}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-0.5 text-xs">
                      {m.emergency_contact_phone && (
                        <a
                          href={`tel:${m.emergency_contact_phone}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-900 font-semibold border border-teal-200"
                        >
                          <Phone className="h-3 w-3" />
                          {m.emergency_contact_name || 'Emergency'}: {m.emergency_contact_phone}
                        </a>
                      )}
                      {m.father_phone && (
                        <a
                          href={`tel:${m.father_phone}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-medium"
                        >
                          <Phone className="h-3 w-3" />
                          Father: {m.father_phone}
                        </a>
                      )}
                      {m.mother_phone && (
                        <a
                          href={`tel:${m.mother_phone}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-medium"
                        >
                          <Phone className="h-3 w-3" />
                          Mother: {m.mother_phone}
                        </a>
                      )}
                    </div>
                  </div>
                ))
              ))}

            {tab === 'events' &&
              (filteredEvents.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">No cached events match your search.</p>
              ) : (
                filteredEvents.map((e) => (
                  <div key={e.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{e.title}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(e.start_time).toLocaleString()}
                        {e.location ? ` • ${e.location}` : ''}
                      </p>
                    </div>
                    {e.event_type && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 shrink-0">
                        {e.event_type.replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                ))
              ))}

            {tab === 'pantry' &&
              (filteredPantry.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">No cached pantry items match your search.</p>
              ) : (
                filteredPantry.map((p) => (
                  <div key={p.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">
                        {p.category?.replace(/_/g, ' ')}
                        {p.expiry_date ? ` • Exp: ${p.expiry_date}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 shrink-0">
                      {p.quantity_available ?? 0} {p.unit || ''}
                    </span>
                  </div>
                ))
              ))}

            {tab === 'equipment' &&
              (filteredEquipment.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">No cached equipment matches your search.</p>
              ) : (
                filteredEquipment.map((eq) => (
                  <div key={eq.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{eq.name}</p>
                      <p className="text-xs text-slate-500">
                        {eq.category?.replace(/_/g, ' ')}
                        {eq.location_stored ? ` • ${eq.location_stored}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 shrink-0">
                      {eq.quantity_available ?? eq.quantity_total ?? 0} / {eq.quantity_total ?? 0}
                    </span>
                  </div>
                ))
              ))}

            {tab === 'library' &&
              (filteredLibrary.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">No cached library items match your search.</p>
              ) : (
                filteredLibrary.map((doc) => (
                  <div key={doc.id} className="p-3.5 sm:p-4 space-y-1">
                    <p className="text-sm font-bold text-slate-900">{doc.title}</p>
                    {doc.description && <p className="text-xs text-slate-600">{doc.description}</p>}
                    <p className="text-[11px] text-slate-400">{doc.category?.replace(/_/g, ' ')}</p>
                  </div>
                ))
              ))}
          </div>
        )}
      </main>
    </div>
  )
}
