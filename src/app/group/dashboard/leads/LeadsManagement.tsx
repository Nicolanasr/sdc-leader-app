'use client'

import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/utils/supabase/client'
import DashboardShell from '../DashboardShell'
import { matchesLebaneseSearch } from '@/utils/arabicSearch'
import {
  UserPlus,
  Phone,
  MessageCircle,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  WifiOff,
  RefreshCw,
  Users,
  User,
  X,
  ChevronDown,
  ChevronUp,
  Download,
  Plus,
  Calendar,
} from 'lucide-react'

export interface RecruitmentLead {
  id: string
  group_id: string
  lead_type: 'parent' | 'scout'
  parent_name?: string | null
  scout_name: string
  phone: string
  gender?: 'male' | 'female' | null
  age_or_year?: string | null
  suggested_troop_id?: string | null
  event_id?: string | null
  notes?: string | null
  status: 'new' | 'contacted' | 'joined' | 'archived'
  created_by?: string | null
  created_at: string
  profiles?: { full_name?: string } | null
  troops?: { name?: string } | null
  events?: { title?: string } | null
  pendingSync?: boolean
}

interface Troop {
  id: string
  name: string
}

interface EventOption {
  id: string
  title: string
  start_time: string
}

interface ChildDraft {
  name: string
  gender: 'male' | 'female' | ''
  ageOrYear: string
  suggestedTroopId: string
}

interface Props {
  groupId: string
  groupName: string
  currentRole: string
  roles: string[]
  userName: string
  userId: string
  troops: Troop[]
  events: EventOption[]
  initialLeads?: RecruitmentLead[]
}

function formatWhatsAppPhone(raw: string): string {
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('00961')) digits = digits.slice(2)
  else if (digits.startsWith('0') && digits.length <= 8) digits = '961' + digits.slice(1)
  else if (!digits.startsWith('961') && digits.length <= 8) digits = '961' + digits
  return digits
}

function suggestTroopByAgeAndGender(
  ageOrYear: string,
  gender: 'male' | 'female' | '',
  troops: Troop[]
): Troop | null {
  const num = parseInt(ageOrYear.replace(/\D/g, ''), 10)
  if (!num || troops.length === 0) return null
  const currentYear = new Date().getFullYear()
  const age = num > 1900 && num <= currentYear ? currentYear - num : num
  if (age < 4 || age > 35) return null

  const findByKeywords = (keywords: string[]) =>
    troops.find((t) => {
      const n = t.name.toLowerCase()
      return keywords.some((k) => n.includes(k))
    }) || null

  if (age <= 11) {
    if (gender === 'female') return findByKeywords(['zaharat', 'zahrat', 'jeannette', 'زهرة', 'زهرات'])
    if (gender === 'male') return findByKeywords(['jaramiz', 'louvet', 'جرموز', 'جراميز'])
    return null
  }
  if (age <= 16) {
    if (gender === 'female') return findByKeywords(['afrodit', 'alissar', 'guide', 'مرشد'])
    if (gender === 'male') return findByKeywords(['ahiram', 'kachaf', 'troupe', 'كشاف'])
    return null
  }
  return findByKeywords(['ra3', 'jawale', 'monjid', 'rover', 'جوّال', 'منجد', 'رع'])
}

const emptyChild = (): ChildDraft => ({
  name: '',
  gender: '',
  ageOrYear: '',
  suggestedTroopId: '',
})

