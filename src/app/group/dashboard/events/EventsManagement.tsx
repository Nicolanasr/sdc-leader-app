'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import EventCalendar from './EventCalendar'
import {
    Menu, X, Plus, Calendar, MapPin, DollarSign, Users, FileText,
    CheckCircle2, XCircle, Clock, ShieldCheck, Trash2, Edit, ExternalLink, AlertTriangle, Layers,
    Smartphone, Copy, Check, Grid, Loader2, Tent, Search, Download
} from 'lucide-react'
import DashboardShell from '../DashboardShell'
import DashboardSidebar from '../DashboardSidebar'
import YearlyEventsReportModal from '@/components/YearlyEventsReportModal'
import { toLocalDatetimeInputValue, formatDateDisplay, formatTimeDisplay } from '@/utils/dateTimeUtils'
import { triggerRoleNotification, triggerNotification } from '@/utils/notifications'
import { matchesLebaneseSearch } from '@/utils/arabicSearch'
import { hasPermission } from '@/config/permissions'

// ─── Types ────────────────────────────────────────────────────────────────────
interface Leader {
    id: string
    fullName: string
    email: string
    rank: string
}

interface Troop {
    id: string
    name: string
}

interface Member {
    id: string
    first_name: string
    last_name: string
    troop_id: string
    current_rank?: string | null
}

interface EventStaff {
    id?: string
    event_id?: string
    profile_id: string
    event_role: string
    profiles?: { full_name: string }
}

interface EventParticipant {
    id?: string
    event_id?: string
    member_id: string
    attendance_status: string // 'present', 'absent'
    parent_consent: string // 'yes', 'pending', 'no'
    fee_paid: number
    payment_status: string // 'paid', 'partial', 'unpaid'
    notes?: string | null
    members?: Member
}

interface EventExpense {
    id?: string
    event_id?: string
    category: string // 'food', 'transport', 'equipment', 'location', 'program', 'misc'
    description: string
    amount: number
    logged_by?: string | null
    created_at?: string
}

interface EventDocument {
    id?: string
    event_id?: string
    title: string
    file_url: string
    created_at?: string
}

interface EventItem {
    id: string
    title: string
    description?: string | null
    event_type: string
    start_time: string
    end_time: string
    location?: string | null
    scope: string
    group_id: string
    troop_id?: string | null
    participant_fee: number
    status: string
    event_staff?: EventStaff[]
    event_participants?: EventParticipant[]
    event_expenses?: EventExpense[]
    event_documents?: EventDocument[]
}

interface Props {
    initialEvents: EventItem[]
    troops: Troop[]
    leaders: Leader[]
    members: Member[]
    currentRole: string
    roles?: string[]
    groupId: string
    groupName: string
    userTroopId: string | null
    userProfileId: string
    userName: string
}

const EVENT_STAFF_ROLES = [
    { key: 'ka2ed_mouskhayyam', label: 'Ka2ed Moukhayyam / Nachat (قائد المخيّم / النشاط)' },
    { key: 'mousa3ed_ka2ed_mouskhayyam', label: 'Mousa3ed Ka2ed (مساعد القائد)' },
    { key: 'amin_serr_mouskhayyam', label: 'Camp Secretary (امين سرّ المخيِّم)' },
    { key: 'amin_sandou2_mouskhayyam', label: 'Camp Treasurer (امين صندوق)' },
    { key: 'amin_tejhizet', label: 'Logistics & Equipment (امين تجهيزات)' },
    { key: 'mas2oul_matbakh', label: 'Kitchen Responsible (مسؤول مطبخ)' },
    { key: 'mas2oul_khedmet', label: 'Services Responsible (مسؤول خدمات)' },
    { key: 'mas2oul_saharat', label: 'Campfire & Evenings (مسؤول سهرات)' },
    { key: 'ka2ed_jaramiz', label: 'Cubs Unit Chief (قائد قطيع الجراميز)' },
    { key: 'mas2oul_riyada_jaramiz', label: 'Cubs Morning Gym (مسؤول رياضه صباحية جراميز)' },
    { key: 'ka2ed_zaharat', label: 'Brownies Unit Chief (قائدة دائرة الزهرات)' },
    { key: 'mas2oul_riyada_zaharat', label: 'Brownies Morning Gym (مسؤول رياضه صباحية زهرات)' },
    { key: 'ka2ed_kechefe', label: 'Scouts Troop Chief (قائد فرقة الكشافة)' },
    { key: 'mas2oul_riyada_kechefe', label: 'Scouts Morning Gym (مسؤول رياضه صباحية كشافة)' },
    { key: 'ka2ed_mourchidet', label: 'Guides Troop Chief (قائدة فرقة المرشدات)' },
    { key: 'mas2oul_riyada_mourchidet', label: 'Guides Morning Gym (مسؤول رياضه صباحية المرشدات)' },
    { key: 'ka2ed_mounjidet', label: 'Senior Guides Chief (قائدة فرقة المرشدة متقدمة)' },
    { key: 'mas2oul_taw2it', label: 'Schedule / Timekeeper (مسؤول توقيت ثابت)' },
    { key: 'mas2oul_is3afat', label: 'First Aid / Medical (مسؤول اسعافات أوّلية)' },
    { key: 'mas2oul_al3ab_layliya', label: 'Night Games (مسؤول العاب ليليّة)' },
    { key: 'ka2ed_haras', label: 'Guard / Security Chief (قائد حرس)' },
]

const EXPENSE_CATEGORIES = [
    { key: 'food', label: 'Food & Kitchen (المطبخ والتغذية)' },
    { key: 'transport', label: 'Transportation (النقل والمواصلات)' },
    { key: 'equipment', label: 'Equipment Rental & Supplies (التجهيزات)' },
    { key: 'location', label: 'Location / Land Fee (بدل أرض المخيم)' },
    { key: 'program', label: 'Activities & Awards (البرنامج والجوائز)' },
    { key: 'misc', label: 'Miscellaneous (مصاريف متفرقة)' },
]

