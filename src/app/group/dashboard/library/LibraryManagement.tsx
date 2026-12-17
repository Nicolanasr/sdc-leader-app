'use client'

import { useState, useMemo, useRef } from 'react'
import DashboardShell from '../DashboardShell'
import {
  BookOpen,
  Music,
  GraduationCap,
  Scroll,
  Palette,
  MapPin,
  ShieldAlert,
  FolderArchive,
  Search,
  Upload,
  Play,
  Pause,
  ExternalLink,
  Trash2,
  Plus,
  X,
  FileText,
  Video,
  Headphones,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Pencil,
  Link2,
  Calendar,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  List,
  ChevronLeft,
  Eye,
  Sparkles,
  Loader2,
} from 'lucide-react'
import Link from 'next/link'
import { matchesLebaneseSearch } from '@/utils/arabicSearch'

export interface EventMediaItem {
  id: string
  title: string
  file_url: string
  created_at: string
  uploaded_by?: string | null
  profiles?: { full_name?: string } | null
  events: {
    id: string
    title: string
    event_type: string
    start_date: string
    target_troop_ids?: string[] | null
  }
}

export interface ArchiveItem {
  id: string
  group_id: string
  title: string
  description?: string | null
  category: string
  branch_scope: string
  media_type: string
  file_url?: string | null
  drive_file_id?: string | null
  youtube_url?: string | null
  lyrics_text?: string | null
  chords_text?: string | null
  author_composer?: string | null
  tags: string[]
  document_year?: number | null
  folder_name?: string | null
  event_id?: string | null
  searchable_text?: string | null
  file_size_bytes?: number | null
  mime_type?: string | null
  uploaded_by?: string | null
  profiles?: { full_name?: string } | null
  created_at: string
}

interface Troop {
  id: string
  name: string
  unit_type?: string
}

interface Props {
  groupId: string
  groupName: string
  currentRole: string
  roles?: string[]
  userName: string
  userId: string
  canManage: boolean
  troops: Troop[]
  initialItems: ArchiveItem[]
  initialEventMedia?: EventMediaItem[]
  eventsList?: { id: string; title: string; start_time?: string }[]
}

const CATEGORIES = [
  { id: 'all', label: 'All', icon: FolderArchive },
  { id: 'books_manuals', label: 'Books', icon: BookOpen },
  { id: 'training_materials', label: 'Training', icon: GraduationCap },
  { id: 'songs_chansonnier', label: 'Songbook', icon: Music },
  { id: 'ceremonials_prayers', label: 'Ceremonials', icon: Scroll },
  { id: 'brand_assets', label: 'Logos', icon: Palette },
  { id: 'maps_blueprints', label: 'Blueprints', icon: MapPin },
  { id: 'safety_protocols', label: 'Safety', icon: ShieldAlert },
  { id: 'admin_archives', label: 'Archives', icon: FolderArchive },
]

function detectMediaKind(title: string, url: string): 'photo' | 'video' | 'doc' | 'link' {
  const s = `${title} ${url}`.toLowerCase()
  if (/\.(jpg|jpeg|png|webp|heic|gif)(\?|$)|photo|image/.test(s)) return 'photo'
  if (/\.(mp4|mov|webm)(\?|$)|youtube\.com|youtu\.be|video/.test(s)) return 'video'
  if (/\.(pdf|docx?|xlsx?|pptx?|csv)(\?|$)/.test(s)) return 'doc'
  return 'link'
}

function inferArchiveMetadataFromFilename(fileName: string) {
  const baseName = fileName.replace(/\.[^.]+$/, '').replace(/\s+/g, ' ').trim()
  const lower = fileName.toLowerCase()

  // Extract 4-digit year first (e.g. 2026), else dd-mm-yy at end (e.g. 26-10-26 -> 2026)
  let year = new Date().getFullYear().toString()
  const fourDigit = baseName.match(/\b(20\d{2}|19\d{2})\b/)
  if (fourDigit) {
    year = fourDigit[1]
  } else {
    const shortDate = baseName.match(/\b\d{1,2}[-./]\d{1,2}[-./](\d{2})\b/)
    if (shortDate) year = `20${shortDate[1]}`
  }

  let category = 'admin_archives'
  let folder = 'تعاميم ومراسلات'
  const tags: string[] = []

  if (/\.(mp3|m4a|wav)$/i.test(lower) || /نشيد|ترنيمة|song|chanson|kashaff/.test(lower)) {
    category = 'songs_chansonnier'
    folder = 'أناشيد وأغاني'
    tags.push('نشيد', 'nachid')
  } else if (/مراسيم|وعد|يمين|تلقيب/.test(baseName) && !/دراسة|شروط|m\.a/i.test(baseName)) {
    category = 'ceremonials_prayers'
    folder = 'مراسيم وصلوات'
    tags.push('مراسيم', 'marasim')
  } else if (/دراسة|شروط|درجة|m\.a/i.test(baseName)) {
    category = 'training_materials'
    folder = 'دراسات وتدريب'
    tags.push('دراسة', 'تدريب')
  } else if (/تعميم|بروتوكول/.test(baseName)) {
    category = 'admin_archives'
    folder = 'تعاميم ادارية'
    tags.push('تعميم', 'ta3mim')
  } else if (/مقررات|هيئة/.test(baseName)) {
    category = 'admin_archives'
    folder = 'مقررات الهيئة الادارية'
    tags.push('مقررات', 'هيئة ادارية')
  } else if (/دعوة|invitation|الغاء/.test(lower)) {
    category = 'admin_archives'
    folder = 'دعوات واعلانات'
    tags.push('دعوة', 'da3we')
  }

  return { title: baseName, year, category, folder, tags: tags.join(', ') }
}