function SearchableEventPicker({
  events,
  value,
  onChange,
  emptyLabel,
  emptyValue,
  label,
}: {
  events: EventOption[]
  value: string
  onChange: (val: string) => void
  emptyLabel: string
  emptyValue: string
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = events.find((e) => e.id === value)

  const filtered = useMemo(() => {
    if (!query.trim()) return events
    return events.filter((ev) => matchesLebaneseSearch(ev.title, query))
  }, [events, query])

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left flex items-center justify-between gap-2 bg-teal-50/70 border border-teal-200/80 rounded-xl px-3 py-2 min-h-[42px]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="h-4 w-4 text-teal-800 shrink-0" />
          <div className="min-w-0">
            {label && (
              <span className="block text-[10px] font-black uppercase tracking-wider text-teal-900">
                {label}
              </span>
            )}
            <span dir="auto" className="block text-xs font-bold text-slate-900 truncate">
              {selected ? selected.title : emptyLabel}
            </span>
          </div>
        </div>
        <ChevronDown className="h-4 w-4 text-teal-800 shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 rounded-xl border border-slate-200 bg-white shadow-xl p-2 space-y-1.5">
          <input
            type="text"
            autoFocus
            placeholder="Search event (Arabic, EN, FR, Franco like kermes, 3id, noel)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-teal-700"
          />
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
            <button
              type="button"
              onClick={() => {
                onChange(emptyValue)
                setOpen(false)
                setQuery('')
              }}
              className={`w-full text-left px-2.5 py-2 text-xs font-bold rounded-lg ${
                value === emptyValue ? 'bg-teal-50 text-teal-900' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {emptyLabel}
            </button>
            {filtered.length === 0 ? (
              <p className="text-[11px] text-slate-400 px-2.5 py-2">No matching events.</p>
            ) : (
              filtered.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    onChange(ev.id)
                    setOpen(false)
                    setQuery('')
                  }}
                  dir="auto"
                  className={`w-full text-left px-2.5 py-2 text-xs font-semibold rounded-lg truncate ${
                    value === ev.id ? 'bg-teal-800 text-white' : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {ev.title}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function LeadsManagement({
  groupId,
  groupName,
  currentRole,
  roles,
  userName,
  userId,
  troops,
  events,
  initialLeads = [],
}: Props) {
  const supabase = useMemo(() => createClient(), [])
  const storageKey = `sdc_pending_leads_${groupId}`
  const defaultEventStorageKey = `sdc_default_lead_event_${groupId}`

  const [activeTab, setActiveTab] = useState<'form' | 'table'>('form')
  const [leads, setLeads] = useState<RecruitmentLead[]>(initialLeads)
  const [leadsLoaded, setLeadsLoaded] = useState(initialLeads.length > 0)
  const [loadingLeads, setLoadingLeads] = useState(false)
  const [tableMissing, setTableMissing] = useState(false)
  const [pendingQueue, setPendingQueue] = useState<RecruitmentLead[]>([])
  const [isSyncing, setIsSyncing] = useState(false)

  // Quick intake form state (selectedEventId persists across saves as default event)
  const [leadType, setLeadType] = useState<'parent' | 'scout'>('parent')
  const [selectedEventId, setSelectedEventId] = useState<string>('')
  const [parentName, setParentName] = useState('')
  const [phone, setPhone] = useState('')
  const [childrenRows, setChildrenRows] = useState<ChildDraft[]>([emptyChild()])
  const [notes, setNotes] = useState('')
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Filters & Batch selection
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'contacted' | 'joined' | 'archived'>('all')
  const [eventFilter, setEventFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [deleteConfirmIds, setDeleteConfirmIds] = useState<string[] | null>(null)

  const primaryInputRef = useRef<HTMLInputElement | null>(null)

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type })
    setTimeout(() => setToast(null), 2600)
  }, [])

  const loadLeadsFromDb = useCallback(async () => {
    setLoadingLeads(true)
    try {
      let { data, error } = await supabase
        .from('recruitment_leads')
        .select('*, profiles:created_by(full_name), troops:suggested_troop_id(name), events:event_id(title)')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false })

      if (error && (error.code === 'PGRST200' || error.message?.includes('event_id'))) {
        const retry = await supabase
          .from('recruitment_leads')
          .select('*, profiles:created_by(full_name), troops:suggested_troop_id(name)')
          .eq('group_id', groupId)
          .order('created_at', { ascending: false })
        data = retry.data
        error = retry.error
      }

      if (error) {
        setTableMissing(true)
        return
      }

      setTableMissing(false)
      setLeadsLoaded(true)
      const dbRows = (data || []) as RecruitmentLead[]
      setLeads(() => {
        const queued = pendingQueue.filter((q) => !dbRows.some((r) => r.id === q.id))
        return [...queued, ...dbRows]
      })
    } finally {
      setLoadingLeads(false)
    }
  }, [groupId, pendingQueue, supabase])

  const handleSwitchTab = (tab: 'form' | 'table') => {
    setActiveTab(tab)
    if (tab === 'table' && !leadsLoaded && !loadingLeads) {
      loadLeadsFromDb()
    }
  }

  const updateChildRow = (idx: number, patch: Partial<ChildDraft>) => {
    setChildrenRows((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)))
  }

  const handleDefaultEventChange = (evId: string) => {
    setSelectedEventId(evId)
    try {
      if (evId) localStorage.setItem(defaultEventStorageKey, evId)
      else localStorage.removeItem(defaultEventStorageKey)
    } catch {
      // Ignore storage errors
    }
  }

  // Persist a single lead to Supabase
  const persistLeadToDb = useCallback(
    async (lead: RecruitmentLead) => {
      const basePayload = {
        group_id: groupId,
        lead_type: lead.lead_type,
        parent_name: lead.parent_name || null,
        scout_name: lead.scout_name,
        phone: lead.phone,
        gender: lead.gender || null,
        age_or_year: lead.age_or_year || null,
        suggested_troop_id: lead.suggested_troop_id || null,
        notes: lead.notes || null,
        status: 'new',
        created_by: userId,
      }

      let { data, error } = await supabase
        .from('recruitment_leads')
        .insert({ ...basePayload, event_id: lead.event_id || null })
        .select('*, profiles:created_by(full_name), troops:suggested_troop_id(name), events:event_id(title)')
        .single()

      if (error && (error.code === 'PGRST204' || error.code === 'PGRST200' || error.message?.includes('event_id'))) {
        const retry = await supabase
          .from('recruitment_leads')
          .insert(basePayload)
          .select('*, profiles:created_by(full_name), troops:suggested_troop_id(name)')
          .single()
        data = retry.data
        error = retry.error
      }

      if (error || !data) throw error || new Error('Insert failed')
      return data as RecruitmentLead
    },
    [groupId, supabase, userId]
  )

  // Sync queued offline leads
  const syncPendingQueue = useCallback(
    async (queueOverride?: RecruitmentLead[]) => {
      const currentQueue = queueOverride ?? pendingQueue
      if (currentQueue.length === 0 || isSyncing) return
      setIsSyncing(true)

      const remaining: RecruitmentLead[] = []
      for (const item of currentQueue) {
        try {
          const saved = await persistLeadToDb(item)
          setLeads((prev) => prev.map((l) => (l.id === item.id ? saved : l)))
        } catch {
          remaining.push(item)
        }
      }

      setPendingQueue(remaining)
      try {
        if (remaining.length > 0) {
          localStorage.setItem(storageKey, JSON.stringify(remaining))
        } else {
          localStorage.removeItem(storageKey)
        }
      } catch {
        // Ignore storage errors
      }
      setIsSyncing(false)
    },
    [isSyncing, pendingQueue, persistLeadToDb, storageKey]
  )

  // Load saved default event & offline-queued leads on mount
  useEffect(() => {
    try {
      const savedEv = localStorage.getItem(defaultEventStorageKey)
      if (savedEv && events.some((ev) => ev.id === savedEv)) {
        setSelectedEventId(savedEv)
      }
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed: RecruitmentLead[] = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPendingQueue(parsed)
          setLeads((prev) => [...parsed, ...prev])
          if (navigator.onLine) syncPendingQueue(parsed)
        }
      }
    } catch {
      // Ignore malformed localStorage
    }

    const onOnline = () => syncPendingQueue()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, defaultEventStorageKey])

  // Optimistic instant save (keeps selectedEventId sticky for rapid event registration)
  const handleQuickSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (leadType === 'parent' && !parentName.trim()) {
      return showToast('Parent name is required.', 'error')
    }
    const validChildren = (leadType === 'parent' ? childrenRows : [childrenRows[0]]).filter((c) =>
      c.name.trim()
    )
    if (validChildren.length === 0 || !phone.trim()) {
      return showToast('Name and mobile number are required.', 'error')
    }

    const nowIso = new Date().toISOString()
    const eventTitle = events.find((ev) => ev.id === selectedEventId)?.title || null
    const newLeads: RecruitmentLead[] = validChildren.map((child, idx) => {
      const autoTroop =
        !child.suggestedTroopId ? suggestTroopByAgeAndGender(child.ageOrYear, child.gender, troops) : null
      const resolvedTroopId = child.suggestedTroopId || autoTroop?.id || null
      const resolvedTroopName =
        troops.find((t) => t.id === resolvedTroopId)?.name || autoTroop?.name || null

      return {
        id: `local_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        group_id: groupId,
        lead_type: leadType,
        parent_name: leadType === 'parent' ? parentName.trim() : null,
        scout_name: child.name.trim(),
        phone: phone.trim(),
        gender: child.gender || null,
        age_or_year: child.ageOrYear.trim() || null,
        suggested_troop_id: resolvedTroopId,
        event_id: selectedEventId || null,
        notes: notes.trim() || null,
        status: 'new',
        created_by: userId,
        created_at: nowIso,
        profiles: { full_name: userName },
        troops: resolvedTroopName ? { name: resolvedTroopName } : null,
        events: eventTitle ? { title: eventTitle } : null,
        pendingSync: true,
      }
    })

    // 1. Immediately update UI & reset person fields (keep selectedEventId!)
    setLeads((prev) => [...newLeads, ...prev])
    setParentName('')
    setPhone('')
    setChildrenRows([emptyChild()])
    setNotes('')
    showToast(
      newLeads.length > 1 ? `Saved ${newLeads.length} children ✓ Ready for next` : 'Saved ✓ Ready for next',
      'success'
    )
    setTimeout(() => primaryInputRef.current?.focus(), 30)

    // 2. Persist in background; fall back to localStorage queue if slow/offline
    for (const item of newLeads) {
      persistLeadToDb(item)
        .then((saved) => {
          setLeads((prev) => prev.map((l) => (l.id === item.id ? saved : l)))
        })
        .catch(() => {
          setPendingQueue((prev) => {
            const next = [item, ...prev]
            try {
              localStorage.setItem(storageKey, JSON.stringify(next))
            } catch {
              // Ignore storage errors
            }
            return next
          })
        })
    }
  }

  const handleStatusChange = async (leadIds: string[], nextStatus: RecruitmentLead['status']) => {
    const idSet = new Set(leadIds)
    setLeads((prev) => prev.map((l) => (idSet.has(l.id) ? { ...l, status: nextStatus } : l)))

    const dbIds = leads.filter((l) => idSet.has(l.id) && !l.pendingSync).map((l) => l.id)
    if (dbIds.length === 0) return

    const { error } = await supabase
      .from('recruitment_leads')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .in('id', dbIds)

    if (error) {
      showToast('Failed to update status.', 'error')
    } else if (leadIds.length > 1) {
      showToast(`Updated ${leadIds.length} lead(s) to ${nextStatus}.`, 'success')
      setSelectedIds(new Set())
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteConfirmIds || deleteConfirmIds.length === 0) return
    const idSet = new Set(deleteConfirmIds)
    const dbIds = leads.filter((l) => idSet.has(l.id) && !l.pendingSync).map((l) => l.id)

    setDeleteConfirmIds(null)
    setLeads((prev) => prev.filter((l) => !idSet.has(l.id)))
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of idSet) next.delete(id)
      return next
    })

    setPendingQueue((prev) => {
      const next = prev.filter((l) => !idSet.has(l.id))
      try {
        if (next.length > 0) localStorage.setItem(storageKey, JSON.stringify(next))
        else localStorage.removeItem(storageKey)
      } catch {
        // Ignore
      }
      return next
    })

    if (dbIds.length > 0) {
      const { error } = await supabase.from('recruitment_leads').delete().in('id', dbIds)
      if (error) showToast('Could not delete selected lead(s).', 'error')
      else if (dbIds.length > 1) showToast(`Deleted ${dbIds.length} lead(s).`, 'success')
    }
  }

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false
      if (eventFilter !== 'all' && (l.event_id || '') !== eventFilter) return false
      if (searchQuery.trim()) {
        const hay = `${l.scout_name} ${l.parent_name || ''} ${l.phone} ${l.notes || ''} ${l.troops?.name || ''} ${l.events?.title || ''}`
        if (!matchesLebaneseSearch(hay, searchQuery)) return false
      }
      return true
    })
  }, [leads, statusFilter, eventFilter, searchQuery])

  const exportRowsToCsv = (rowsToExport: RecruitmentLead[]) => {
    const esc = (val?: string | null) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const headers = [
      'Type',
      'Scout Name',
      'Parent Name',
      'Phone',
      'Gender',
      'Age / Birth Year',
      'Suggested Unit',
      'Event',
      'Status',
      'Notes',
      'Added By',
      'Created At',
    ]
    const rows = rowsToExport.map((l) => [
      esc(l.lead_type === 'parent' ? 'Parent + Child' : 'Direct Scout'),
      esc(l.scout_name),
      esc(l.parent_name),
      esc(l.phone),
      esc(l.gender === 'male' ? 'Boy' : l.gender === 'female' ? 'Girl' : ''),
      esc(l.age_or_year),
      esc(l.troops?.name),
      esc(l.events?.title),
      esc(l.status),
      esc(l.notes),
      esc(l.profiles?.full_name),
      esc(l.created_at),
    ])
    const csv = '\uFEFF' + [headers.map((h) => esc(h)).join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `scout-leads-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const allFilteredSelected =
    filteredLeads.length > 0 && filteredLeads.every((l) => selectedIds.has(l.id))

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const l of filteredLeads) next.delete(l.id)
        return next
      })
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const l of filteredLeads) next.add(l.id)
        return next
      })
    }
  }

  const toggleRowSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const counts = useMemo(() => {
    return {
      all: leads.length,
      new: leads.filter((l) => l.status === 'new').length,
      contacted: leads.filter((l) => l.status === 'contacted').length,
      joined: leads.filter((l) => l.status === 'joined').length,
    }
  }, [leads])

  const visibleChildren = leadType === 'parent' ? childrenRows : [childrenRows[0]]
  const selectedLeadsArray = useMemo(
    () => leads.filter((l) => selectedIds.has(l.id)),
    [leads, selectedIds]
  )

  return (
    <DashboardShell
      groupName={groupName}
      currentRole={currentRole}
      roles={roles}
      userName={userName}
    >
      <div className="w-full max-w-6xl mx-auto space-y-2.5 sm:space-y-4 pb-20">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-1 sm:px-0">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-teal-800" />
              <span>Join Scouts • Interested Leads</span>
            </h1>
            <p className="text-xs text-slate-500">
              Fast mobile & tablet intake for prospective scouts & parents.
            </p>
          </div>
          {activeTab === 'table' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadLeadsFromDb}
                disabled={loadingLeads}
                className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingLeads ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              {leads.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportRowsToCsv(filteredLeads)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export All</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 2-Tab Split: Fast Intake Form vs Lazy-Loaded Table */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-2xl">
          <button
            type="button"
            onClick={() => handleSwitchTab('form')}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'form'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Quick Register</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('table')}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'table'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Saved Leads {leadsLoaded ? `(${leads.length})` : ''}</span>
          </button>
        </div>

        {tableMissing && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
            Database table <code>recruitment_leads</code> is not migrated yet. Apply{' '}
            <code>supabase/migrations/20261130000000_recruitment_leads_and_role.sql</code> in Supabase; new entries will stay queued locally until synced.
          </div>
        )}

        {pendingQueue.length > 0 && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2 font-bold">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>{pendingQueue.length} lead(s) saved offline — waiting to sync</span>
            </div>
            <button
              type="button"
              onClick={() => syncPendingQueue()}
              disabled={isSyncing}
              className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold flex items-center gap-1 shrink-0"
            >
              <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Sync Now</span>
            </button>
          </div>
        )}

        {toast && (
          <div
            className={`p-3 rounded-2xl border text-xs font-bold text-center ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* ── ULTRA-FAST MOBILE / TABLET INTAKE FORM ── */}
        {activeTab === 'form' && (
          <form
            onSubmit={handleQuickSave}
            className="bg-transparent sm:bg-white rounded-none sm:rounded-2xl border-0 sm:border sm:border-slate-200 shadow-none sm:shadow-xs px-0 py-1 sm:p-5 space-y-2.5 sm:space-y-3"
          >
            {/* Top Bar: Mode Toggle + Sticky Default Event */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-center">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setLeadType('parent')}
                  className={`py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                    leadType === 'parent'
                      ? 'bg-teal-800 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Parent + Child</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeadType('scout')}
                  className={`py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                    leadType === 'scout'
                      ? 'bg-teal-800 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  <span>Direct Scout</span>
                </button>
              </div>

              <SearchableEventPicker
                events={events}
                value={selectedEventId}
                onChange={handleDefaultEventChange}
                emptyLabel="No specific event"
                emptyValue=""
                label="Default Event (kept for next)"
              />
            </div>

            {/* Parent / Contact Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {leadType === 'parent' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Parent Name *
                  </label>
                  <input
                    ref={primaryInputRef}
                    type="text"
                    required
                    placeholder="e.g. Tony Mansour"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    className="w-full h-11 px-3 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-teal-700 font-semibold"
                  />
                </div>
              )}

              <div className={leadType === 'scout' ? 'md:col-span-2' : ''}>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {leadType === 'parent' ? 'Parent Mobile / WhatsApp *' : 'Mobile / WhatsApp *'}
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  placeholder="e.g. 70 123 456"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-teal-700 font-semibold"
                />
              </div>
            </div>

            {/* Child / Scout Entry Rows */}
            <div className="space-y-2.5">
              {visibleChildren.map((child, idx) => {
                const autoTroop = suggestTroopByAgeAndGender(child.ageOrYear, child.gender, troops)
                return (
                  <div
                    key={idx}
                    className="pt-2.5 sm:p-3 border-t border-slate-100 sm:border sm:border-slate-200/80 sm:rounded-xl sm:bg-slate-50/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-teal-900">
                        {leadType === 'parent' ? `Child ${idx + 1}` : 'Scout Details'}
                      </span>
                      {leadType === 'parent' && visibleChildren.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setChildrenRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-xs text-rose-600 hover:underline font-bold flex items-center gap-0.5"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {leadType === 'parent' ? 'Child Name *' : 'Scout Full Name *'}
                        </label>
                        <input
                          ref={leadType === 'scout' && idx === 0 ? primaryInputRef : undefined}
                          type="text"
                          required
                          placeholder="e.g. Marc Mansour"
                          value={child.name}
                          onChange={(e) => updateChildRow(idx, { name: e.target.value })}
                          className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-teal-700 font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Gender</label>
                        <div className="grid grid-cols-2 gap-1.5 h-10">
                          <button
                            type="button"
                            onClick={() => updateChildRow(idx, { gender: child.gender === 'male' ? '' : 'male' })}
                            className={`rounded-xl border text-xs font-bold transition-colors ${
                              child.gender === 'male'
                                ? 'bg-sky-700 text-white border-sky-700'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            Boy
                          </button>
                          <button
                            type="button"
                            onClick={() => updateChildRow(idx, { gender: child.gender === 'female' ? '' : 'female' })}
                            className={`rounded-xl border text-xs font-bold transition-colors ${
                              child.gender === 'female'
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            Girl
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Age / Birth Year</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="e.g. 10 or 2016"
                          value={child.ageOrYear}
                          onChange={(e) => updateChildRow(idx, { ageOrYear: e.target.value })}
                          className="w-full h-10 px-3 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-700"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Suggested Unit</label>
                      <select
                        value={child.suggestedTroopId}
                        onChange={(e) => updateChildRow(idx, { suggestedTroopId: e.target.value })}
                        className="w-full h-10 px-2.5 text-xs rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 focus:outline-none focus:border-teal-700"
                      >
                        <option value="">
                          {autoTroop ? `Auto (→ ${autoTroop.name})` : 'Auto / Any'}
                        </option>
                        {troops.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )
              })}

              {leadType === 'parent' && (
                <button
                  type="button"
                  onClick={() => setChildrenRows((prev) => [...prev, emptyChild()])}
                  className="w-full py-2.5 rounded-xl border border-dashed border-teal-400 bg-teal-50/50 hover:bg-teal-50 text-teal-900 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Another Child</span>
                </button>
              )}
            </div>

            <div>
              <input
                type="text"
                placeholder="Quick note (optional — e.g. met at kermesse, friend of Marc)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-10 px-3 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-teal-800 hover:bg-teal-900 active:scale-[0.99] text-white font-black text-sm shadow-sm transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Save & Add Next</span>
            </button>
          </form>
        )}

        {activeTab === 'table' && (
        <>
        {loadingLeads && !leadsLoaded ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin text-teal-800" />
            <span>Loading saved leads…</span>
          </div>
        ) : (
        <>
        {/* ── FOLLOW-UP FILTER BAR ── */}
        <div className="bg-transparent sm:bg-white rounded-none sm:rounded-2xl border-0 sm:border sm:border-slate-200 px-0 py-1 sm:p-3 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search name, parent, phone, event, or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <SearchableEventPicker
              events={events}
              value={eventFilter}
              onChange={setEventFilter}
              emptyLabel="All Events"
              emptyValue="all"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'new', label: `New (${counts.new})` },
                { id: 'contacted', label: `Contacted (${counts.contacted})` },
                { id: 'joined', label: `Joined (${counts.joined})` },
                { id: 'archived', label: 'Archived' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── BATCH ACTION BAR ── */}
        {selectedIds.size > 0 && (
          <div className="bg-teal-950 text-white rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 shadow-md">
            <div className="flex items-center gap-2 text-xs font-black">
              <span>{selectedIds.size} selected</span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-teal-300 hover:text-white underline font-semibold"
              >
                Clear
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value=""
                onChange={(e) => {
                  const val = e.target.value as RecruitmentLead['status']
                  if (val) handleStatusChange(Array.from(selectedIds), val)
                }}
                className="px-2.5 py-1.5 rounded-xl bg-teal-800 text-white border border-teal-700 text-xs font-bold focus:outline-none"
              >
                <option value="">Change Status…</option>
                <option value="new">Mark New</option>
                <option value="contacted">Mark Contacted</option>
                <option value="joined">Mark Joined</option>
                <option value="archived">Mark Archived</option>
              </select>

              <button
                type="button"
                onClick={() => exportRowsToCsv(selectedLeadsArray)}
                className="px-2.5 py-1.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold flex items-center gap-1"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export ({selectedIds.size})</span>
              </button>

              <button
                type="button"
                onClick={() => setDeleteConfirmIds(Array.from(selectedIds))}
                className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}

        {/* ── REGISTERED LEADS (Mobile Cards First + Desktop/Tablet Table) ── */}
        {filteredLeads.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
            No leads found. Use the quick form above to register someone interested in joining.
          </div>
        ) : (
          <>
            {/* Mobile Card List (No horizontal scroll) */}
            <div className="md:hidden space-y-2.5">
              <div className="flex items-center justify-between px-1 text-xs">
                <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    className="rounded border-slate-300 text-teal-700 h-4 w-4"
                  />
                  <span>Select All ({filteredLeads.length})</span>
                </label>
              </div>

              {filteredLeads.map((lead) => {
                const isSelected = selectedIds.has(lead.id)
                const waDigits = formatWhatsAppPhone(lead.phone)
                const waGreeting = encodeURIComponent(
                  lead.lead_type === 'parent'
                    ? `Bonjour ${lead.parent_name || ''}, nous sommes les Scouts des Cèdres (${groupName}) suite à votre intérêt pour inscrire ${lead.scout_name}.`
                    : `Bonjour ${lead.scout_name}, nous sommes les Scouts des Cèdres (${groupName}) suite à votre intérêt pour rejoindre le groupe!`
                )

                return (
                  <div
                    key={lead.id}
                    className={`rounded-2xl border p-3.5 space-y-2.5 shadow-2xs transition-colors ${
                      isSelected ? 'bg-teal-50/60 border-teal-300' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRowSelection(lead.id)}
                        className="rounded border-slate-300 text-teal-700 h-4 w-4 mt-1 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                              lead.lead_type === 'parent'
                                ? 'bg-teal-50 text-teal-900 border border-teal-200'
                                : 'bg-sky-50 text-sky-900 border border-sky-200'
                            }`}
                          >
                            {lead.lead_type === 'parent' ? 'Parent+Child' : 'Direct'}
                          </span>
                          {lead.troops?.name && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200/70">
                              {lead.troops.name}
                            </span>
                          )}
                          {lead.gender && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {lead.gender === 'male' ? 'Boy' : 'Girl'}
                            </span>
                          )}
                          {lead.age_or_year && (
                            <span className="text-[10px] font-semibold text-slate-600">{lead.age_or_year}</span>
                          )}
                        </div>
                        <h3 dir="auto" className="text-sm font-black text-slate-900">
                          {lead.scout_name}
                        </h3>
                        {lead.lead_type === 'parent' && lead.parent_name && (
                          <p dir="auto" className="text-xs font-semibold text-slate-600">
                            Parent: {lead.parent_name}
                          </p>
                        )}
                        <p className="text-xs font-bold text-teal-800">{lead.phone}</p>
                        {lead.events?.title && (
                          <p dir="auto" className="text-[11px] font-semibold text-slate-600">
                            📅 {lead.events.title}
                          </p>
                        )}
                        {lead.notes && (
                          <p dir="auto" className="text-xs text-slate-500">
                            {lead.notes}
                          </p>
                        )}
                      </div>

                      <select
                        value={lead.status}
                        onChange={(e) =>
                          handleStatusChange([lead.id], e.target.value as RecruitmentLead['status'])
                        }
                        className={`text-[11px] font-bold px-2 py-1 rounded-lg border shrink-0 ${
                          lead.status === 'new'
                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                            : lead.status === 'contacted'
                            ? 'bg-sky-50 text-sky-900 border-sky-200'
                            : lead.status === 'joined'
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="joined">Joined</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <a
                          href={`https://wa.me/${waDigits}?text=${waGreeting}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </a>
                        <a
                          href={`tel:${lead.phone}`}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          <span>Call</span>
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmIds([lead.id])}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Tablet & Desktop Table View */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-600">
                    <th className="p-3 w-9">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAllFiltered}
                        aria-label="Select all leads"
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-600 h-4 w-4 cursor-pointer"
                      />
                    </th>
                    <th className="p-3">Scout / Child</th>
                    <th className="p-3">Parent</th>
                    <th className="p-3">Mobile</th>
                    <th className="p-3">Unit / Age</th>
                    <th className="p-3">Event</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLeads.map((lead) => {
                    const isSelected = selectedIds.has(lead.id)
                    const waDigits = formatWhatsAppPhone(lead.phone)
                    const waGreeting = encodeURIComponent(
                      lead.lead_type === 'parent'
                        ? `Bonjour ${lead.parent_name || ''}, nous sommes les Scouts des Cèdres (${groupName}) suite à votre intérêt pour inscrire ${lead.scout_name}.`
                        : `Bonjour ${lead.scout_name}, nous sommes les Scouts des Cèdres (${groupName}) suite à votre intérêt pour rejoindre le groupe!`
                    )

                    return (
                      <tr
                        key={lead.id}
                        className={`transition-colors ${isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50/70'}`}
                      >
                        <td className="p-3 align-top">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRowSelection(lead.id)}
                            aria-label={`Select ${lead.scout_name}`}
                            className="rounded border-slate-300 text-teal-700 focus:ring-teal-600 h-4 w-4 cursor-pointer mt-0.5"
                          />
                        </td>

                        <td className="p-3 align-top min-w-[160px]">
                          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                            <span
                              className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                                lead.lead_type === 'parent'
                                  ? 'bg-teal-50 text-teal-900 border border-teal-200'
                                  : 'bg-sky-50 text-sky-900 border border-sky-200'
                              }`}
                            >
                              {lead.lead_type === 'parent' ? 'Parent+Child' : 'Direct'}
                            </span>
                            {lead.pendingSync && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 inline-flex items-center gap-0.5">
                                <Clock className="h-2.5 w-2.5" />
                                Sync
                              </span>
                            )}
                          </div>
                          <p dir="auto" className="font-bold text-slate-900 text-xs sm:text-sm">
                            {lead.scout_name}
                          </p>
                          {lead.notes && (
                            <p dir="auto" className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                              {lead.notes}
                            </p>
                          )}
                        </td>

                        <td className="p-3 align-top whitespace-nowrap text-slate-700 font-medium">
                          {lead.lead_type === 'parent' ? lead.parent_name || '—' : '—'}
                        </td>

                        <td className="p-3 align-top whitespace-nowrap font-bold text-teal-800">
                          {lead.phone}
                        </td>

                        <td className="p-3 align-top whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1">
                            {lead.troops?.name && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200/70">
                                {lead.troops.name}
                              </span>
                            )}
                            {lead.gender && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                {lead.gender === 'male' ? 'Boy' : 'Girl'}
                              </span>
                            )}
                            {lead.age_or_year && (
                              <span className="text-[10px] font-semibold text-slate-600">
                                {lead.age_or_year}
                              </span>
                            )}
                            {!lead.troops?.name && !lead.gender && !lead.age_or_year && (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        </td>

                        <td className="p-3 align-top max-w-[160px]">
                          {lead.events?.title ? (
                            <span dir="auto" className="text-[11px] font-semibold text-slate-700 line-clamp-2">
                              {lead.events.title}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="p-3 align-top whitespace-nowrap">
                          <select
                            value={lead.status}
                            onChange={(e) =>
                              handleStatusChange([lead.id], e.target.value as RecruitmentLead['status'])
                            }
                            className={`text-[11px] font-bold px-2 py-1 rounded-lg border ${
                              lead.status === 'new'
                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                : lead.status === 'contacted'
                                ? 'bg-sky-50 text-sky-900 border-sky-200'
                                : lead.status === 'joined'
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="joined">Joined</option>
                            <option value="archived">Archived</option>
                          </select>
                        </td>

                        <td className="p-3 align-top whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <a
                              href={`https://wa.me/${waDigits}?text=${waGreeting}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                              title="WhatsApp"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                            <a
                              href={`tel:${lead.phone}`}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                              title="Call"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmIds([lead.id])}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          </>
        )}
        </>
        )}
        </>
        )}

        {/* Delete Confirmation Modal */}
        {deleteConfirmIds && deleteConfirmIds.length > 0 && (
          <div
            data-modal="true"
            className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4"
            onClick={() => setDeleteConfirmIds(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-black text-slate-900">
                Delete {deleteConfirmIds.length > 1 ? `${deleteConfirmIds.length} Leads` : 'Lead'}?
              </h3>
              <p className="text-xs text-slate-600">
                This will permanently remove the selected lead(s) from the recruitment table.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmIds(null)}
                  className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  )
}
