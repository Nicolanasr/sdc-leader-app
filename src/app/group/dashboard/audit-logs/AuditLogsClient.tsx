'use client'

import { useState, useEffect, useMemo } from 'react'
import { History, Search, RefreshCw, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react'
import { matchesLebaneseSearch } from '@/utils/arabicSearch'

interface AuditLogEntry {
  id: string
  table_name: string
  record_id: string
  action: 'INSERT' | 'UPDATE' | 'DELETE' | string
  old_data: Record<string, unknown> | null
  new_data: Record<string, unknown> | null
  changed_fields: Record<string, unknown> | null
  performed_by: string | null
  performed_by_email: string | null
  performed_by_name: string | null
  created_at: string
}

const TABLE_LABELS: Record<string, string> = {
  members: 'Youth Roster',
  member_history: 'Member History',
  member_emergency_contacts: 'Emergency Contacts',
  events: 'Events',
  event_participants: 'Event Participants',
  event_staff: 'Event Staff',
  event_duties: 'Event Duties',
  event_expenses: 'Event Expenses',
  event_pantry_requests: 'Camp Provisions',
  group_pantry_items: 'Pantry',
  quartermaster_inventory: 'Equipment & Gear',
  inventory_checkouts: 'Gear Checkouts',
  inventory_writeoffs: 'Gear Write-offs',
  group_archive_items: 'Library Archive',
  treasury_transactions: 'Treasury',
  troop_monthly_dues: 'Troop Dues',
  troop_cash_handovers: 'Cash Handovers',
  attendance: 'Attendance',
  attendance_records: 'Attendance Records',
  troops: 'Troops / Units',
  patrols: 'Patrols',
  profiles: 'Leaders / Profiles',
  user_roles: 'User Roles',
  recruitment_leads: 'Recruitment Leads',
  meeting_plans: 'Meeting Planner',
  member_progression_records: 'Progression',
  leader_notifications: 'Notifications',
}

const ACTION_BADGES: Record<string, string> = {
  INSERT: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  UPDATE: 'bg-amber-50 text-amber-800 border-amber-200',
  DELETE: 'bg-rose-50 text-rose-800 border-rose-200',
}

function summarizeRecord(log: AuditLogEntry): string {
  const src = log.new_data || log.changed_fields || log.old_data || {}
  const name =
    (src.name as string) ||
    (src.title as string) ||
    (src.full_name as string) ||
    ([src.first_name, src.last_name].filter(Boolean).join(' ') || '') ||
    (src.file_name as string) ||
    (src.description as string)
  return name ? String(name).slice(0, 80) : log.record_id
}

export default function AuditLogsClient() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [tableFilter, setTableFilter] = useState('all')
  const [actionFilter, setActionFilter] = useState('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const fetchLogs = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ limit: '250' })
      if (tableFilter !== 'all') params.set('table', tableFilter)
      if (actionFilter !== 'all') params.set('action', actionFilter)

      const res = await fetch(`/api/audit-logs?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load audit logs')
      setLogs(data.logs || [])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLogs()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableFilter, actionFilter])

  const availableTables = useMemo(() => {
    const set = new Set(logs.map((l) => l.table_name).filter(Boolean))
    return Array.from(set).sort()
  }, [logs])

  const filteredLogs = useMemo(() => {
    const q = search.trim()
    if (!q) return logs
    return logs.filter((l) => {
      const haystack = [
        l.table_name,
        TABLE_LABELS[l.table_name] || '',
        l.action,
        l.performed_by_name || '',
        l.performed_by_email || '',
        l.record_id,
        summarizeRecord(l),
        JSON.stringify(l.changed_fields || {}),
      ].join(' ')
      return matchesLebaneseSearch(haystack, q)
    })
  }, [logs, search])

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-900 text-white flex items-center justify-center shrink-0">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">Activity &amp; Audit Log</h1>
            <p className="text-xs text-slate-500">
              Every create, edit, and delete across group tables ({filteredLogs.length} entries)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchLogs}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor, item, field, ID..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-teal-600"
          />
        </div>

        <select
          value={tableFilter}
          onChange={(e) => setTableFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-600"
        >
          <option value="all">All Modules / Tables</option>
          {availableTables.map((tbl) => (
            <option key={tbl} value={tbl}>
              {TABLE_LABELS[tbl] || tbl}
            </option>
          ))}
        </select>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-600"
        >
          <option value="all">All Actions</option>
          <option value="INSERT">Created (INSERT)</option>
          <option value="UPDATE">Updated (UPDATE)</option>
          <option value="DELETE">Deleted (DELETE)</option>
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100 overflow-hidden">
        {loading && logs.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading audit trail...</p>
        ) : filteredLogs.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No audit entries match your filters.</p>
        ) : (
          filteredLogs.map((log) => {
            const isOpen = expandedId === log.id
            const badgeClass = ACTION_BADGES[log.action] || 'bg-slate-100 text-slate-700 border-slate-200'
            const actor = log.performed_by_name || log.performed_by_email || 'System / API'
            const summary = summarizeRecord(log)
            const diffPayload = log.changed_fields || log.new_data || log.old_data

            return (
              <div key={log.id} className="transition-colors hover:bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : log.id)}
                  className="w-full px-4 py-3 flex items-start sm:items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span className="mt-0.5 sm:mt-0 text-slate-400 shrink-0">
                      {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badgeClass}`}>
                          {log.action}
                        </span>
                        <span className="text-xs font-bold text-teal-900">
                          {TABLE_LABELS[log.table_name] || log.table_name}
                        </span>
                        <span className="text-xs text-slate-700 font-medium truncate max-w-[260px] sm:max-w-md">
                          {summary}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        By <span className="font-semibold text-slate-700">{actor}</span> •{' '}
                        {new Date(log.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </button>

                {isOpen && diffPayload && (
                  <div className="px-4 pb-3 pl-11">
                    <div className="bg-slate-900 text-slate-100 rounded-xl p-3 text-xs font-mono overflow-x-auto max-h-72 overflow-y-auto">
                      <div className="text-[10px] text-slate-400 mb-1.5">
                        Record ID: {log.record_id} • Table: {log.table_name}
                      </div>
                      <pre className="whitespace-pre-wrap break-words">
                        {JSON.stringify(diffPayload, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