export default function LibraryManagement({
  groupName,
  currentRole,
  roles,
  userName,
  canManage,
  troops = [],
  initialItems,
  initialEventMedia = [],
  eventsList = [],
}: Props) {
  const [archiveView, setArchiveView] = useState<'browse' | 'library' | 'events'>('browse')
  const [itemsList, setItemsList] = useState<ArchiveItem[]>(initialItems)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [selectedBranch, setSelectedBranch] = useState<string>('all')
  const [selectedYear, setSelectedYear] = useState<string>('all')
  const [selectedFolder, setSelectedFolder] = useState<string>('all')
  const [selectedTag, setSelectedTag] = useState<string>('all')
  const [libraryViewMode, setLibraryViewMode] = useState<'list' | 'grid'>('list')
  const [showAllLibraryFiles, setShowAllLibraryFiles] = useState(false)
  const [searchQuery, setSearchQuery] = useState<string>('')

  // Event Media Archive facet filters
  const [eventSearch, setEventSearch] = useState<string>('')
  const [eventYearFilter, setEventYearFilter] = useState<string>('all')
  const [eventTroopFilter, setEventTroopFilter] = useState<string>('all')
  const [eventMediaKindFilter, setEventMediaKindFilter] = useState<'all' | 'photo' | 'video' | 'doc' | 'link'>('all')

  const eventYears = useMemo(() => {
    const yrs = new Set<string>()
    for (const m of initialEventMedia) {
      const y = (m.events?.start_date || m.created_at || '').slice(0, 4)
      if (/^\d{4}$/.test(y)) yrs.add(y)
    }
    return Array.from(yrs).sort((a, b) => b.localeCompare(a))
  }, [initialEventMedia])

  const groupedEventMedia = useMemo(() => {
    const q = eventSearch.trim().toLowerCase()
    const filtered = initialEventMedia.filter((m) => {
      const year = (m.events?.start_date || m.created_at || '').slice(0, 4)
      if (eventYearFilter !== 'all' && year !== eventYearFilter) return false
      if (eventTroopFilter !== 'all') {
        const tids = m.events?.target_troop_ids || []
        if (!tids.includes(eventTroopFilter)) return false
      }
      if (eventMediaKindFilter !== 'all' && detectMediaKind(m.title, m.file_url) !== eventMediaKindFilter) {
        return false
      }
      if (q) {
        const hay = `${m.title} ${m.events?.title || ''} ${m.events?.event_type || ''} ${m.profiles?.full_name || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    // Group: Year -> Event ID -> { event, items }
    const byYear = new Map<string, Map<string, { event: EventMediaItem['events']; items: EventMediaItem[] }>>()
    for (const item of filtered) {
      const year = (item.events?.start_date || item.created_at || '').slice(0, 4) || 'Other'
      if (!byYear.has(year)) byYear.set(year, new Map())
      const eventsMap = byYear.get(year)!
      const evId = item.events?.id || 'unknown'
      if (!eventsMap.has(evId)) eventsMap.set(evId, { event: item.events, items: [] })
      eventsMap.get(evId)!.items.push(item)
    }

    return Array.from(byYear.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([year, evMap]) => ({
        year,
        events: Array.from(evMap.values()).sort((a, b) =>
          (b.event?.start_date || '').localeCompare(a.event?.start_date || '')
        ),
      }))
  }, [initialEventMedia, eventSearch, eventYearFilter, eventTroopFilter, eventMediaKindFilter])

  const branchOptions = useMemo(() => {
    return [
      { id: 'all', label: 'All Units (عام للفوج)' },
      ...troops.map((t) => ({ id: t.name, label: t.name })),
    ]
  }, [troops])

  // Upload modal states
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [isIosShareGuideOpen, setIsIosShareGuideOpen] = useState(false)
  const [uploadType, setUploadType] = useState<'file' | 'url'>('file')
  const [formTitle, setFormTitle] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formCategory, setFormCategory] = useState('books_manuals')
  const [formBranch, setFormBranch] = useState('all')
  const [formAuthor, setFormAuthor] = useState('')
  const [formYoutubeUrl, setFormYoutubeUrl] = useState('')
  const [formLyrics, setFormLyrics] = useState('')
  const [formChords, setFormChords] = useState('')
  const [formTags, setFormTags] = useState('')
  const [formYear, setFormYear] = useState(new Date().getFullYear().toString())
  const [formFolder, setFormFolder] = useState('')
  const [formLinkedEventId, setFormLinkedEventId] = useState('')
  const [formSearchableText, setFormSearchableText] = useState('')
  const [isCreatingFolder, setIsCreatingFolder] = useState(false)
  const [tagSearchInput, setTagSearchInput] = useState('')
  const [isTagsDropdownOpen, setIsTagsDropdownOpen] = useState(false)
  const [formFile, setFormFile] = useState<File | null>(null)
  const [formFiles, setFormFiles] = useState<File[]>([])
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)
  const [uploadPercent, setUploadPercent] = useState<number | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Edit modal states
  const [editingItem, setEditingItem] = useState<ArchiveItem | null>(null)

  // Status message
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  // Song Lyrics / Details Drawer Modal
  const [viewingSong, setViewingSong] = useState<ArchiveItem | null>(null)
  const [previewItem, setPreviewItem] = useState<ArchiveItem | null>(null)
  const [lyricsTab, setLyricsTab] = useState<'lyrics' | 'chords'>('lyrics')
  const [copiedLyrics, setCopiedLyrics] = useState(false)

  // In-App Audio Player state
  const [playingSong, setPlayingSong] = useState<ArchiveItem | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  // Available Years & Folders in Library
  const libraryYears = useMemo(() => {
    const yrs = new Set<string>()
    for (const item of itemsList) {
      const yr = item.document_year ? String(item.document_year) : (item.created_at || '').slice(0, 4)
      if (/^\d{4}$/.test(yr)) yrs.add(yr)
    }
    return Array.from(yrs).sort((a, b) => b.localeCompare(a))
  }, [itemsList])

  const libraryFolders = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of itemsList) {
      if (selectedYear !== 'all') {
        const yr = item.document_year ? String(item.document_year) : (item.created_at || '').slice(0, 4)
        if (yr !== selectedYear) continue
      }
      const folder = item.folder_name?.trim()
      if (folder) counts.set(folder, (counts.get(folder) || 0) + 1)
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [itemsList, selectedYear])

  const allExistingFolders = useMemo(() => {
    const set = new Set<string>([
      'تعاميم ادارية',
      'دعوات واعلانات',
      'مقررات الهيئة الادارية',
      'دراسات وتدريب',
      'مراسيم وصلوات',
      'أناشيد وأغاني',
    ])
    for (const item of itemsList) {
      if (item.folder_name?.trim()) set.add(item.folder_name.trim())
    }
    if (formFolder.trim()) set.add(formFolder.trim())
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [itemsList, formFolder])

  const allExistingTags = useMemo(() => {
    const set = new Set<string>()
    for (const item of itemsList) {
      for (const t of item.tags || []) {
        if (t?.trim()) set.add(t.trim())
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [itemsList])

  const selectedTagsList = useMemo(
    () =>
      formTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    [formTags]
  )

  const toggleFormTag = (tag: string) => {
    const exists = selectedTagsList.some((t) => t.toLowerCase() === tag.toLowerCase())
    const next = exists
      ? selectedTagsList.filter((t) => t.toLowerCase() !== tag.toLowerCase())
      : [...selectedTagsList, tag]
    setFormTags(next.join(', '))
  }

  const addNewFormTag = (raw: string) => {
    const clean = raw.trim()
    if (!clean) return
    if (!selectedTagsList.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setFormTags([...selectedTagsList, clean].join(', '))
    }
    setTagSearchInput('')
  }

  const renderFolderPicker = () => (
    <div>
      <label className="block text-[11px] font-bold text-slate-700 mb-1">
        Folder
      </label>
      {isCreatingFolder ? (
        <div className="flex gap-1.5">
          <input
            type="text"
            placeholder="New folder name..."
            value={formFolder}
            onChange={(e) => setFormFolder(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-teal-500 focus:outline-none font-bold text-slate-900"
            autoFocus
          />
          <button
            type="button"
            onClick={() => setIsCreatingFolder(false)}
            className="px-2.5 py-2 text-[11px] font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0"
          >
            Done
          </button>
        </div>
      ) : (
        <select
          value={formFolder}
          onChange={(e) => {
            if (e.target.value === '__create_new__') {
              setFormFolder('')
              setIsCreatingFolder(true)
            } else {
              setFormFolder(e.target.value)
            }
          }}
          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-700 focus:outline-none focus:border-teal-700"
        >
          <option value="">-- No Folder --</option>
          {allExistingFolders.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
          <option value="__create_new__">+ Create New Folder...</option>
        </select>
      )}
    </div>
  )

  const renderTagsPicker = () => {
    const filteredTagOptions = allExistingTags.filter(
      (t) => !tagSearchInput.trim() || matchesLebaneseSearch(t, tagSearchInput)
    )
    const exactMatch = allExistingTags.some(
      (t) => t.toLowerCase() === tagSearchInput.trim().toLowerCase()
    )

    return (
      <div className="relative">
        <label className="block text-[11px] font-bold text-slate-700 mb-1">
          Tags (Select existing or add new)
        </label>

        {selectedTagsList.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-1.5">
            {selectedTagsList.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-teal-50 text-teal-900 border border-teal-200 text-[11px] font-bold"
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() => toggleFormTag(tag)}
                  className="text-teal-700 hover:text-rose-600"
                  aria-label={`Remove ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setIsTagsDropdownOpen((v) => !v)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-left font-bold text-slate-700 hover:border-teal-700 flex items-center justify-between"
        >
          <span className="truncate">
            {selectedTagsList.length > 0
              ? `${selectedTagsList.length} tag(s) selected — click to edit`
              : 'Select existing tags...'}
          </span>
          <span className="text-[10px] text-slate-400">{isTagsDropdownOpen ? '▲' : '▼'}</span>
        </button>

        {isTagsDropdownOpen && (
          <div className="mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg p-2 space-y-2">
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Filter tags or type a new tag..."
                value={tagSearchInput}
                onChange={(e) => setTagSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    if (tagSearchInput.trim()) addNewFormTag(tagSearchInput)
                  }
                }}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-teal-700"
              />
              {tagSearchInput.trim() && !exactMatch && (
                <button
                  type="button"
                  onClick={() => addNewFormTag(tagSearchInput)}
                  className="px-2.5 py-1.5 rounded-lg bg-teal-800 text-white text-[11px] font-bold shrink-0 hover:bg-teal-900"
                >
                  + Add
                </button>
              )}
            </div>

            <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 pt-1">
              {filteredTagOptions.length === 0 ? (
                <p className="text-[11px] text-slate-400 px-1 py-1">
                  No matching tags.{tagSearchInput.trim() ? ' Click "+ Add" to create it.' : ''}
                </p>
              ) : (
                filteredTagOptions.map((tag) => {
                  const isSelected = selectedTagsList.some(
                    (t) => t.toLowerCase() === tag.toLowerCase()
                  )
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleFormTag(tag)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        isSelected
                          ? 'bg-teal-800 text-white border-teal-800'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isSelected ? '✓ ' : ''}#{tag}
                    </button>
                  )
                })
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Filtered items
  const filteredItems = useMemo(() => {
    return itemsList.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false
      if (selectedBranch !== 'all' && item.branch_scope !== selectedBranch && item.branch_scope !== 'all') return false
      if (selectedYear !== 'all') {
        const yr = item.document_year ? String(item.document_year) : (item.created_at || '').slice(0, 4)
        if (yr !== selectedYear) return false
      }
      if (selectedFolder !== 'all' && (item.folder_name?.trim() || '') !== selectedFolder) return false
      if (selectedTag !== 'all' && !(item.tags || []).some((t) => t.toLowerCase() === selectedTag.toLowerCase())) return false
      if (searchQuery.trim()) {
        const yr = item.document_year ? String(item.document_year) : (item.created_at || '').slice(0, 4)
        const hay = `${item.title} ${item.description || ''} ${item.author_composer || ''} ${item.folder_name || ''} ${yr} ${item.tags.join(' ')} ${item.lyrics_text || ''} ${item.searchable_text || ''}`
        if (!matchesLebaneseSearch(hay, searchQuery)) return false
      }
      return true
    })
  }, [itemsList, selectedCategory, selectedBranch, selectedYear, selectedFolder, selectedTag, searchQuery])

  const topTags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of itemsList) {
      for (const t of item.tags || []) {
        const clean = t.trim()
        if (clean && !/^\d{4}$/.test(clean)) counts.set(clean, (counts.get(clean) || 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
  }, [itemsList])

  const showFolderBrowser =
    !showAllLibraryFiles &&
    !searchQuery.trim() &&
    selectedFolder === 'all' &&
    selectedCategory === 'all' &&
    selectedTag === 'all' &&
    selectedBranch === 'all' &&
    libraryFolders.length > 0

  // Handle Audio Playback
  const handleTogglePlaySong = (song: ArchiveItem) => {
    if (!song.file_url) return

    if (playingSong?.id === song.id) {
      if (isPlaying) {
        audioRef.current?.pause()
        setIsPlaying(false)
      } else {
        audioRef.current?.play()
        setIsPlaying(true)
      }
    } else {
      setPlayingSong(song)
      setIsPlaying(true)
      setCurrentTime(0)
      if (audioRef.current) {
        audioRef.current.src = song.file_url
        audioRef.current.play().catch((e) => console.warn('Audio playback notice:', e))
      }
    }
  }

  const handleAudioTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime)
      setDuration(audioRef.current.duration || 0)
    }
  }

  const handleAudioEnded = () => {
    setIsPlaying(false)
    setCurrentTime(0)
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value)
    setCurrentTime(time)
    if (audioRef.current) {
      audioRef.current.currentTime = time
    }
  }

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  const getPreviewEmbedUrl = (item: ArchiveItem): string | null => {
    if (item.youtube_url) {
      const yt = item.youtube_url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{6,})/)
      if (yt?.[1]) return `https://www.youtube.com/embed/${yt[1]}`
    }
    const driveId =
      item.drive_file_id ||
      item.file_url?.match(/\/file\/d\/([^/]+)/)?.[1] ||
      item.file_url?.match(/[?&]id=([^&]+)/)?.[1]
    if (driveId) {
      return `https://drive.google.com/file/d/${driveId}/preview`
    }
    return item.file_url || null
  }

  // Handle Copy Lyrics
  const handleCopyLyrics = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedLyrics(true)
    setTimeout(() => setCopiedLyrics(false), 2000)
  }

  const uploadFormDataWithProgress = (
    url: string,
    fd: FormData,
    onPercent: (pct: number) => void
  ): Promise<any> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', url)
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onPercent(Math.min(100, Math.round((ev.loaded / ev.total) * 100)))
        }
      }
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText || '{}')
          if (xhr.status >= 200 && xhr.status < 300 && !data.error) {
            onPercent(100)
            resolve(data)
          } else {
            reject(new Error(data.error || `Upload failed (${xhr.status})`))
          }
        } catch {
          reject(new Error(`Invalid server response (${xhr.status})`))
        }
      }
      xhr.onerror = () => reject(new Error('Network error during upload'))
      xhr.send(fd)
    })

  const renderUploadProgressBar = () => {
    if (!isSubmitting || uploadPercent === null) return null
    return (
      <div className="space-y-1.5 rounded-xl bg-teal-50/70 border border-teal-200/80 p-2.5">
        <div className="flex items-center justify-between text-[11px] font-bold text-teal-900">
          <span className="truncate">{uploadProgress || 'Uploading file...'}</span>
          <span className="shrink-0 ml-2 tabular-nums">{uploadPercent}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-teal-100 overflow-hidden">
          <div
            className="h-full bg-teal-700 transition-all duration-150 ease-out rounded-full"
            style={{ width: `${uploadPercent}%` }}
          />
        </div>
      </div>
    )
  }

  const handleAnalyzeFileMetadata = async () => {
    const driveId = editingItem?.drive_file_id || editingItem?.file_url?.match(/\/file\/d\/([^/]+)/)?.[1] || ''
    if (!formFile && !driveId) return

    setIsAnalyzing(true)
    try {
      const fd = new FormData()
      if (formFile) fd.append('file', formFile)
      else if (driveId) fd.append('driveFileId', driveId)
      fd.append('existingFolders', JSON.stringify(allExistingFolders))
      fd.append('existingTags', JSON.stringify(allExistingTags))

      const res = await fetch('/api/group/library/analyze', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Could not analyze file.')
      }

      if (data.title) setFormTitle(data.title)
      if (data.category) setFormCategory(data.category)
      if (data.folder_name) {
        setFormFolder(data.folder_name)
        setIsCreatingFolder(false)
      }
      if (data.document_year) setFormYear(String(data.document_year))
      if (Array.isArray(data.tags) && data.tags.length > 0) setFormTags(data.tags.join(', '))
      if (data.description) setFormDescription(data.description)
      if (data.searchable_text) setFormSearchableText(data.searchable_text)

      setStatusMessage({ text: 'Metadata suggested from file content! Review and save.', type: 'success' })
    } catch (err: any) {
      setStatusMessage({ text: err?.message || 'Failed to analyze file.', type: 'error' })
    } finally {
      setIsAnalyzing(false)
      setTimeout(() => setStatusMessage(null), 5000)
    }
  }

  const renderAnalyzeButton = (hasFileOrDrive: boolean) => {
    if (!hasFileOrDrive) return null
    return (
      <button
        type="button"
        onClick={handleAnalyzeFileMetadata}
        disabled={isAnalyzing || isSubmitting}
        className="mt-2 w-full py-2 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Analyzing file content…</span>
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5 text-amber-700" />
            <span>Analyze File &amp; Fill Metadata</span>
          </>
        )}
      </button>
    )
  }

  // Handle Upload (supports single file, batch multi-file, or URL)
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const filesToUpload = uploadType === 'file' ? (formFiles.length > 0 ? formFiles : formFile ? [formFile] : []) : []

    if (uploadType === 'file' && filesToUpload.length === 0) {
      setStatusMessage({ text: 'Please select at least one file to upload.', type: 'error' })
      return
    }

    if ((uploadType === 'url' || filesToUpload.length <= 1) && !formTitle.trim()) {
      setStatusMessage({ text: 'Title is required.', type: 'error' })
      return
    }

    setIsSubmitting(true)
    setUploadProgress(null)
    setUploadPercent(0)
    try {
      if (uploadType === 'file' && filesToUpload.length > 1) {
        const uploadedItems: ArchiveItem[] = []
        for (let idx = 0; idx < filesToUpload.length; idx++) {
          const f = filesToUpload[idx]
          const inferred = inferArchiveMetadataFromFilename(f.name)
          setUploadProgress(`Uploading ${idx + 1} / ${filesToUpload.length}: ${inferred.title}`)
          setUploadPercent(Math.round((idx / filesToUpload.length) * 100))

          const fd = new FormData()
          fd.append('title', inferred.title)
          fd.append('description', formDescription)
          fd.append('category', formCategory === 'all' ? inferred.category : formCategory || inferred.category)
          fd.append('branchScope', formBranch)
          fd.append('authorComposer', formAuthor)
          fd.append('groupName', groupName)
          fd.append('tags', formTags.trim() ? `${formTags}, ${inferred.tags}` : inferred.tags)
          fd.append('documentYear', formYear.trim() || inferred.year)
          fd.append('folderName', formFolder.trim() || inferred.folder)
          fd.append('file', f)

          const data = await uploadFormDataWithProgress('/api/group/library/upload', fd, (filePct) => {
            const overall = Math.round(((idx + filePct / 100) / filesToUpload.length) * 100)
            setUploadPercent(overall)
          })
          uploadedItems.push(data.item)
        }
        setItemsList((prev) => [...uploadedItems.reverse(), ...prev])
        setStatusMessage({ text: `${uploadedItems.length} resources added to library!`, type: 'success' })
      } else {
        setUploadProgress(filesToUpload[0] ? `Uploading ${filesToUpload[0].name}` : 'Saving resource...')
        const fd = new FormData()
        fd.append('title', formTitle)
        fd.append('description', formDescription)
        fd.append('category', formCategory)
        fd.append('branchScope', formBranch)
        fd.append('authorComposer', formAuthor)
        fd.append('groupName', groupName)
        fd.append('tags', formTags)
        if (formYear.trim()) fd.append('documentYear', formYear.trim())
        if (formFolder.trim()) fd.append('folderName', formFolder.trim())
        if (formSearchableText.trim()) fd.append('searchableText', formSearchableText.trim())

        if (uploadType === 'url' && formYoutubeUrl) {
          fd.append('youtubeUrl', formYoutubeUrl)
        }
        if (formLyrics) fd.append('lyricsText', formLyrics)
        if (formChords) fd.append('chordsText', formChords)
        if (filesToUpload[0]) {
          fd.append('file', filesToUpload[0])
        }

        const data = await uploadFormDataWithProgress('/api/group/library/upload', fd, setUploadPercent)

        setItemsList((prev) => [data.item, ...prev])
        setStatusMessage({ text: 'Resource added to library!', type: 'success' })
      }

      setIsUploadModalOpen(false)

      // Reset form
      setFormTitle('')
      setFormDescription('')
      setFormAuthor('')
      setFormYoutubeUrl('')
      setFormLyrics('')
      setFormChords('')
      setFormTags('')
      setFormYear(new Date().getFullYear().toString())
      setFormFolder('')
      setFormSearchableText('')
      setIsCreatingFolder(false)
      setTagSearchInput('')
      setIsTagsDropdownOpen(false)
      setFormFile(null)
      setFormFiles([])
      setUploadProgress(null)
      setUploadPercent(null)
    } catch (err: any) {
      console.error('[Library Upload Error]:', err)
      setStatusMessage({ text: err?.message || 'Error uploading file.', type: 'error' })
    } finally {
      setIsSubmitting(false)
      setUploadProgress(null)
      setUploadPercent(null)
      setTimeout(() => setStatusMessage(null), 5000)
    }
  }

  // Handle Open Edit Modal
  const handleOpenEditModal = (item: ArchiveItem) => {
    setEditingItem(item)
    setFormTitle(item.title || '')
    setFormDescription(item.description || '')
    setFormCategory(item.category || 'books_manuals')
    setFormBranch(item.branch_scope || 'all')
    setFormAuthor(item.author_composer || '')
    setFormYoutubeUrl(item.youtube_url || '')
    setFormLyrics(item.lyrics_text || '')
    setFormChords(item.chords_text || '')
    const linkedEv = item.event_id || (item.tags || []).find((t) => t.startsWith('event:'))?.slice(6) || ''
    setFormLinkedEventId(linkedEv)
    setFormTags((item.tags || []).filter((t) => !t.startsWith('event:')).join(', '))
    setFormYear(item.document_year ? String(item.document_year) : (item.created_at || '').slice(0, 4))
    setFormFolder(item.folder_name || '')
    setFormSearchableText(item.searchable_text || '')
    setIsCreatingFolder(false)
    setTagSearchInput('')
    setIsTagsDropdownOpen(false)
    setFormFile(null)
  }

  // Handle Edit Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem || !formTitle.trim()) return

    setIsSubmitting(true)
    setUploadProgress(formFile ? `Uploading ${formFile.name}` : 'Saving changes...')
    setUploadPercent(0)
    try {
      const fd = new FormData()
      fd.append('itemId', editingItem.id)
      fd.append('title', formTitle)
      fd.append('description', formDescription)
      fd.append('category', formCategory)
      fd.append('branchScope', formBranch)
      fd.append('authorComposer', formAuthor)
      fd.append('groupName', groupName)
      fd.append('tags', formTags)
      fd.append('linkedEventId', formLinkedEventId)
      if (formYear.trim()) fd.append('documentYear', formYear.trim())
      fd.append('folderName', formFolder.trim())
      if (formSearchableText.trim()) fd.append('searchableText', formSearchableText.trim())

      if (formYoutubeUrl) fd.append('youtubeUrl', formYoutubeUrl)
      if (formLyrics) fd.append('lyricsText', formLyrics)
      if (formChords) fd.append('chordsText', formChords)
      if (formFile) fd.append('file', formFile)

      const data = await uploadFormDataWithProgress('/api/group/library/update', fd, setUploadPercent)

      setItemsList((prev) =>
        prev.map((i) => (i.id === editingItem.id ? { ...i, ...data.item } : i))
      )
      setStatusMessage({ text: 'Resource updated successfully!', type: 'success' })
      setEditingItem(null)
    } catch (err: any) {
      console.error('[Library Edit Error]:', err)
      setStatusMessage({ text: err?.message || 'Error updating resource.', type: 'error' })
    } finally {
      setIsSubmitting(false)
      setUploadProgress(null)
      setUploadPercent(null)
      setTimeout(() => setStatusMessage(null), 4000)
    }
  }

  // Handle Delete
  const handleDeleteItem = async (itemId: string, itemTitle: string) => {
    if (!confirm(`Are you sure you want to delete "${itemTitle}"?`)) {
      return
    }

    try {
      const res = await fetch('/api/group/library/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId }),
      })

      if (!res.ok) throw new Error('Failed to delete item.')

      setItemsList((prev) => prev.filter((i) => i.id !== itemId))
      setStatusMessage({ text: `"${itemTitle}" was deleted.`, type: 'success' })
    } catch (err: any) {
      setStatusMessage({ text: err.message || 'Error deleting item.', type: 'error' })
    } finally {
      setTimeout(() => setStatusMessage(null), 4000)
    }
  }

  return (
    <DashboardShell groupName={groupName} currentRole={currentRole} roles={roles} userName={userName}>
      <div className="w-full pb-24 space-y-4">
        {/* Hidden Audio Element */}
        <audio
          ref={audioRef}
          onTimeUpdate={handleAudioTimeUpdate}
          onEnded={handleAudioEnded}
          onLoadedMetadata={handleAudioTimeUpdate}
        />

        {/* ── STATUS TOAST ── */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-2 ${
              statusMessage.type === 'success' ? 'bg-teal-900 text-white' : 'bg-rose-600 text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button onClick={() => setStatusMessage(null)} className="opacity-70 hover:opacity-100">
              ✕
            </button>
          </div>
        )}

        {/* ── TOP HEADER (Clean, Consistent White Card) ── */}
        <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-row items-center justify-between gap-2.5 mb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800 shrink-0 shadow-2xs">
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight flex items-center gap-1.5 truncate">
                <span className="truncate">Library & Archive</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-600 shrink-0">
                  {itemsList.length}
                </span>
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                Scout books, training materials, songs & blueprints
              </p>
            </div>
          </div>

          {canManage && archiveView === 'library' && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsIosShareGuideOpen(true)}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-2.5 py-2 min-h-[38px] rounded-xl text-xs transition-all flex items-center gap-1 shrink-0"
                title="Share from WhatsApp on iPhone"
              >
                <Link2 className="h-3.5 w-3.5 text-teal-800" />
                <span className="hidden sm:inline">iPhone Share</span>
              </button>
              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="bg-teal-800 hover:bg-teal-700 active:scale-95 text-white font-bold px-3.5 py-2 min-h-[38px] rounded-xl text-xs shadow-2xs transition-all flex items-center gap-1 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span><span className="hidden sm:inline">Add</span> Resource</span>
              </button>
            </div>
          )}
        </div>

        {/* ── SEGMENTED VIEW SWITCHER: FOLDERS & ALL vs LIBRARY vs EVENT MEDIA ── */}
        <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-2xs gap-1">
          <button
            type="button"
            onClick={() => setArchiveView('browse')}
            className={`flex-1 min-h-[40px] py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
              archiveView === 'browse'
                ? 'bg-white text-teal-900 shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderArchive className="h-4 w-4 shrink-0" />
            <span>Folders & All</span>
          </button>
          <button
            type="button"
            onClick={() => setArchiveView('library')}
            className={`flex-1 min-h-[40px] py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
              archiveView === 'library'
                ? 'bg-white text-teal-900 shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>Library ({itemsList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setArchiveView('events')}
            className={`flex-1 min-h-[40px] py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
              archiveView === 'events'
                ? 'bg-white text-teal-900 shadow-xs font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderOpen className="h-4 w-4 shrink-0" />
            <span>Events ({initialEventMedia.length})</span>
          </button>
        </div>

        {archiveView === 'browse' ? (
        <div className="space-y-4">
          {/* Unified Search across BOTH Library & Event Media */}
          <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search any book, song, event photo, camp PDF, or uploader..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-10 pr-8 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-700 font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {searchQuery.trim() ? (
            <div className="space-y-4">
              {/* Unified Search Results: Library + Event Media */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-teal-900">
                  Library Matches ({filteredItems.length})
                </h3>
                {filteredItems.length === 0 ? (
                  <p className="text-xs text-slate-400">No matching library resources.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredItems.slice(0, 12).map((item) => (
                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {item.category.replace(/_/g, ' ')} {item.author_composer ? `• ${item.author_composer}` : ''}
                          </p>
                        </div>
                        {(item.file_url || item.youtube_url) && (
                          <a
                            href={item.file_url || item.youtube_url || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-800 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                          >
                            <span>Open</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-800">
                  Event Media Matches
                </h3>
                {(() => {
                  const matches = initialEventMedia.filter((m) =>
                    matchesLebaneseSearch(
                      `${m.title} ${m.events?.title || ''} ${m.profiles?.full_name || ''}`,
                      searchQuery
                    )
                  )
                  if (matches.length === 0) return <p className="text-xs text-slate-400">No matching event media.</p>
                  return (
                    <div className="divide-y divide-slate-100">
                      {matches.slice(0, 20).map((doc) => (
                        <div key={doc.id} className="py-2.5 flex items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{doc.title}</p>
                            <p className="text-xs text-slate-500 truncate">
                              📁 {doc.events?.title} • {doc.profiles?.full_name || 'Leader'}
                            </p>
                          </div>
                          <a
                            href={doc.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-800 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                          >
                            <span>Open</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Folder Grid 1: Group Library Categories */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-teal-800" />
                    <span>Group Library Folders</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all')
                      setArchiveView('library')
                    }}
                    className="text-xs font-bold text-teal-800 hover:underline"
                  >
                    View all →
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
                    const Icon = cat.icon
                    const count = itemsList.filter((i) => i.category === cat.id).length
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat.id)
                          setArchiveView('library')
                        }}
                        className="p-3 rounded-2xl bg-slate-50 hover:bg-teal-50/70 border border-slate-200/80 text-left transition-all active:scale-95 space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center justify-between">
                          <Icon className="h-4 w-4 text-teal-800" />
                          <span className="text-[11px] font-black px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                            {count}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">{cat.label}</div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Folder Grid 2: Events & Camps by Year */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <FolderOpen className="h-4 w-4 text-amber-600" />
                    <span>Event Media Folders (By Year & Event)</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setEventYearFilter('all')
                      setEventSearch('')
                      setArchiveView('events')
                    }}
                    className="text-xs font-bold text-teal-800 hover:underline"
                  >
                    Browse all →
                  </button>
                </div>

                {groupedEventMedia.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    No event media uploaded yet. Upload files inside any Event&apos;s Documents tab and they appear here automatically.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {groupedEventMedia.flatMap((yg) =>
                      yg.events.map(({ event, items }) => (
                        <button
                          key={event.id}
                          type="button"
                          onClick={() => {
                            setEventYearFilter(yg.year)
                            setEventSearch(event.title)
                            setArchiveView('events')
                          }}
                          className="p-3 rounded-2xl bg-slate-50 hover:bg-amber-50/60 border border-slate-200/80 text-left transition-all active:scale-[0.99] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FolderOpen className="h-5 w-5 text-amber-600 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {event.title}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {yg.year} • {event.event_type?.replace(/_/g, ' ')}
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 shrink-0">
                            {items.length}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Latest Uploads (Library + Events combined) */}
              {initialEventMedia.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5 shadow-2xs">
                  <h2 className="text-sm font-black text-slate-900">Recent Event Media Uploads</h2>
                  <div className="divide-y divide-slate-100">
                    {initialEventMedia.slice(0, 6).map((doc) => (
                      <div key={doc.id} className="py-2.5 flex items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{doc.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            📁 {doc.events?.title} • {doc.profiles?.full_name || 'Leader'}
                          </p>
                        </div>
                        <a
                          href={doc.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[34px] px-3 py-1.5 rounded-xl bg-teal-800 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        ) : archiveView === 'library' ? (
        <>
        {/* ── SEARCH & FILTER BAR ── */}
        <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search title, folder, year (2026), Arabic or Franco..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Compact Dropdown Row: Year • Folder • Unit */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700 focus:outline-none focus:border-teal-700"
            >
              <option value="all">All Years</option>
              {libraryYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <select
              value={selectedFolder}
              onChange={(e) => setSelectedFolder(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700 focus:outline-none focus:border-teal-700"
            >
              <option value="all">All Folders ({libraryFolders.length})</option>
              {libraryFolders.map(([folder, count]) => (
                <option key={folder} value={folder}>
                  {folder} ({count})
                </option>
              ))}
            </select>

            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="col-span-2 sm:col-span-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700 focus:outline-none focus:border-teal-700"
            >
              {branchOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          {/* Category Horizontal Segmented Scroll (non-empty + All) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1.5 pb-0.5 scrollbar-none border-t border-slate-100">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon
              const count =
                cat.id === 'all'
                  ? itemsList.length
                  : itemsList.filter((i) => i.category === cat.id).length

              if (cat.id !== 'all' && count === 0 && selectedCategory !== cat.id) return null

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 active:scale-95 ${
                    selectedCategory === cat.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/60'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{cat.label}</span>
                  <span
                    className={`px-1 py-0.2 rounded text-[10px] font-bold ${
                      selectedCategory === cat.id ? 'bg-slate-700 text-slate-200' : 'bg-slate-200/70 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Quick Tag Chips & List/Grid Toggle */}
          {topTags.length > 0 && (
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5 flex-1">
                {selectedTag !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedTag('all')}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-teal-800 text-white shrink-0 flex items-center gap-1"
                  >
                    <span>#{selectedTag}</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
                {topTags
                  .filter(([t]) => t.toLowerCase() !== selectedTag.toLowerCase())
                  .map(([tag, count]) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(tag)}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-teal-50 text-slate-600 hover:text-teal-900 border border-slate-200/70 shrink-0 transition-colors"
                    >
                      #{tag} <span className="opacity-60">{count}</span>
                    </button>
                  ))}
              </div>

              <div className="flex items-center bg-slate-100 p-0.5 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setLibraryViewMode('list')}
                  className={`p-1.5 rounded-lg transition-colors ${
                    libraryViewMode === 'list' ? 'bg-white text-teal-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Compact List View"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-colors ${
                    libraryViewMode === 'grid' ? 'bg-white text-teal-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Card Grid View"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── FOLDER-FIRST BROWSER OR RESOURCES LIST / GRID ── */}
        {showFolderBrowser ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
                Folders ({libraryFolders.length}) {selectedYear !== 'all' ? `• ${selectedYear}` : ''}
              </h2>
              <button
                type="button"
                onClick={() => setShowAllLibraryFiles(true)}
                className="text-xs font-bold text-teal-800 hover:underline"
              >
                Show all {filteredItems.length} files →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {libraryFolders.map(([folder, count]) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setSelectedFolder(folder)}
                  className="bg-white hover:bg-teal-50/40 rounded-2xl border border-slate-200/90 hover:border-teal-300 p-3.5 flex items-center justify-between gap-3 text-left transition-all shadow-2xs active:scale-[0.99] cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
                      <FolderArchive className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p dir="auto" className="text-sm font-bold text-slate-900 truncate">
                        {folder}
                      </p>
                      <p className="text-[11px] text-slate-500 font-medium">
                        {count} {count === 1 ? 'file' : 'files'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                    {count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Breadcrumb / Back to Folders */}
            {libraryFolders.length > 0 && (
              <div className="flex items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFolder('all')
                    setSelectedCategory('all')
                    setSelectedTag('all')
                    setSelectedBranch('all')
                    setSearchQuery('')
                    setShowAllLibraryFiles(false)
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-teal-800 hover:text-teal-950"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>All Folders</span>
                </button>
                <span className="text-xs font-bold text-slate-500 truncate">
                  {selectedFolder !== 'all' ? `${selectedFolder} • ` : ''}
                  {filteredItems.length} {filteredItems.length === 1 ? 'file' : 'files'}
                </span>
              </div>
            )}

            {filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-slate-800 text-sm">No resources found</h3>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Try switching folder, tag, or clearing search terms.
            </p>
          </div>
        ) : libraryViewMode === 'list' ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden shadow-2xs">
            {filteredItems.map((item) => {
              const isSong = item.category === 'songs_chansonnier'
              const isThisPlaying = playingSong?.id === item.id && isPlaying
              const isVideo = Boolean(item.mime_type?.startsWith('video/')) || item.media_type === 'youtube'

              return (
                <div
                  key={item.id}
                  className="p-3 sm:px-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      {item.media_type === 'audio' ? (
                        <Headphones className="h-4 w-4 text-amber-700" />
                      ) : isVideo ? (
                        <Video className="h-4 w-4 text-purple-700" />
                      ) : item.media_type === 'image' ? (
                        <ImageIcon className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <FileText className="h-4 w-4 text-teal-800" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p dir="auto" className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {item.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                        <span>{item.folder_name || item.category.replace(/_/g, ' ')}</span>
                        <span>•</span>
                        <span>{item.document_year || item.created_at.slice(0, 4)}</span>
                        {!item.file_url && !item.youtube_url && (
                          <span className="text-amber-700 font-bold">• No file attached</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.file_url && item.media_type === 'audio' && (
                      <button
                        type="button"
                        onClick={() => handleTogglePlaySong(item)}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold flex items-center gap-1"
                      >
                        {isThisPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        <span className="hidden sm:inline">{isThisPlaying ? 'Pause' : 'Play'}</span>
                      </button>
                    )}

                    {isSong && (item.lyrics_text || item.chords_text) && (
                      <button
                        type="button"
                        onClick={() => setViewingSong(item)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                      >
                        Lyrics
                      </button>
                    )}

                    {item.file_url || item.youtube_url ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="px-2.5 py-1.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Preview</span>
                        </button>
                        <a
                          href={item.file_url || item.youtube_url || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-teal-900 hover:bg-teal-50 transition-colors"
                          title="Open in New Tab"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </>
                    ) : canManage ? (
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(item)}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center gap-1"
                      >
                        <Upload className="h-3 w-3" />
                        <span>Attach</span>
                      </button>
                    ) : null}

                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="p-1.5 text-slate-400 hover:text-teal-800 hover:bg-teal-50 rounded-lg transition-colors"
                          title="Edit Resource"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id, item.title)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Resource"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredItems.map((item) => {
              const isSong = item.category === 'songs_chansonnier'
              const isThisPlaying = playingSong?.id === item.id && isPlaying

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-sm transition-all p-3.5 flex flex-col justify-between gap-3 active:scale-[0.99]"
                >
                  <div className="space-y-2">
                    {/* Header Meta Line */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => item.folder_name && setSelectedFolder(item.folder_name)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-900 bg-teal-50/80 px-2 py-0.5 rounded-lg border border-teal-200/50 truncate"
                      >
                        <FolderArchive className="h-3 w-3 text-teal-700 shrink-0" />
                        <span className="truncate">{item.folder_name || item.category.replace(/_/g, ' ')}</span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600 shrink-0">{item.document_year || item.created_at.slice(0, 4)}</span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {item.branch_scope !== 'all' && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {item.branch_scope}
                          </span>
                        )}

                        {item.media_type === 'audio' && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 flex items-center gap-0.5">
                            <Headphones className="h-2.5 w-2.5" />
                            <span>Audio</span>
                          </span>
                        )}
                        {item.media_type === 'youtube' && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-900 flex items-center gap-0.5">
                            <Video className="h-2.5 w-2.5" />
                            <span>YouTube</span>
                          </span>
                        )}
                        {item.mime_type?.startsWith('video/') && item.media_type !== 'youtube' && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 flex items-center gap-0.5">
                            <Video className="h-2.5 w-2.5" />
                            <span>Video</span>
                          </span>
                        )}
                        {item.media_type === 'pdf' && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 flex items-center gap-0.5">
                            <FileText className="h-2.5 w-2.5" />
                            <span>PDF</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Title & Author */}
                    <div>
                      <h3 dir="auto" className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      {item.author_composer && (
                        <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                          par {item.author_composer}
                        </p>
                      )}
                    </div>

                    {/* Description preview */}
                    {item.description && (
                      <p dir="auto" className="text-xs text-slate-500 line-clamp-1 leading-relaxed">
                        {item.description.split('| File:')[0].trim()}
                      </p>
                    )}

                    {/* Tags */}
                    {item.tags && item.tags.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {item.tags.slice(0, 3).map((tag, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] font-semibold bg-slate-50 text-slate-500 px-1.5 py-0.5 rounded border border-slate-100"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      {/* Audio Play Button */}
                      {item.file_url && item.media_type === 'audio' && (
                        <button
                          type="button"
                          onClick={() => handleTogglePlaySong(item)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 shrink-0 ${
                            isThisPlaying
                              ? 'bg-amber-500 text-teal-950 shadow-2xs'
                              : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                          }`}
                        >
                          {isThisPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                          <span>{isThisPlaying ? 'Pause' : 'Play'}</span>
                        </button>
                      )}

                      {/* Lyrics Button */}
                      {isSong && (item.lyrics_text || item.chords_text) && (
                        <button
                          type="button"
                          onClick={() => setViewingSong(item)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 text-xs font-bold text-slate-700 hover:text-teal-900 transition-colors flex items-center gap-1 shrink-0"
                        >
                          <Scroll className="h-3 w-3" />
                          <span>Lyrics</span>
                        </button>
                      )}

                      {/* YouTube Link */}
                      {item.youtube_url && (
                        <a
                          href={item.youtube_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-xl border border-red-200 bg-red-50 text-red-800 hover:bg-red-100 text-xs font-bold transition-colors flex items-center gap-1 shrink-0"
                        >
                          <Video className="h-3 w-3" />
                          <span>Watch</span>
                        </a>
                      )}

                      {/* Preview & Open File Link */}
                      {(item.file_url || item.youtube_url) && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            className="px-2.5 py-1.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white text-xs font-bold transition-colors flex items-center gap-1 shrink-0"
                          >
                            <Eye className="h-3 w-3 shrink-0" />
                            <span>Preview</span>
                          </button>
                          {item.file_url && item.media_type !== 'audio' && (
                            <a
                              href={item.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100 transition-colors shrink-0"
                              title="Open in New Tab"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </>
                      )}
                    </div>

                    {/* Edit & Delete for managers */}
                    {canManage && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition-colors"
                          title="Edit resource"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id, item.title)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
          </div>
        )}
        </>
        ) : (
        <div className="space-y-3">
          {/* Faceted Event Media Search & Filters */}
          <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search file name, event title, or uploader..."
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  className="w-full h-10 pl-9 pr-3.5 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 sm:flex gap-2 shrink-0">
                <select
                  value={eventYearFilter}
                  onChange={(e) => setEventYearFilter(e.target.value)}
                  className="h-10 px-3 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-teal-700"
                >
                  <option value="all">All Years</option>
                  {eventYears.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>

                <select
                  value={eventTroopFilter}
                  onChange={(e) => setEventTroopFilter(e.target.value)}
                  className="h-10 px-3 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-teal-700"
                >
                  <option value="all">All Units</option>
                  {troops.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-slate-100">
              {[
                { id: 'all', label: 'All Files' },
                { id: 'photo', label: '📷 Photos' },
                { id: 'doc', label: '📄 Docs & PDFs' },
                { id: 'video', label: '🎬 Videos' },
                { id: 'link', label: '🔗 Drive / Links' },
              ].map((kind) => (
                <button
                  key={kind.id}
                  type="button"
                  onClick={() => setEventMediaKindFilter(kind.id as any)}
                  className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
                    eventMediaKindFilter === kind.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/70'
                  }`}
                >
                  {kind.label}
                </button>
              ))}
            </div>
          </div>

          {/* Year -> Event Folder Archive */}
          {groupedEventMedia.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2 shadow-xs">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <FolderOpen className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-800 text-sm">No event media found</h3>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Upload photos, PDFs, or Drive links inside any Event&apos;s Documents tab and they will be archived here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedEventMedia.map(({ year, events }) => (
                <div key={year} className="space-y-2.5">
                  <div className="flex items-center gap-2 px-1">
                    <Calendar className="h-4 w-4 text-teal-800" />
                    <h2 className="text-sm font-black text-slate-900">{year} Season</h2>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                      {events.length} {events.length === 1 ? 'event' : 'events'}
                    </span>
                  </div>

                  {events.map(({ event, items }) => {
                    const troopNames = (event.target_troop_ids || [])
                      .map((id) => troops.find((t) => t.id === id)?.name)
                      .filter(Boolean)
                    return (
                      <div
                        key={event.id}
                        className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden"
                      >
                        {/* Event Folder Header */}
                        <div className="bg-slate-50/90 px-3.5 py-2.5 border-b border-slate-200/80 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <FolderOpen className="h-4 w-4 text-amber-600 shrink-0" />
                              <h3 className="text-xs sm:text-sm font-black text-slate-900 truncate">
                                {event.title}
                              </h3>
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-teal-100 text-teal-900">
                                {event.event_type?.replace(/_/g, ' ')}
                              </span>
                              {troopNames.slice(0, 2).map((tn) => (
                                <span
                                  key={tn}
                                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700"
                                >
                                  {tn}
                                </span>
                              ))}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {event.start_date ? new Date(event.start_date).toLocaleDateString() : ''} • {items.length}{' '}
                              {items.length === 1 ? 'file' : 'files'}
                            </p>
                          </div>

                          <Link
                            href={`/group/dashboard/events/${event.id}`}
                            className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-teal-800 text-xs font-bold flex items-center gap-1 shrink-0"
                          >
                            <span>Event</span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>

                        {/* Files inside Event Folder */}
                        <div className="divide-y divide-slate-100">
                          {items.map((doc) => {
                            const kind = detectMediaKind(doc.title, doc.file_url)
                            return (
                              <div
                                key={doc.id}
                                className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-slate-50/70"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                    {kind === 'photo' ? (
                                      <ImageIcon className="h-4 w-4 text-emerald-700" />
                                    ) : kind === 'video' ? (
                                      <Video className="h-4 w-4 text-rose-600" />
                                    ) : kind === 'doc' ? (
                                      <FileText className="h-4 w-4 text-blue-700" />
                                    ) : (
                                      <Link2 className="h-4 w-4 text-teal-700" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                      {doc.title}
                                    </p>
                                    <p className="text-[11px] text-slate-500 truncate">
                                      {doc.profiles?.full_name || 'Leader'} •{' '}
                                      {new Date(doc.created_at).toLocaleDateString()}
                                    </p>
                                  </div>
                                </div>

                                <a
                                  href={doc.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-800 hover:bg-teal-700 active:scale-95 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                                >
                                  <span>Open</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* ── FLOATING MOBILE AUDIO PLAYER BAR ── */}
        {playingSong && (
          <div className="fixed bottom-3 left-3 right-3 max-w-2xl mx-auto z-40 bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-3 shadow-2xl border border-slate-700 animate-in slide-in-from-bottom-3 duration-150 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => handleTogglePlaySong(playingSong)}
                className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-sm hover:bg-amber-300 transition-all shrink-0 active:scale-95"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
              </button>

              <div className="min-w-0">
                <h4 className="font-bold text-xs text-white truncate">
                  {playingSong.title}
                </h4>
                <p className="text-[10px] text-slate-400 truncate">
                  {playingSong.author_composer || 'Scout Song'}
                </p>
              </div>
            </div>

            {/* Seeker */}
            <div className="hidden sm:flex flex-1 items-center gap-2 max-w-xs px-2">
              <span className="text-[10px] text-slate-400 font-mono">{formatTime(currentTime)}</span>
              <input
                type="range"
                min="0"
                max={duration || 100}
                value={currentTime}
                onChange={handleSeek}
                className="w-full accent-amber-400 h-1 bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-[10px] text-slate-400 font-mono">{formatTime(duration)}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {(playingSong.lyrics_text || playingSong.chords_text) && (
                <button
                  type="button"
                  onClick={() => setViewingSong(playingSong)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors flex items-center gap-1 shrink-0"
                >
                  <Scroll className="h-3 w-3" />
                  <span className="hidden sm:inline">Lyrics</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (audioRef.current) {
                    audioRef.current.muted = !isMuted
                    setIsMuted(!isMuted)
                  }
                }}
                className="p-1 text-slate-400 hover:text-white transition-colors"
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  audioRef.current?.pause()
                  setPlayingSong(null)
                  setIsPlaying(false)
                }}
                className="p-1 text-slate-400 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── SONG LYRICS MODAL ── */}
        {viewingSong && (
          <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl p-4 sm:p-5 max-w-lg w-full shadow-2xl border border-slate-100 space-y-3 max-h-[85vh] flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                      Song Lyrics
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {viewingSong.title}
                    </h3>
                    {viewingSong.author_composer && (
                      <p className="text-xs text-slate-500">
                        {viewingSong.author_composer}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setViewingSong(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Tabs */}
                <div className="flex items-center justify-between pt-2.5">
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setLyricsTab('lyrics')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                        lyricsTab === 'lyrics' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      Lyrics
                    </button>
                    {viewingSong.chords_text && (
                      <button
                        type="button"
                        onClick={() => setLyricsTab('chords')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          lyricsTab === 'chords' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                        }`}
                      >
                        Chords
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopyLyrics(
                        lyricsTab === 'lyrics'
                          ? viewingSong.lyrics_text || ''
                          : viewingSong.chords_text || ''
                      )
                    }
                    className="px-2.5 py-1 text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors flex items-center gap-1"
                  >
                    {copiedLyrics ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedLyrics ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>

                {/* Text Box */}
                <div className="mt-2.5 p-3.5 bg-slate-50 rounded-xl border border-slate-200 max-h-72 overflow-y-auto font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {lyricsTab === 'lyrics'
                    ? viewingSong.lyrics_text || 'No lyrics text available.'
                    : viewingSong.chords_text || 'No guitar chords available.'}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                {viewingSong.file_url && (
                  <button
                    type="button"
                    onClick={() => handleTogglePlaySong(viewingSong)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-teal-950 font-bold text-xs transition-colors flex items-center gap-1.5"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Play Song</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setViewingSong(null)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── UPLOAD MODAL ── */}
        {isUploadModalOpen && (
          <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl p-5 max-w-lg w-full shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-900 flex items-center justify-center font-bold">
                    <Upload className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">Add Resource / Song</h3>
                    <p className="text-[11px] text-slate-500">Google Drive synced repository</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleUploadSubmit} className="space-y-3.5">
                {/* Mode Selector (2 Options: File Upload vs URL Link) */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUploadType('file')}
                    className={`py-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      uploadType === 'file'
                        ? 'bg-teal-800 text-white border-teal-800 shadow-2xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>File Upload</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setUploadType('url')}
                    className={`py-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      uploadType === 'url'
                        ? 'bg-teal-800 text-white border-teal-800 shadow-2xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>URL Link</span>
                  </button>
                </div>

                {/* Title & Author */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Title {formFiles.length > 1 ? '(Auto per file)' : '*'}
                    </label>
                    <input
                      type="text"
                      required={uploadType === 'url' || formFiles.length <= 1}
                      disabled={formFiles.length > 1}
                      placeholder={formFiles.length > 1 ? `${formFiles.length} files — titles auto-filled` : "e.g. تعميم اداري 39"}
                      value={formFiles.length > 1 ? `${formFiles.length} files selected (auto-named)` : formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-bold text-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Author / Composer
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Père Sevin, القيادة العامة"
                      value={formAuthor}
                      onChange={(e) => setFormAuthor(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-medium"
                    />
                  </div>
                </div>

                {/* Year & Folder */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Document Year (e.g. 2026)
                    </label>
                    <input
                      type="number"
                      min="1950"
                      max="2100"
                      placeholder="2026"
                      value={formYear}
                      onChange={(e) => setFormYear(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-bold text-slate-900"
                    />
                  </div>

                  {renderFolderPicker()}
                </div>

                {/* Category & Branch Scope */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Category *
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-700 focus:outline-none focus:border-teal-700"
                    >
                      {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Branch Scope *
                    </label>
                    <select
                      value={formBranch}
                      onChange={(e) => setFormBranch(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-700 focus:outline-none focus:border-teal-700"
                    >
                      {branchOptions.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* File Dropzone (Single or Multi-File Batch) */}
                {uploadType === 'file' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      File(s) — Select 1 or multiple (PDF, MP3, WAV, DOCX, Image) *
                    </label>
                    <input
                      type="file"
                      multiple
                      required
                      accept=".pdf,.txt,.srt,.mp3,.m4a,.wav,.mp4,.mov,.webm,.docx,.doc,.png,.jpg,.jpeg,.svg"
                      onChange={(e) => {
                        const list = Array.from(e.target.files || [])
                        setFormFiles(list)
                        setFormFile(list[0] || null)
                        if (list.length === 1) {
                          const inferred = inferArchiveMetadataFromFilename(list[0].name)
                          if (!formTitle.trim()) setFormTitle(inferred.title)
                          setFormYear(inferred.year)
                          setFormCategory(inferred.category)
                          if (!formFolder.trim()) setFormFolder(inferred.folder)
                          if (!formTags.trim() && inferred.tags) setFormTags(inferred.tags)
                        }
                      }}
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-50 file:text-teal-800 hover:file:bg-teal-100 border border-slate-200 rounded-xl p-1"
                    />
                    {formFiles.length > 1 && (
                      <p className="text-[10px] text-teal-700 font-bold mt-1">
                        {formFiles.length} files queued — each will auto-detect year & title (folder/category above apply if set, or auto-detect).
                      </p>
                    )}
                    {uploadProgress && (
                      <p className="text-[11px] text-teal-800 font-bold mt-1">{uploadProgress}</p>
                    )}
                    {formFiles.length <= 1 && renderAnalyzeButton(Boolean(formFile))}
                  </div>
                )}

                {/* URL Link Input */}
                {uploadType === 'url' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Resource URL Link (YouTube, Drive, Web Link) *
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="https://www.youtube.com/watch?v=... or https://..."
                      value={formYoutubeUrl}
                      onChange={(e) => setFormYoutubeUrl(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-medium"
                    />
                  </div>
                )}

                {/* Lyrics & Chords (Optional for songs) */}
                {formCategory === 'songs_chansonnier' && (
                  <div className="space-y-2.5 pt-1 border-t border-slate-100">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Song Lyrics
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Paste song verses and chorus..."
                        value={formLyrics}
                        onChange={(e) => setFormLyrics(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 font-mono focus:outline-none focus:border-teal-700"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Guitar Chords (Optional)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="e.g. [Am] [C] [G]..."
                        value={formChords}
                        onChange={(e) => setFormChords(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 font-mono focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  </div>
                )}

                {/* Description & Tags */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    placeholder="Short description..."
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-medium"
                  />
                </div>

                {renderTagsPicker()}

                {renderUploadProgressBar()}

                {/* Actions */}
                <div className="pt-2 border-t border-slate-100 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsUploadModalOpen(false)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-2 rounded-xl bg-teal-800 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
                  >
                    {isSubmitting ? (
                      <span>Saving to Drive...</span>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        <span>Save Resource</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── EDIT RESOURCE MODAL ── */}
        {editingItem && (
          <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl p-5 max-w-lg w-full shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-900 flex items-center justify-center font-bold">
                    <Pencil className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">Edit Resource</h3>
                    <p className="text-[11px] text-slate-500">Update metadata, lyrics or replace file</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="space-y-3.5">
                {/* Title & Author */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-bold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Author / Composer
                    </label>
                    <input
                      type="text"
                      value={formAuthor}
                      onChange={(e) => setFormAuthor(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-medium"
                    />
                  </div>
                </div>

                {/* Year & Folder */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Document Year
                    </label>
                    <input
                      type="number"
                      min="1950"
                      max="2100"
                      placeholder="2026"
                      value={formYear}
                      onChange={(e) => setFormYear(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-bold text-slate-900"
                    />
                  </div>

                  {renderFolderPicker()}
                </div>

                {/* Category & Branch Scope */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Category *
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-700 focus:outline-none focus:border-teal-700"
                    >
                      {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Branch Scope *
                    </label>
                    <select
                      value={formBranch}
                      onChange={(e) => setFormBranch(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-700 focus:outline-none focus:border-teal-700"
                    >
                      {branchOptions.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Link to Event / Camp (Optional) */}
                {eventsList.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Link to Event / Camp (Optional)
                    </label>
                    <select
                      value={formLinkedEventId}
                      onChange={(e) => setFormLinkedEventId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-700 focus:outline-none focus:border-teal-700"
                    >
                      <option value="">— Archive Only (Not linked to an Event) —</option>
                      {eventsList.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title}
                          {ev.start_time ? ` (${ev.start_time.slice(0, 10)})` : ''}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-500 mt-1">
                      Selecting an event also adds this file to that Event&apos;s Documents tab &amp; Event Media.
                    </p>
                  </div>
                )}

                {/* Replace File (Optional) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Replace File (Optional)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.txt,.srt,.mp3,.m4a,.wav,.mp4,.mov,.webm,.docx,.doc,.png,.jpg,.jpeg,.svg"
                    onChange={(e) => setFormFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-50 file:text-teal-800 hover:file:bg-teal-100 border border-slate-200 rounded-xl p-1"
                  />
                  {editingItem.file_url && (
                    <p className="text-[10px] text-teal-700 font-medium mt-1">
                      Current file attached on Google Drive. Uploading a new file will replace it.
                    </p>
                  )}
                  {renderAnalyzeButton(Boolean(formFile || editingItem.drive_file_id || editingItem.file_url))}
                </div>

                {/* YouTube URL */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    YouTube Video URL (Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={formYoutubeUrl}
                    onChange={(e) => setFormYoutubeUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-medium"
                  />
                </div>

                {/* Lyrics & Chords */}
                {(formCategory === 'songs_chansonnier' || editingItem.lyrics_text) && (
                  <div className="space-y-2.5 pt-1 border-t border-slate-100">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Song Lyrics
                      </label>
                      <textarea
                        rows={3}
                        value={formLyrics}
                        onChange={(e) => setFormLyrics(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 font-mono focus:outline-none focus:border-teal-700"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Guitar Chords
                      </label>
                      <textarea
                        rows={2}
                        value={formChords}
                        onChange={(e) => setFormChords(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 font-mono focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  </div>
                )}

                {/* Description & Tags */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-teal-700 font-medium"
                  />
                </div>

                {renderTagsPicker()}

                {renderUploadProgressBar()}

                {/* Actions */}
                <div className="pt-2 border-t border-slate-100 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-2 rounded-xl bg-teal-800 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
                  >
                    {isSubmitting ? (
                      <span>Updating...</span>
                    ) : (
                      <>
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Update Resource</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── IN-APP FILE PREVIEW MODAL ── */}
        {previewItem && (
          <div
            data-modal="true"
            className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
            onClick={() => setPreviewItem(null)}
          >
            <div
              className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
                <div className="min-w-0">
                  <h3 dir="auto" className="text-sm font-black text-slate-900 truncate">
                    {previewItem.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {previewItem.folder_name || previewItem.category.replace(/_/g, ' ')} •{' '}
                    {previewItem.document_year || previewItem.created_at.slice(0, 4)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {(previewItem.file_url || previewItem.youtube_url) && (
                    <a
                      href={previewItem.file_url || previewItem.youtube_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Open Tab</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="p-1.5 rounded-xl bg-slate-200/70 hover:bg-slate-200 text-slate-700"
                    aria-label="Close preview"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 bg-slate-100 relative">
                {getPreviewEmbedUrl(previewItem) ? (
                  <iframe
                    src={getPreviewEmbedUrl(previewItem)!}
                    title={previewItem.title}
                    className="w-full h-full border-0"
                    allow="autoplay; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No preview URL available for this resource.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {/* ── IPHONE APPLE SHORTCUT SHARE GUIDE MODAL ── */}
        {isIosShareGuideOpen && (
          <div
            data-modal="true"
            className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4"
            onClick={() => setIsIosShareGuideOpen(false)}
          >
            <div
              className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-base font-black text-slate-900">Share from WhatsApp (iPhone)</h3>
                <button
                  type="button"
                  onClick={() => setIsIosShareGuideOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Create a 1-time Apple <strong>Shortcut</strong> to send any PDF or photo directly from WhatsApp&apos;s Share Sheet into the Archive (auto-analyzed &amp; filed):
              </p>
              <ol className="text-xs text-slate-700 space-y-2 list-decimal pl-4">
                <li>Open the <strong>Shortcuts</strong> app → <strong>+</strong> → tap <strong>(i)</strong> → enable <strong>Show in Share Sheet</strong> (PDFs &amp; Images).</li>
                <li>Add action <strong>Get Contents of URL</strong>:
                  <code className="block mt-1 p-1.5 rounded bg-slate-100 text-[11px] break-all">
                    {typeof window !== 'undefined' ? `${window.location.origin}/api/group/library/quick-share` : '/api/group/library/quick-share'}
                  </code>
                </li>
                <li>Set Method to <strong>POST</strong>, Request Body to <strong>Form</strong>, add Field <code>file</code> = <em>Shortcut Input</em>.</li>
                <li>Add Header <code>x-share-token</code> set to your <code>LIBRARY_QUICK_SHARE_TOKEN</code> env secret.</li>
                <li>Optionally add <strong>Show Notification</strong> with <em>Contents of URL</em>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setIsIosShareGuideOpen(false)}
                className="w-full py-2 rounded-xl bg-teal-800 text-white text-xs font-bold"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  )
}
