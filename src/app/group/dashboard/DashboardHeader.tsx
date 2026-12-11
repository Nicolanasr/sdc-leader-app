'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Menu, User, RotateCw, Search, X, Loader2, Calendar, Users, BookOpen, UtensilsCrossed, Tent } from 'lucide-react'
import type { GlobalSearchResult } from '@/app/api/group/search/route'

interface Props {
  userName?: string
  currentRole: string
  roles?: string[]
  onOpenMobileMenu: () => void
}

const ROLE_LABELS: Record<string, string> = {
  chef_groupe: 'Chef de Groupe',
  assistant_chef_groupe: 'Assistant Chef de Groupe',
  amin_serr_group: 'Secrétaire du Groupe (أمين سر الفوج)',
  amin_sandou2_group: 'Trésorier du Groupe (أمين صندوق الفوج)',
  amin_tejhizet_group: 'Commissaire au matériel (أمين التجهيزات)',
  mas2oul_toswir: 'Responsable Médias / Communication',
  mas2oul_nachatet: 'Responsable Activités (مسؤول النشاطات)',
  mas2oul_intime2: 'Responsable Recrutement (مسؤول الانتماء)',
  mas2oul_mounet: 'Responsable Logistique / Ravitaillement',
  ka2ed_idare: 'Commissaire Administratif',
  configurator: 'Superadmin / Configurator',
  ka2ed_fer2a: 'Chef de Troupe / Unité (قائد فرقة)',
  mouse3ed_ka2ed_fer2a: 'Assistant Chef de Troupe (مساعد قائد فرقة)',
  scout_member: 'Scout Member',
}

export default function DashboardHeader({ userName, currentRole, roles = [], onOpenMobileMenu }: Props) {
  const router = useRouter()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GlobalSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      } else if (e.key === 'Escape') {
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 40)
    } else {
      setQuery('')
      setResults([])
    }
  }, [searchOpen])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setSearching(false)
      return
    }
    const controller = new AbortController()
    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/group/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        if (res.ok) {
          const data = await res.json()
          setResults(data.results || [])
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setResults([])
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 220)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const TYPE_META: Record<GlobalSearchResult['type'], { label: string; icon: typeof Calendar; color: string }> = {
    event: { label: 'Event', icon: Calendar, color: 'bg-teal-50 text-teal-800 border-teal-200' },
    member: { label: 'Scout', icon: Users, color: 'bg-sky-50 text-sky-800 border-sky-200' },
    library: { label: 'Archive', icon: BookOpen, color: 'bg-violet-50 text-violet-800 border-violet-200' },
    pantry: { label: 'Pantry', icon: UtensilsCrossed, color: 'bg-amber-50 text-amber-800 border-amber-200' },
    equipment: { label: 'Equipment', icon: Tent, color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    router.refresh()
    setTimeout(() => setIsRefreshing(false), 600)
  }

  const allRoles = Array.from(new Set([currentRole, ...roles].filter(Boolean)))
  const formattedRoles = allRoles
    .map((r) => ROLE_LABELS[r] || r.replace(/_/g, ' '))
    .join(' • ')

  return (
    <header className="bg-white/95 backdrop-blur-xs sticky top-0 z-30 border-b border-slate-200 px-2.5 sm:px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2 sm:py-3 flex items-center justify-between xl:justify-end shrink-0">
      <button
        onClick={onOpenMobileMenu}
        className="xl:hidden text-teal-900 w-10 h-10 flex items-center justify-center -ml-1.5 rounded-xl hover:bg-slate-100 active:bg-slate-200 transition-colors focus:outline-none cursor-pointer"
        aria-label="Open Mobile Menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Global Quick Search"
          title="Search (Ctrl+K)"
          className="h-9 px-2.5 sm:px-3 flex items-center gap-2 rounded-xl text-slate-500 hover:text-teal-900 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer shrink-0 border border-transparent hover:border-slate-200"
        >
          <Search className="h-4 w-4" />
          <span className="hidden md:inline text-xs font-medium text-slate-500">Search</span>
          <kbd className="hidden lg:inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={handleRefresh}
          aria-label="Refresh page data"
          title="Refresh"
          className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 hover:text-teal-900 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <RotateCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-teal-800' : ''}`} />
        </button>

        <Link
          href="/group/dashboard/profile"
          className="flex items-center gap-2 text-right hover:bg-slate-100/70 active:bg-slate-100 p-1.5 -mr-1 rounded-xl transition-all group cursor-pointer"
          title="View My Profile"
        >
          <div className="flex flex-col items-end">
            {userName && (
              <span className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-teal-900 transition-colors truncate max-w-[120px] sm:max-w-none">
                {userName}
              </span>
            )}
            <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-lg bg-teal-50 text-teal-900 border border-teal-200/70 truncate max-w-[200px] sm:max-w-none">
              {formattedRoles}
            </span>
          </div>
          <div className="w-8 h-8 rounded-xl bg-teal-900 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs group-hover:scale-105 active:scale-95 transition-transform">
            <User className="h-4 w-4" />
          </div>
        </Link>
      </div>

      {searchOpen && (
        <div
          data-modal="true"
          className="fixed inset-0 z-[75] bg-slate-900/50 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-3 sm:px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search scouts, events, library archive, pantry, equipment..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {searching && <Loader2 className="h-4 w-4 animate-spin text-teal-700 shrink-0" />}
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
              {query.trim().length < 2 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">
                  Type at least 2 characters (supports English, French, Arabic &amp; Arabizi).
                </p>
              ) : !searching && results.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">
                  No matching items found for &ldquo;{query.trim()}&rdquo;.
                </p>
              ) : (
                results.map((item) => {
                  const meta = TYPE_META[item.type]
                  const Icon = meta.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false)
                        router.push(item.href)
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                          {item.subtitle && (
                            <p className="text-xs text-slate-500 truncate">{item.subtitle}</p>
                          )}
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border shrink-0 ${meta.color}`}>
                        {meta.label}
                      </span>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
