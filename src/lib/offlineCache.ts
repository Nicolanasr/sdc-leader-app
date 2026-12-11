export interface OfflineMember {
  id: string
  first_name: string
  last_name: string
  current_rank?: string | null
  patrol_role?: string | null
  blood_type?: string | null
  medical_info?: string | null
  emergency_contact_name?: string | null
  emergency_contact_relation?: string | null
  emergency_contact_phone?: string | null
  father_phone?: string | null
  mother_phone?: string | null
}

export interface OfflineEvent {
  id: string
  title: string
  event_type?: string | null
  location?: string | null
  start_time: string
  end_time?: string | null
}

export interface OfflinePantryItem {
  id: string
  name: string
  category?: string | null
  quantity_available?: number | null
  unit?: string | null
  expiry_date?: string | null
}

export interface OfflineEquipmentItem {
  id: string
  name: string
  category?: string | null
  location_stored?: string | null
  quantity_total?: number | null
  quantity_available?: number | null
}

export interface OfflineLibraryItem {
  id: string
  title: string
  category?: string | null
  description?: string | null
  file_url?: string | null
  youtube_url?: string | null
}

export interface OfflineSnapshot {
  syncedAt: string
  groupName?: string
  members: OfflineMember[]
  events: OfflineEvent[]
  pantry: OfflinePantryItem[]
  equipment: OfflineEquipmentItem[]
  library: OfflineLibraryItem[]
}

const STORAGE_KEY = 'sdc_offline_snapshot_v1'
const SYNC_INTERVAL_MS = 10 * 60 * 1000

export function readOfflineSnapshot(): OfflineSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as OfflineSnapshot
  } catch {
    return null
  }
}

export function writeOfflineSnapshot(snapshot: OfflineSnapshot): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    // Ignore storage quota errors
  }
}

export async function syncOfflineSnapshot(force = false): Promise<OfflineSnapshot | null> {
  if (typeof window === 'undefined' || !navigator.onLine) return null

  if (!force) {
    const existing = readOfflineSnapshot()
    if (existing?.syncedAt) {
      const age = Date.now() - new Date(existing.syncedAt).getTime()
      if (age < SYNC_INTERVAL_MS) return existing
    }
  }

  try {
    const res = await fetch('/api/group/offline-snapshot', { cache: 'no-store' })
    if (!res.ok) return null
    const data = (await res.json()) as OfflineSnapshot
    if (data?.syncedAt) {
      writeOfflineSnapshot(data)
      // Pre-warm key routes so PWA Service Worker caches their shells when online
      const warmUrls = ['/offline', '/group/dashboard', '/group/dashboard/events', '/group/dashboard/library']
      warmUrls.forEach((url) => {
        fetch(url, { credentials: 'same-origin' }).catch(() => {})
      })
      return data
    }
    return null
  } catch {
    return null
  }
}