export default function EventsManagement({
    initialEvents,
    troops,
    leaders,
    members,
    currentRole,
    roles,
    groupId,
    groupName,
    userTroopId,
    userProfileId,
    userName,
}: Props) {
    const router = useRouter()
    const supabase = createClient()

    const [isMobileOpen, setIsMobileOpen] = useState(false)
    const [events, setEvents] = useState<EventItem[]>(initialEvents)
    const [activeEvent, setActiveEvent] = useState<EventItem | null>(null)
    const [activeTab, setActiveTab] = useState<'hierarchy' | 'roster' | 'treasury' | 'documents'>('hierarchy')

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [isYearlyReportOpen, setIsYearlyReportOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [openingEventId, setOpeningEventId] = useState<string | null>(null)
    const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

    const handleOpenEvent = (id: string) => {
        if (openingEventId) return
        setOpeningEventId(id)
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('start-navigation'))
        }
        router.push(`/group/dashboard/events/${id}`)
    }

    const isGroupAdmin = ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'].includes(currentRole)

    const showStatus = (text: string, type: 'success' | 'error') => {
        setStatusMessage({ text, type })
        setTimeout(() => setStatusMessage(null), 7000)
    }

    // View Mode, Search & Filter States
    const [viewMode, setViewMode] = useState<'grid' | 'calendar'>('grid')
    const [eventSearch, setEventSearch] = useState('')
    const [eventTimeFilter, setEventTimeFilter] = useState<'all' | 'upcoming' | 'past'>('all')
    const [eventDateFrom, setEventDateFrom] = useState('')
    const [eventDateTo, setEventDateTo] = useState('')
    const [isSyncModalOpen, setIsSyncModalOpen] = useState(false)
    const [copiedFeed, setCopiedFeed] = useState(false)
    const [deleteConfirmEvent, setDeleteConfirmEvent] = useState<EventItem | null>(null)
    const [isDeletingEvent, setIsDeletingEvent] = useState(false)
    const [swipeState, setSwipeState] = useState<{ id: string; startX: number; startY: number; offsetX: number; locked?: 'h' | 'v' } | null>(null)

    const allUserRoles = useMemo(
        () => Array.from(new Set([currentRole, ...(roles || [])].filter(Boolean))),
        [currentRole, roles]
    )

    const handleDeleteEvent = async () => {
        if (!deleteConfirmEvent) return
        setIsDeletingEvent(true)
        try {
            const { error } = await supabase
                .from('events')
                .update({ is_deleted: true })
                .eq('id', deleteConfirmEvent.id)
            if (error) throw error
            setEvents((prev) => prev.filter((e) => e.id !== deleteConfirmEvent.id))
            showStatus(`Deleted "${deleteConfirmEvent.title}".`, 'success')
            setDeleteConfirmEvent(null)
            router.refresh()
        } catch (err: any) {
            showStatus(err?.message || 'Failed to delete event.', 'error')
        } finally {
            setIsDeletingEvent(false)
        }
    }

    const filteredEvents = useMemo(() => {
        const now = Date.now()
        const toLocalYmd = (iso: string) => {
            const d = new Date(iso)
            return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('en-CA')
        }
        return events.filter((ev) => {
            if (eventSearch.trim()) {
                const hay = `${ev.title || ''} ${ev.description || ''} ${ev.location || ''} ${ev.event_type || ''}`
                if (!matchesLebaneseSearch(hay, eventSearch)) return false
            }
            if (eventTimeFilter === 'upcoming' && new Date(ev.end_time || ev.start_time).getTime() < now) {
                return false
            }
            if (eventTimeFilter === 'past' && new Date(ev.end_time || ev.start_time).getTime() >= now) {
                return false
            }
            if (eventDateFrom || eventDateTo) {
                const startDay = toLocalYmd(ev.start_time || '')
                const endDay = toLocalYmd(ev.end_time || ev.start_time || '')
                if (eventDateFrom && endDay < eventDateFrom) return false
                if (eventDateTo && startDay > eventDateTo) return false
            }
            return true
        })
    }, [events, eventSearch, eventTimeFilter, eventDateFrom, eventDateTo])

    const { upcomingEvents, pastEvents } = useMemo(() => {
        const now = Date.now()
        const upcoming: EventItem[] = []
        const past: EventItem[] = []
        for (const ev of filteredEvents) {
            const endMs = new Date(ev.end_time || ev.start_time).getTime()
            if (endMs >= now) upcoming.push(ev)
            else past.push(ev)
        }
        upcoming.sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
        past.sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime())
        return { upcomingEvents: upcoming, pastEvents: past }
    }, [filteredEvents])

    // Map events to FullCalendar format
    const calendarEvents = useMemo(() => {
        return filteredEvents.map((ev) => ({
            id: ev.id,
            title: ev.title,
            start: ev.start_time,
            end: ev.end_time,
            backgroundColor: ev.event_type === 'camp' ? '#0f766e' : ev.event_type === 'hike' ? '#b45309' : '#0369a1',
            borderColor: 'transparent',
            textColor: '#ffffff',
            extendedProps: { event: ev },
        }))
    }, [events])

    const getICalFeedUrl = () => {
        if (typeof window === 'undefined') return ''
        return `${window.location.origin}/api/events/ical?groupId=${groupId}`
    }

    const getWebcalFeedUrl = () => {
        if (typeof window === 'undefined') return ''
        const origin = window.location.origin.replace(/^https?:\/\//, '')
        return `webcal://${origin}/api/events/ical?groupId=${groupId}`
    }

    // Create Event Form State
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [eventType, setEventType] = useState('camp')
    const [scope, setScope] = useState('group')
    const [targetTroopId, setTargetTroopId] = useState('')
    const [targetTroopIds, setTargetTroopIds] = useState<string[]>([])
    const [startTime, setStartTime] = useState('')
    const [endTime, setEndTime] = useState('')
    const [location, setLocation] = useState('')
    const [participantFee, setParticipantFee] = useState('0')
    const [staffAssignments, setStaffAssignments] = useState<Record<string, string>>({})

    // Reset Create Form
    const [endTimeTouched, setEndTimeTouched] = useState(false)

    const addHoursToTime = (hhmm: string, hrs: number) => {
        const [h, m] = (hhmm || '15:00').split(':').map(Number)
        const total = Math.min(23 * 60 + 59, (h || 0) * 60 + (m || 0) + hrs * 60)
        return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
    }

    const handleStartDateChange = (newDate: string) => {
        if (!newDate) {
            setStartTime('')
            return
        }
        const curTime = startTime.slice(11, 16) || '15:00'
        setStartTime(`${newDate}T${curTime}`)
        const curEndDate = endTime.slice(0, 10)
        if (!endTimeTouched || !endTime || curEndDate < newDate) {
            const curEndTime = endTime.slice(11, 16) || addHoursToTime(curTime, 2)
            setEndTime(`${newDate}T${curEndTime}`)
        }
    }

    const handleStartTimeChange = (newTime: string) => {
        const curDate = startTime.slice(0, 10) || new Date().toLocaleDateString('en-CA')
        setStartTime(`${curDate}T${newTime}`)
        if (!endTimeTouched) {
            const curEndDate = endTime.slice(0, 10) || curDate
            setEndTime(`${curEndDate}T${addHoursToTime(newTime, 2)}`)
        }
    }

    const applyDurationPreset = (opts: { hours?: number; days?: number }) => {
        const sDate = startTime.slice(0, 10) || new Date().toLocaleDateString('en-CA')
        const sTime = startTime.slice(11, 16) || '15:00'
        if (!startTime) setStartTime(`${sDate}T${sTime}`)
        if (opts.hours) {
            setEndTime(`${sDate}T${addHoursToTime(sTime, opts.hours)}`)
        } else if (opts.days) {
            const d = new Date(`${sDate}T12:00:00`)
            d.setDate(d.getDate() + opts.days)
            setEndTime(`${d.toLocaleDateString('en-CA')}T${sTime}`)
        }
        setEndTimeTouched(true)
    }

    const toggleTargetTroop = (tid: string) => {
        setTargetTroopIds((prev) => {
            const next = prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid]
            setTargetTroopId(next[0] || '')
            return next
        })
    }

    const resetForm = () => {
        setEditingEventId(null)
        setTitle('')
        setDescription('')
        setEventType('camp')
        setScope('group')
        setTargetTroopId('')
        setTargetTroopIds([])
        setStartTime('')
        setEndTime('')
        setEndTimeTouched(false)
        setLocation('')
        setParticipantFee('0')
        setStaffAssignments({})
    }

    // Edit Event Modal State & Handlers
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [editingEventId, setEditingEventId] = useState<string | null>(null)

    // Expense & Document Form States (Declared at top level)
    const [expCategory, setExpCategory] = useState('food')
    const [expDesc, setExpDesc] = useState('')
    const [expAmount, setExpAmount] = useState('')
    const [docTitle, setDocTitle] = useState('')
    const [docUrl, setDocUrl] = useState('')

    const openEditModal = (ev: EventItem) => {
        setEditingEventId(ev.id)
        setTitle(ev.title)
        setDescription(ev.description || '')
        setEventType(ev.event_type)
        setScope(ev.scope)
        const existingIds = (ev as any).target_troop_ids?.length
            ? (ev as any).target_troop_ids
            : ev.troop_id
            ? [ev.troop_id]
            : []
        setTargetTroopIds(existingIds)
        setTargetTroopId(existingIds[0] || '')
        setStartTime(toLocalDatetimeInputValue(ev.start_time))
        setEndTime(toLocalDatetimeInputValue(ev.end_time))
        setEndTimeTouched(true)
        setLocation(ev.location || '')
        setParticipantFee(String(ev.participant_fee || 0))
        setIsEditModalOpen(true)
    }

    const handleSaveEditEvent = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!editingEventId || !title || !startTime || !endTime) {
            return showStatus('Please enter event title, start time, and end time.', 'error')
        }
        if (scope === 'troop' && targetTroopIds.length === 0) {
            return showStatus('Please select at least one Troop / Unit.', 'error')
        }

        setLoading(true)
        try {
            const basePayload = {
                title,
                description: description || null,
                event_type: eventType,
                scope,
                troop_id: scope === 'troop' ? targetTroopIds[0] || null : null,
                start_time: new Date(startTime).toISOString(),
                end_time: new Date(endTime).toISOString(),
                location: location || null,
                participant_fee: parseFloat(participantFee) || 0,
            }
            let { error: uErr } = await supabase
                .from('events')
                .update({
                    ...basePayload,
                    target_troop_ids: scope === 'troop' ? targetTroopIds : [],
                })
                .eq('id', editingEventId)

            if (uErr && uErr.message?.includes('target_troop_ids')) {
                const retry = await supabase.from('events').update(basePayload).eq('id', editingEventId)
                uErr = retry.error
            }

            if (uErr) throw uErr

            const { data: updatedRow, error: fetchErr } = await supabase
                .from('events')
                .select(`
          *,
          event_staff (*, profiles(full_name)),
          event_participants (*, members(first_name, last_name, troop_id, current_rank)),
          event_expenses (*),
          group_archive_items (*)
        `)
                .eq('id', editingEventId)
                .maybeSingle()

            if (fetchErr || !updatedRow) throw fetchErr || new Error('Failed to retrieve updated event.')

            const normalizedRow = {
                ...updatedRow,
                event_documents: (updatedRow.group_archive_items || []).filter((d: any) => !d.is_deleted),
            }
            setEvents((prev: EventItem[]) => prev.map((ev: EventItem) => (ev.id === editingEventId ? normalizedRow : ev)))
            setIsEditModalOpen(false)
            showStatus('Event updated successfully!', 'success')
        } catch (err: any) {
            showStatus(err.message || 'Failed to update event.', 'error')
        } finally {
            setLoading(false)
        }
    }

    // Create Event Submit
    const handleCreateEvent = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!title || !startTime || !endTime) {
            return showStatus('Please enter event title, start time, and end time.', 'error')
        }
        if (scope === 'troop' && targetTroopIds.length === 0) {
            return showStatus('Please select at least one Troop / Unit.', 'error')
        }

        setLoading(true)
        try {
            // 1. Insert Event
            const baseInsert = {
                title,
                description: description || null,
                event_type: eventType,
                start_time: new Date(startTime).toISOString(),
                end_time: new Date(endTime).toISOString(),
                location: location || null,
                scope,
                group_id: groupId,
                troop_id: scope === 'troop' ? targetTroopIds[0] || null : null,
                participant_fee: parseFloat(participantFee) || 0,
                status: 'planned',
            }

            let { data: eventRow, error: evErr } = await supabase
                .from('events')
                .insert({
                    ...baseInsert,
                    target_troop_ids: scope === 'troop' ? targetTroopIds : [],
                })
                .select()
                .single()

            if (evErr && evErr.message?.includes('target_troop_ids')) {
                const retry = await supabase.from('events').insert(baseInsert).select().single()
                eventRow = retry.data
                evErr = retry.error
            }

            if (evErr || !eventRow) throw evErr || new Error('Failed to create event.')

            // 2. Insert Staff Assignments (if any)
            const staffRows: EventStaff[] = []

            // 3. Auto-populate Participants roster from active members in scope
            const eligibleMembers = members.filter((m) =>
                scope === 'group' ? true : targetTroopIds.includes(m.troop_id)
            )

            const pInserts = eligibleMembers.map((m) => ({
                event_id: eventRow.id,
                member_id: m.id,
                attendance_status: 'absent',
                parent_consent: 'pending',
                fee_paid: 0,
                payment_status: 'unpaid',
            }))

            let participantRows: EventParticipant[] = []
            if (pInserts.length > 0) {
                const { data: pData } = await supabase
                    .from('event_participants')
                    .insert(pInserts)
                    .select('*, members(first_name, last_name, troop_id, current_rank)')

                participantRows = pData || []
            }

            const fullEvent: EventItem = {
                ...eventRow,
                event_staff: staffRows,
                event_participants: participantRows,
                event_expenses: [],
                event_documents: [],
            }

            setEvents((prev: EventItem[]) => [fullEvent, ...prev])
            setIsCreateModalOpen(false)
            resetForm()

            // Dispatch notification to Troop Leaders / Group Leaders
            triggerRoleNotification(groupId, 'ka2ed_fer2a', {
                title: `New Event Scheduled: ${title}`,
                message: `An event "${title}" (${eventType}) was created for ${new Date(startTime).toLocaleDateString()}. Open the portal to view details and participants.`,
                actionUrl: `/group/dashboard/events/${eventRow.id}`,
                category: 'events',
            })

            showStatus('Event created successfully with full participant roster!', 'success')
        } catch (err: any) {
            showStatus(err.message || 'Failed to create event.', 'error')
        } finally {
            setLoading(false)
        }
    }

    // ── Roster Controls ────────────────────────────────────────────────────────
    const updateParticipant = async (participantId: string, updates: Partial<EventParticipant>) => {
        if (!activeEvent) return
        const { data: updated, error } = await supabase
            .from('event_participants')
            .update(updates)
            .eq('id', participantId)
            .select('*, members(first_name, last_name, troop_id, current_rank)')
            .single()

        if (!error && updated) {
            const newParticipants = (activeEvent.event_participants || []).map((p: EventParticipant) =>
                p.id === participantId ? updated : p
            )
            const updatedEvent = { ...activeEvent, event_participants: newParticipants }
            setActiveEvent(updatedEvent)
            setEvents((prev: EventItem[]) => prev.map((e: EventItem) => (e.id === activeEvent.id ? updatedEvent : e)))
        }
    }

    // ── Expense Controls ───────────────────────────────────────────────────────
    const handleAddExpense = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!activeEvent || !expDesc || !expAmount) return

        const amt = parseFloat(expAmount)
        if (isNaN(amt) || amt <= 0) return showStatus('Enter valid amount.', 'error')

        const { data: expData, error } = await supabase
            .from('event_expenses')
            .insert({
                event_id: activeEvent.id,
                category: expCategory,
                description: expDesc,
                amount: amt,
                logged_by: userProfileId,
            })
            .select()
            .single()

        if (!error && expData) {
            const newExpenses = [expData, ...(activeEvent.event_expenses || [])]
            const updatedEvent = { ...activeEvent, event_expenses: newExpenses }
            setActiveEvent(updatedEvent)
            setEvents((prev: EventItem[]) => prev.map((e: EventItem) => (e.id === activeEvent.id ? updatedEvent : e)))
            setExpDesc('')
            setExpAmount('')
            showStatus('Expense logged.', 'success')
        }
    }

    const handleDeleteExpense = async (expId: string) => {
        if (!activeEvent) return
        await supabase.from('event_expenses').delete().eq('id', expId)
        const newExpenses = (activeEvent.event_expenses || []).filter((x: EventExpense) => x.id !== expId)
        const updatedEvent = { ...activeEvent, event_expenses: newExpenses }
        setActiveEvent(updatedEvent)
        setEvents((prev: EventItem[]) => prev.map((e: EventItem) => (e.id === activeEvent.id ? updatedEvent : e)))
    }

    // ── Document Controls ──────────────────────────────────────────────────────
    const handleAddDocument = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!activeEvent || !docTitle || !docUrl) return

        const { data: docData, error } = await supabase
            .from('group_archive_items')
            .insert({
                group_id: groupId,
                event_id: activeEvent.id,
                title: docTitle,
                file_url: docUrl,
                category: 'admin_archives',
                branch_scope: 'all',
                media_type: 'link',
                uploaded_by: userProfileId,
            })
            .select()
            .single()

        if (!error && docData) {
            const newDocs = [docData, ...(activeEvent.event_documents || [])]
            const updatedEvent = { ...activeEvent, event_documents: newDocs }
            setActiveEvent(updatedEvent)
            setEvents((prev: EventItem[]) => prev.map((e: EventItem) => (e.id === activeEvent.id ? updatedEvent : e)))
            setDocTitle('')
            setDocUrl('')
            showStatus('Document added.', 'success')
        }
    }

    // Handle Logout
    const handleLogout = async () => {
        await supabase.auth.signOut()
        router.push('/login')
    }

    return (
        <DashboardShell groupName={groupName} currentRole={currentRole} roles={roles} userName={userName}>
            {statusMessage && (
                <div
                    className={`mb-6 p-4 rounded-xl border text-sm text-center ${statusMessage.type === 'success'
                        ? 'bg-emerald-50 border-emerald-100 text-emerald-800'
                        : 'bg-rose-50 border-rose-100 text-rose-800'
                        }`}
                >
                    {statusMessage.text}
                </div>
            )}

            {/* ── NATIVE MOBILE-FIRST HEADER & CONTROLS ── */}
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-2.5 mb-2">
                {/* Row 1: Title & Subtitle + Desktop Controls */}
                <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800 shrink-0 shadow-2xs">
                            <Tent className="h-4 w-4 sm:h-5 sm:w-5" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight truncate">
                                Events & Camps
                            </h1>
                            <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                                Camps, hikes, activities & calendar schedule
                            </p>
                        </div>
                    </div>

                    {/* Desktop Action Buttons */}
                    <div className="hidden sm:flex items-center gap-2 shrink-0">
                        <button
                            onClick={() => setIsSyncModalOpen(true)}
                            className="bg-amber-50 hover:bg-amber-100 active:scale-95 text-amber-900 font-bold px-2.5 py-1.5 rounded-xl text-xs border border-amber-200 transition-all flex items-center gap-1 shadow-2xs"
                        >
                            <Smartphone className="h-3.5 w-3.5 text-amber-700" />
                            <span>Sync Phone</span>
                        </button>

                        <div className="bg-slate-100/90 p-0.5 rounded-xl flex items-center gap-0.5 border border-slate-200/70">
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${viewMode === 'grid' ? 'bg-teal-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                            >
                                <Grid className="h-3.5 w-3.5" /> List
                            </button>
                            <button
                                onClick={() => setViewMode('calendar')}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${viewMode === 'calendar' ? 'bg-teal-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                            >
                                <Calendar className="h-3.5 w-3.5" /> Calendar
                            </button>
                        </div>

                        <button
                            onClick={() => setIsYearlyReportOpen(true)}
                            className="bg-white hover:bg-slate-50 active:scale-95 text-teal-800 font-bold px-2.5 py-1.5 rounded-xl text-xs border border-teal-200 transition-all flex items-center gap-1 shadow-2xs"
                            title="Export Yearly Events Report (PDF / Word)"
                        >
                            <Download className="h-3.5 w-3.5 text-teal-700" />
                            <span>Export Yearly</span>
                        </button>

                        <button
                            onClick={() => { resetForm(); setIsCreateModalOpen(true) }}
                            className="bg-teal-800 hover:bg-teal-700 active:scale-95 text-white font-bold px-3 py-1.5 rounded-xl text-xs transition-all shadow-2xs flex items-center gap-1"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Create Event</span>
                        </button>
                    </div>
                </div>

                {/* Row 2 (Mobile Only): Touch Action Strip */}
                <div className="flex sm:hidden items-center justify-between gap-1.5 pt-0.5">
                    <div className="bg-slate-100/90 p-0.5 rounded-xl flex items-center gap-0.5 border border-slate-200/70 flex-1">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`flex-1 flex items-center justify-center gap-1 py-2 min-h-[38px] rounded-lg text-xs font-bold transition-all active:scale-95 cursor-pointer ${viewMode === 'grid' ? 'bg-teal-800 text-white shadow-2xs' : 'text-slate-600'}`}
                        >
                            <Grid className="h-3.5 w-3.5" /> List
                        </button>
                        <button
                            onClick={() => setViewMode('calendar')}
                            className={`flex-1 flex items-center justify-center gap-1 py-2 min-h-[38px] rounded-lg text-xs font-bold transition-all active:scale-95 cursor-pointer ${viewMode === 'calendar' ? 'bg-teal-800 text-white shadow-2xs' : 'text-slate-600'}`}
                        >
                            <Calendar className="h-3.5 w-3.5" /> Calendar
                        </button>
                    </div>

                    <button
                        onClick={() => setIsSyncModalOpen(true)}
                        className="bg-amber-50 active:bg-amber-100 text-amber-900 font-bold px-3 py-2 min-h-[38px] rounded-xl text-xs border border-amber-200 transition-all flex items-center gap-1 shadow-2xs active:scale-95 cursor-pointer"
                    >
                        <Smartphone className="h-3.5 w-3.5 text-amber-700" />
                        <span>Sync</span>
                    </button>

                    <button
                        onClick={() => setIsYearlyReportOpen(true)}
                        className="bg-white active:bg-slate-50 text-teal-800 font-bold px-2.5 py-2 min-h-[38px] rounded-xl text-xs border border-teal-200 transition-all flex items-center gap-1 shadow-2xs active:scale-95 shrink-0 cursor-pointer"
                    >
                        <Download className="h-3.5 w-3.5 text-teal-700" />
                        <span>Yearly</span>
                    </button>

                    <button
                        onClick={() => { resetForm(); setIsCreateModalOpen(true) }}
                        className="bg-teal-800 active:bg-teal-900 text-white font-bold px-3 py-2 min-h-[38px] rounded-xl text-xs transition-all shadow-2xs flex items-center gap-1 active:scale-95 shrink-0 cursor-pointer"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Event</span>
                    </button>
                </div>
            </div>

            {/* Search & From-To Date Filters */}
            <div className="bg-white border border-slate-200/90 p-2.5 sm:p-3 rounded-2xl shadow-2xs flex flex-col lg:flex-row gap-2 items-stretch lg:items-center">
                <div className="relative flex-1">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                        type="text"
                        placeholder="Search events (EN, Arabic, or Arabizi like eftiteh, 2eddes)..."
                        value={eventSearch}
                        onChange={(e) => setEventSearch(e.target.value)}
                        className="w-full h-10 pl-9 pr-8 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-700 font-medium"
                    />
                    {eventSearch && (
                        <button
                            type="button"
                            onClick={() => setEventSearch('')}
                            className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                    <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1">
                        {(['all', 'upcoming', 'past'] as const).map((t) => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => setEventTimeFilter(t)}
                                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                                    eventTimeFilter === t ? 'bg-white text-teal-900 shadow-2xs' : 'text-slate-600'
                                }`}
                            >
                                {t}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
                        <input
                            type="date"
                            aria-label="From date"
                            value={eventDateFrom}
                            onChange={(e) => setEventDateFrom(e.target.value)}
                            className="flex-1 sm:flex-initial h-10 px-2.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-teal-700 min-w-0"
                            title="From date"
                        />
                        <span className="text-xs font-bold text-slate-400">→</span>
                        <input
                            type="date"
                            aria-label="To date"
                            value={eventDateTo}
                            onChange={(e) => setEventDateTo(e.target.value)}
                            className="flex-1 sm:flex-initial h-10 px-2.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-teal-700 min-w-0"
                            title="To date"
                        />
                    </div>

                    {(eventDateFrom || eventDateTo) && (
                        <button
                            type="button"
                            onClick={() => {
                                setEventDateFrom('')
                                setEventDateTo('')
                            }}
                            className="min-h-[36px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 shrink-0"
                        >
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* ── CALENDAR VIEW ── */}
            {viewMode === 'calendar' && (
                <div className="fc-theme-scout">
                    <EventCalendar
                        events={filteredEvents}
                        onEventClick={(id) => handleOpenEvent(id)}
                    />
                </div>
            )}

            {/* Events Grid (Upcoming first nearest->latest, visually split from Past Events) */}
            {viewMode === 'grid' && (
                filteredEvents.length === 0 ? (
                    <div className="p-10 bg-white border border-slate-200 rounded-2xl text-center text-slate-400 text-sm">
                        {events.length === 0
                            ? 'No events or camps logged yet. Click + Event above to start!'
                            : 'No events match your search or date filter.'}
                    </div>
                ) : (() => {
                    const renderEventCard = (ev: EventItem) => {
                            const troopName = troops.find((t: Troop) => t.id === ev.troop_id)?.name
                            const leaderStaff = (ev.event_staff || []).find((s: EventStaff) => s.event_role === 'ka2ed_mouskhayyam')?.profiles?.full_name
                            const startDateStr = formatDateDisplay(ev.start_time)
                            const totalParticipants = (ev.event_participants || []).length
                            const presentCount = (ev.event_participants || []).filter((p: EventParticipant) => p.attendance_status === 'present').length
                            const isGroupEventEditor = hasPermission(allUserRoles, 'manageEvents')
                            const isEventLeader = (ev.event_staff || []).some(
                                (s: EventStaff) =>
                                    s.profile_id === userProfileId &&
                                    (s.event_role === 'ka2ed_mouskhayyam' || s.event_role === 'mousa3ed_ka2ed_mouskhayyam')
                            )
                            const canEditThisEvent = isGroupEventEditor || isEventLeader
                            const isThisOpening = openingEventId === ev.id
                            const isAnyOpening = Boolean(openingEventId)
                            const activeSwipeX = swipeState?.id === ev.id ? swipeState.offsetX : 0

                            return (
                                <div key={ev.id} className="relative overflow-hidden rounded-2xl">
                                    {/* Gmail-style Red Delete Backdrop revealed on left swipe */}
                                    {canEditThisEvent && (
                                        <div className="absolute inset-0 bg-rose-600 text-white flex items-center justify-end px-6 rounded-2xl pointer-events-none">
                                            <div className="flex flex-col items-center gap-1">
                                                <Trash2 className="h-5 w-5" />
                                                <span className="text-[11px] font-black uppercase tracking-wider">Delete</span>
                                            </div>
                                        </div>
                                    )}

                                    <div
                                        onTouchStart={(e) => {
                                            if (!canEditThisEvent || isAnyOpening) return
                                            const t = e.touches[0]
                                            setSwipeState({ id: ev.id, startX: t.clientX, startY: t.clientY, offsetX: 0 })
                                        }}
                                        onTouchMove={(e) => {
                                            if (!swipeState || swipeState.id !== ev.id) return
                                            const t = e.touches[0]
                                            const dx = t.clientX - swipeState.startX
                                            const dy = t.clientY - swipeState.startY
                                            const locked = swipeState.locked || (Math.abs(dx) > 10 || Math.abs(dy) > 10 ? (Math.abs(dx) > Math.abs(dy) ? 'h' : 'v') : undefined)
                                            if (locked === 'v') {
                                                setSwipeState(null)
                                                return
                                            }
                                            if (locked === 'h') {
                                                const clamped = Math.max(-120, Math.min(0, dx))
                                                setSwipeState({ ...swipeState, offsetX: clamped, locked: 'h' })
                                            }
                                        }}
                                        onTouchEnd={() => {
                                            if (!swipeState || swipeState.id !== ev.id) return
                                            const triggered = swipeState.offsetX <= -75
                                            setSwipeState(null)
                                            if (triggered) {
                                                setDeleteConfirmEvent(ev)
                                            }
                                        }}
                                        onClick={() => {
                                            if (Math.abs(activeSwipeX) > 8) return
                                            handleOpenEvent(ev.id)
                                        }}
                                        style={{
                                            transform: activeSwipeX ? `translateX(${activeSwipeX}px)` : undefined,
                                            transition: swipeState?.id === ev.id ? 'none' : 'transform 180ms ease-out',
                                        }}
                                        className={`relative z-10 bg-white border rounded-2xl p-4 sm:p-6 shadow-sm transition-all flex flex-col justify-between h-full ${
                                            isThisOpening
                                                ? 'border-teal-600 ring-2 ring-teal-500/20 shadow-md cursor-wait'
                                                : isAnyOpening
                                                ? 'border-slate-200 opacity-50 pointer-events-none'
                                                : 'border-slate-200 hover:border-teal-500 hover:shadow-md cursor-pointer'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between gap-2 mb-3">
                                                <div className="flex items-center gap-1.5">
                                                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${ev.scope === 'group' ? 'bg-teal-100 text-teal-800' : 'bg-amber-100 text-amber-800'
                                                        }`}>
                                                        {ev.scope === 'group' ? 'Group Event' : `Unit: ${troopName || 'Troop'}`}
                                                    </span>
                                                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                                                        {ev.event_type}
                                                    </span>
                                                </div>
                                                {canEditThisEvent && (
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); openEditModal(ev) }}
                                                            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-teal-800 transition-colors rounded-lg hover:bg-slate-100"
                                                            title="Edit Event Details"
                                                        >
                                                            <Edit className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); setDeleteConfirmEvent(ev) }}
                                                            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-rose-600 transition-colors rounded-lg hover:bg-rose-50"
                                                            title="Delete Event"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                            <h3 className="text-lg font-bold text-slate-900 mb-2">{ev.title}</h3>
                                            {ev.description && <p className="text-xs text-slate-500 line-clamp-2 mb-4">{ev.description}</p>}

                                            <div className="space-y-1.5 text-xs text-slate-600 mb-4">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="h-3.5 w-3.5 text-teal-700" />
                                                    <span>{startDateStr}</span>
                                                </div>
                                                {ev.location && (
                                                    <div className="flex items-center gap-2">
                                                        <MapPin className="h-3.5 w-3.5 text-teal-700" />
                                                        <span>{ev.location}</span>
                                                    </div>
                                                )}
                                                {leaderStaff && (
                                                    <div className="flex items-center gap-2">
                                                        <Users className="h-3.5 w-3.5 text-teal-700" />
                                                        <span>{ev.event_type === 'camp' ? 'Ka2ed Moukhayyam' : 'Ka2ed Nachat'}: <strong>{leaderStaff}</strong></span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div>
                                            {isThisOpening && (
                                                <div className="mb-3 py-2 px-3 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center gap-2 text-xs font-bold text-teal-800 animate-pulse">
                                                    <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
                                                    <span>Opening Event Workspace…</span>
                                                </div>
                                            )}
                                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                                                <span className="text-slate-500">Scouts: <strong>{presentCount}/{totalParticipants}</strong></span>
                                                <span className="font-bold text-teal-700">Fee: ${ev.participant_fee}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )
                    }

                    return (
                        <div className="space-y-6">
                            {upcomingEvents.length > 0 && (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between px-1">
                                        <h2 className="text-xs font-black uppercase tracking-wider text-teal-900 flex items-center gap-2">
                                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                            <span>Upcoming Events ({upcomingEvents.length})</span>
                                        </h2>
                                        <span className="text-[11px] font-semibold text-slate-400">Nearest → Latest</span>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                                        {upcomingEvents.map(renderEventCard)}
                                    </div>
                                </div>
                            )}

                            {upcomingEvents.length > 0 && pastEvents.length > 0 && (
                                <div className="relative py-1">
                                    <div className="absolute inset-0 flex items-center" aria-hidden="true">
                                        <div className="w-full border-t border-slate-200" />
                                    </div>
                                    <div className="relative flex justify-center">
                                        <span className="bg-slate-50 px-3 text-[11px] font-black uppercase tracking-wider text-slate-400">
                                            Past Events
                                        </span>
                                    </div>
                                </div>
                            )}

                            {pastEvents.length > 0 && (
                                <div className="space-y-3 opacity-90">
                                    {upcomingEvents.length === 0 && (
                                        <div className="flex items-center justify-between px-1">
                                            <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
                                                Past Events ({pastEvents.length})
                                            </h2>
                                        </div>
                                    )}
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                                        {pastEvents.map(renderEventCard)}
                                    </div>
                                </div>
                            )}
                        </div>
                    )
                })()
            )}

            {/* ── CONFIRM DELETE EVENT MODAL (GMAIL-STYLE POPUP) ── */}
            {deleteConfirmEvent && (
                <div data-modal="true" className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] space-y-4 shadow-2xl border border-slate-200">
                        <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto -mt-1 sm:hidden" />
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                                <Trash2 className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-base font-black text-slate-900">Delete Event?</h3>
                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                    Are you sure you want to delete <strong>&ldquo;{deleteConfirmEvent.title}&rdquo;</strong>? This will remove it from the events list and calendar.
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2.5 pt-2">
                            <button
                                type="button"
                                disabled={isDeletingEvent}
                                onClick={() => setDeleteConfirmEvent(null)}
                                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-50 active:scale-95 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isDeletingEvent}
                                onClick={handleDeleteEvent}
                                className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
                            >
                                {isDeletingEvent && <Loader2 className="h-4 w-4 animate-spin" />}
                                <span>{isDeletingEvent ? 'Deleting…' : 'Delete Event'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── CREATE EVENT MODAL (Mobile Bottom Sheet / Desktop Dialog) ── */}
            {isCreateModalOpen && (
                <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
                    <div className="bg-white max-sm:rounded-t-3xl max-sm:rounded-b-none sm:rounded-2xl max-w-xl w-full p-4 sm:p-6 pb-[max(env(safe-area-inset-bottom),1.75rem)] sm:pb-6 space-y-4 shadow-2xl max-h-[90vh] sm:max-h-[88vh] overflow-y-auto my-0 sm:my-auto animate-in fade-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200">
                        <div className="sm:hidden w-12 h-1 bg-slate-300 rounded-full mx-auto -mt-1 mb-2" />
                        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                            <h3 className="text-lg font-bold text-slate-900">Create New Event / Camp</h3>
                            <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateEvent} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700">Event Title</label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    required
                                    placeholder="e.g. Annual Summer Camp 2026"
                                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700">Event Type</label>
                                    <select
                                        value={eventType}
                                        onChange={(e) => setEventType(e.target.value)}
                                        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                    >
                                        <option value="camp">Camp (مخيم)</option>
                                        <option value="2eddes">2eddes / Mass (قدّاس)</option>
                                        <option value="meeting">Meeting (اجتماع)</option>
                                        <option value="hike">Hike / Excursion (مسيرة / رحلة)</option>
                                        <option value="activity">Activity / Special Event (نشاط)</option>
                                        <option value="ceremony">Ceremony / Promise (احتفال / وعد)</option>
                                        <option value="training">Training (تدريب)</option>
                                        <option value="service">Service / Khedme (خدمة عامة)</option>
                                        <option value="outing">Outing (خرجة / نزهة)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700">Scope</label>
                                    <select
                                        value={scope}
                                        onChange={(e) => setScope(e.target.value)}
                                        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                    >
                                        <option value="group">Full Group Event</option>
                                        <option value="troop">Troop / Unit Event</option>
                                    </select>
                                </div>
                            </div>

                            {scope === 'troop' && (
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-bold text-slate-700">
                                        Target Units / Troops ({targetTroopIds.length} selected) *
                                    </label>
                                    <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                                        {troops.map((t) => {
                                            const selected = targetTroopIds.includes(t.id)
                                            return (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => toggleTargetTroop(t.id)}
                                                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                                                        selected
                                                            ? 'bg-teal-800 text-white border-teal-800 shadow-2xs'
                                                            : 'bg-white text-slate-700 border-slate-200 hover:border-teal-400'
                                                    }`}
                                                >
                                                    {selected ? `✓ ${t.name}` : t.name}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}

                            <div className="space-y-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Starts *
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <input
                                            type="date"
                                            value={startTime.slice(0, 10)}
                                            onChange={(e) => handleStartDateChange(e.target.value)}
                                            required
                                            className="w-full h-11 px-3 text-base sm:text-sm font-bold rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none"
                                        />
                                        <input
                                            type="time"
                                            value={startTime.slice(11, 16) || '15:00'}
                                            onChange={(e) => handleStartTimeChange(e.target.value)}
                                            required
                                            className="w-full h-11 px-3 text-base sm:text-sm font-bold rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* 1-Tap Duration Quick Chips */}
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">Duration:</span>
                                    {[
                                        { label: '+2h', opts: { hours: 2 } },
                                        { label: '+3h', opts: { hours: 3 } },
                                        { label: '+5h', opts: { hours: 5 } },
                                        { label: '2 Days', opts: { days: 1 } },
                                        { label: '3 Days', opts: { days: 2 } },
                                    ].map((p) => (
                                        <button
                                            key={p.label}
                                            type="button"
                                            onClick={() => applyDurationPreset(p.opts)}
                                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white hover:bg-teal-50 border border-slate-200 text-xs font-bold text-teal-900 shrink-0 active:scale-95 transition-all"
                                        >
                                            {p.label}
                                        </button>
                                    ))}
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Ends *
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <input
                                            type="date"
                                            value={endTime.slice(0, 10)}
                                            min={startTime.slice(0, 10) || undefined}
                                            onChange={(e) => {
                                                setEndTimeTouched(true)
                                                const curT = endTime.slice(11, 16) || '17:00'
                                                setEndTime(e.target.value ? `${e.target.value}T${curT}` : '')
                                            }}
                                            required
                                            className="w-full h-11 px-3 text-base sm:text-sm font-bold rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none"
                                        />
                                        <input
                                            type="time"
                                            value={endTime.slice(11, 16) || '17:00'}
                                            onChange={(e) => {
                                                setEndTimeTouched(true)
                                                const curD = endTime.slice(0, 10) || startTime.slice(0, 10) || new Date().toLocaleDateString('en-CA')
                                                setEndTime(`${curD}T${e.target.value}`)
                                            }}
                                            required
                                            className="w-full h-11 px-3 text-base sm:text-sm font-bold rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Location</label>
                                    <input
                                        type="text"
                                        value={location}
                                        onChange={(e) => setLocation(e.target.value)}
                                        placeholder="e.g. Ehden Forest"
                                        className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-base sm:text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Participant Fee ($)</label>
                                    <input
                                        type="number"
                                        value={participantFee}
                                        onChange={(e) => setParticipantFee(e.target.value)}
                                        min="0"
                                        step="1"
                                        className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-base sm:text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                                💡 Event hierarchy &amp; youth duties can be assigned inside the event workspace after creation.
                            </p>

                            <div className="flex gap-3 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateModalOpen(false)}
                                    className="flex-1 py-2 border border-slate-300 rounded-xl text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="flex-1 py-2 bg-teal-700 hover:bg-teal-600 text-white rounded-xl text-xs font-bold shadow disabled:bg-slate-300 transition-colors flex items-center justify-center gap-1.5"
                                >
                                    {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                    <span>{loading ? 'Creating…' : 'Create Event'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── EDIT EVENT MODAL (Mobile Bottom Sheet / Desktop Dialog) ── */}
            {isEditModalOpen && (
                <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
                    <div className="bg-white max-sm:rounded-t-3xl max-sm:rounded-b-none sm:rounded-2xl max-w-xl w-full p-4 sm:p-6 pb-[max(env(safe-area-inset-bottom),1.75rem)] sm:pb-6 space-y-4 shadow-2xl max-h-[90vh] sm:max-h-[88vh] overflow-y-auto my-0 sm:my-auto animate-in fade-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200">
                        <div className="sm:hidden w-12 h-1 bg-slate-300 rounded-full mx-auto -mt-1 mb-2" />
                        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                            <h3 className="text-lg font-bold text-slate-900">Edit Event / Camp Details</h3>
                            <button onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveEditEvent} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700">Event Title</label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    required
                                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700">Description</label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    rows={2}
                                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700">Event Type</label>
                                    <select
                                        value={eventType}
                                        onChange={(e) => setEventType(e.target.value)}
                                        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                    >
                                        <option value="camp">⛺ Camp (مخيم)</option>
                                        <option value="2eddes">⛪ 2eddes / Mass (قدّاس)</option>
                                        <option value="meeting">📋 Meeting (اجتماع)</option>
                                        <option value="hike">🥾 Hike (نشاط خلاء / مسير)</option>
                                        <option value="activity">🎯 General Activity (نشاط)</option>
                                        <option value="ceremony">⚜️ Ceremony / Promise (احتفال / وعد)</option>
                                        <option value="training">🏅 Training Course (دراسة)</option>
                                        <option value="service">🤝 Service / Khedme (خدمة عامة)</option>
                                        <option value="outing">🌲 Outing (خرجة / نزهة)</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700">Scope</label>
                                    <select
                                        value={scope}
                                        onChange={(e) => setScope(e.target.value)}
                                        className="mt-1 block w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-base sm:text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                    >
                                        <option value="group">Full Group Event (لكل الفوج)</option>
                                        <option value="troop">Troop / Unit Event (نشاط فرقة)</option>
                                    </select>
                                </div>
                            </div>

                            {scope === 'troop' && (
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-bold text-slate-700">
                                        Target Units / Troops ({targetTroopIds.length} selected) *
                                    </label>
                                    <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                                        {troops.map((t) => {
                                            const selected = targetTroopIds.includes(t.id)
                                            return (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => toggleTargetTroop(t.id)}
                                                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                                                        selected
                                                            ? 'bg-teal-800 text-white border-teal-800 shadow-2xs'
                                                            : 'bg-white text-slate-700 border-slate-200 hover:border-teal-400'
                                                    }`}
                                                >
                                                    {selected ? `✓ ${t.name}` : t.name}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}

                            <div className="space-y-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Starts *
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <input
                                            type="date"
                                            value={startTime.slice(0, 10)}
                                            onChange={(e) => handleStartDateChange(e.target.value)}
                                            required
                                            className="w-full h-11 px-3 text-base sm:text-sm font-bold rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none"
                                        />
                                        <input
                                            type="time"
                                            value={startTime.slice(11, 16) || '15:00'}
                                            onChange={(e) => handleStartTimeChange(e.target.value)}
                                            required
                                            className="w-full h-11 px-3 text-base sm:text-sm font-bold rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* 1-Tap Duration Quick Chips */}
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">Duration:</span>
                                    {[
                                        { label: '+2h', opts: { hours: 2 } },
                                        { label: '+3h', opts: { hours: 3 } },
                                        { label: '+5h', opts: { hours: 5 } },
                                        { label: '2 Days', opts: { days: 1 } },
                                        { label: '3 Days', opts: { days: 2 } },
                                    ].map((p) => (
                                        <button
                                            key={p.label}
                                            type="button"
                                            onClick={() => applyDurationPreset(p.opts)}
                                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white hover:bg-teal-50 border border-slate-200 text-xs font-bold text-teal-900 shrink-0 active:scale-95 transition-all"
                                        >
                                            {p.label}
                                        </button>
                                    ))}
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Ends *
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <input
                                            type="date"
                                            value={endTime.slice(0, 10)}
                                            min={startTime.slice(0, 10) || undefined}
                                            onChange={(e) => {
                                                setEndTimeTouched(true)
                                                const curT = endTime.slice(11, 16) || '17:00'
                                                setEndTime(e.target.value ? `${e.target.value}T${curT}` : '')
                                            }}
                                            required
                                            className="w-full h-11 px-3 text-base sm:text-sm font-bold rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none"
                                        />
                                        <input
                                            type="time"
                                            value={endTime.slice(11, 16) || '17:00'}
                                            onChange={(e) => {
                                                setEndTimeTouched(true)
                                                const curD = endTime.slice(0, 10) || startTime.slice(0, 10) || new Date().toLocaleDateString('en-CA')
                                                setEndTime(`${curD}T${e.target.value}`)
                                            }}
                                            required
                                            className="w-full h-11 px-3 text-base sm:text-sm font-bold rounded-xl border border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700">Location</label>
                                    <input
                                        type="text"
                                        value={location}
                                        onChange={(e) => setLocation(e.target.value)}
                                        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700">Participant Fee ($)</label>
                                    <input
                                        type="number"
                                        value={participantFee}
                                        onChange={(e) => setParticipantFee(e.target.value)}
                                        min="0"
                                        step="1"
                                        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="flex-1 py-2 border border-slate-300 rounded-xl text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="flex-1 py-2 bg-teal-700 hover:bg-teal-600 text-white rounded-xl text-xs font-bold shadow disabled:bg-slate-300 transition-colors flex items-center justify-center gap-1.5"
                                >
                                    {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                    <span>{loading ? 'Saving Changes…' : 'Save Changes'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── PHONE CALENDAR LIVE SYNC MODAL (Mobile Bottom Sheet / Desktop Dialog) ── */}
            {isSyncModalOpen && (
                <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
                    <div className="bg-white max-sm:rounded-t-3xl max-sm:rounded-b-none sm:rounded-2xl max-w-lg w-full p-5 sm:p-6 pb-[max(env(safe-area-inset-bottom),1.75rem)] sm:pb-6 space-y-4 shadow-2xl my-0 sm:my-auto animate-in fade-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200">
                        <div className="sm:hidden w-12 h-1 bg-slate-300 rounded-full mx-auto -mt-1 mb-2" />
                        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                                <Smartphone className="h-5 w-5 text-teal-800" />
                                <h3 className="text-lg font-bold text-slate-900">Phone Calendar Live Sync</h3>
                            </div>
                            <button onClick={() => setIsSyncModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="space-y-4 text-xs text-slate-600">
                            <p className="font-semibold text-slate-800">
                                Subscribe to your Scout Group's Live iCal Feed on your mobile phone (iPhone / Android) or Mac/PC. All camps, hikes, and meetings will automatically appear and update live in your native phone calendar app!
                            </p>

                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                                <span className="font-bold text-amber-900 block text-xs">📱 1-Click Mobile Subscription Link:</span>
                                <a
                                    href={getWebcalFeedUrl()}
                                    className="inline-flex items-center gap-2 bg-amber-800 hover:bg-amber-700 text-white font-bold px-4 py-2 rounded-lg text-xs shadow transition-colors w-full justify-center"
                                >
                                    <Smartphone className="h-4 w-4" />
                                    Subscribe on iPhone / Mac (Apple Calendar)
                                </a>
                            </div>

                            <div className="space-y-2">
                                <span className="font-bold text-slate-800 block">🔗 Or Copy iCal Subscription Feed URL (Google Calendar / Outlook):</span>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        readOnly
                                        value={getICalFeedUrl()}
                                        className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-800 focus:outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            navigator.clipboard.writeText(getICalFeedUrl())
                                            setCopiedFeed(true)
                                            setTimeout(() => setCopiedFeed(false), 3000)
                                        }}
                                        className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 transition-colors shrink-0"
                                    >
                                        {copiedFeed ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                                        {copiedFeed ? 'Copied!' : 'Copy Link'}
                                    </button>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                                <p>• <strong>iPhone / iPad:</strong> Tap the button above to auto-add to Apple Calendar.</p>
                                <p>• <strong>Google Calendar:</strong> Go to Google Calendar &gt; Add Calendar &gt; &quot;From URL&quot; &gt; paste copied feed URL.</p>
                            </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex justify-end">
                            <button
                                onClick={() => setIsSyncModalOpen(false)}
                                className="bg-teal-800 hover:bg-teal-700 text-white font-bold px-4 py-2 rounded-xl text-xs shadow"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <YearlyEventsReportModal
                isOpen={isYearlyReportOpen}
                onClose={() => setIsYearlyReportOpen(false)}
                events={events}
                groupName={groupName}
            />
        </DashboardShell>
    )
}
