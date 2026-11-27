'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import DashboardShell from '../DashboardShell'
import { Menu, X, Plus, Users, Landmark, Layers, Edit, Trash2, Loader2 } from 'lucide-react'

interface Troop {
  id: string
  name: string
  sectionName: string
  section_type_id?: string | null
}

interface SectionType {
  id: string
  name: string
}

interface Props {
  initialTroops: Troop[]
  sections: SectionType[]
  groupName: string
  groupId: string
  currentRole: string
  roles?: string[]
  userName?: string
}

export default function TroopsManagement({
  initialTroops,
  sections,
  groupName,
  groupId,
  currentRole,
  roles,
  userName,
}: Props) {
  const router = useRouter()
  const supabase = createClient()

  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [troops, setTroops] = useState<Troop[]>(initialTroops)

  // Creation & Edit modal states
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingTroop, setEditingTroop] = useState<Troop | null>(null)
  
  const [newTroopName, setNewTroopName] = useState('')
  const [sectionTypeId, setSectionTypeId] = useState('')
  const [editTroopName, setEditTroopName] = useState('')
  const [editSectionTypeId, setEditSectionTypeId] = useState('')

  const [loading, setLoading] = useState(false)
  const [deleteConfirmTroop, setDeleteConfirmTroop] = useState<Troop | null>(null)
  const [swipeState, setSwipeState] = useState<{
    id: string
    startX: number
    startY: number
    offsetX: number
    locked?: 'h' | 'v'
  } | null>(null)
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const openEditTroop = (troop: Troop) => {
    setEditingTroop(troop)
    setEditTroopName(troop.name)
    setEditSectionTypeId(troop.section_type_id || '')
    setShowEditModal(true)
  }

  const showStatus = (text: string, type: 'success' | 'error') => {
    setStatusMessage({ text, type })
    setTimeout(() => setStatusMessage(null), 5000)
  }

  // Handle Logout
  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  // Create Troop
  const handleCreateTroop = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTroopName.trim()) return

    setLoading(true)
    const { data, error } = await supabase
      .from('troops')
      .insert({
        name: newTroopName.trim(),
        group_id: groupId,
        section_type_id: sectionTypeId || null,
      })
      .select()

    setLoading(false)
    if (error) {
      showStatus(error.message, 'error')
    } else if (data) {
      const addedSectionName = sections.find((s) => s.id === sectionTypeId)?.name || 'Leadership & Council Unit'
      setTroops([
        ...troops,
        {
          id: data[0].id,
          name: data[0].name,
          sectionName: addedSectionName,
          section_type_id: sectionTypeId || null,
        },
      ])
      setNewTroopName('')
      setSectionTypeId('')
      setShowCreateModal(false)
      showStatus('Troop unit created successfully!', 'success')
    }
  }

  // Delete Troop (confirmed via modal)
  const confirmDeleteTroop = async () => {
    if (!deleteConfirmTroop) return
    setLoading(true)
    const { error } = await supabase.from('troops').delete().eq('id', deleteConfirmTroop.id)
    setLoading(false)
    if (error) {
      showStatus(error.message, 'error')
    } else {
      setTroops((prev) => prev.filter((t) => t.id !== deleteConfirmTroop.id))
      showStatus(`Troop "${deleteConfirmTroop.name}" deleted successfully.`, 'success')
      setDeleteConfirmTroop(null)
    }
  }

  // Save Edit Troop
  const handleSaveEditTroop = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTroop || !editTroopName.trim()) return

    setLoading(true)
    const { error } = await supabase
      .from('troops')
      .update({
        name: editTroopName.trim(),
        section_type_id: editSectionTypeId || null,
      })
      .eq('id', editingTroop.id)

    setLoading(false)
    if (error) {
      showStatus(error.message, 'error')
    } else {
      const addedSectionName = sections.find((s) => s.id === editSectionTypeId)?.name || 'Leadership & Council Unit'
      setTroops((prev) =>
        prev.map((t) =>
          t.id === editingTroop.id
            ? { ...t, name: editTroopName.trim(), sectionName: addedSectionName, section_type_id: editSectionTypeId || null }
            : t
        )
      )
      setShowEditModal(false)
      showStatus('Troop unit updated successfully!', 'success')
    }
  }

  const allUserRoles = Array.from(new Set([currentRole, ...(roles || [])].filter(Boolean)))
  const canManage = allUserRoles.some((r) =>
    ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'].includes(r)
  )

  return (
    <DashboardShell groupName={groupName} currentRole={currentRole} roles={roles} userName={userName}>
        {statusMessage && (
            <div
              className={`mb-6 p-4 rounded-xl border text-sm text-center ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-100 text-emerald-800'
                  : 'bg-rose-50 border-rose-100 text-rose-800'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {/* ── TOP HEADER CARD ── */}
          <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-row items-center justify-between gap-2.5 mb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800 shrink-0 shadow-2xs">
                <Users className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight truncate">
                  Units & Troops
                </h1>
                <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                  Configure youth sections & units
                </p>
              </div>
            </div>

            {canManage && (
              <button
                onClick={() => {
                  setNewTroopName('')
                  setSectionTypeId('')
                  setShowCreateModal(true)
                }}
                className="bg-teal-800 hover:bg-teal-700 active:scale-95 text-white font-bold px-3 py-1.5 rounded-xl text-xs shadow-2xs transition-all flex items-center gap-1 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Unit</span>
              </button>
            )}
          </div>

          <div className="space-y-4">
            <div className="w-full bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex justify-between items-center">
                <h3 className="font-bold text-xs sm:text-sm text-slate-800">Active Scout Units ({troops.length})</h3>
                <span className="text-[11px] font-bold text-slate-400">{troops.length} Units</span>
              </div>
              <div className="divide-y divide-slate-100">
                {troops.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 text-xs">No units or troops defined yet.</div>
                ) : (
                  troops.map((troop) => {
                    const activeSwipeX = swipeState?.id === troop.id ? swipeState.offsetX : 0
                    return (
                      <div key={troop.id} className="relative overflow-hidden">
                        {/* Gmail-style Dual Swipe Backdrop (Right = Edit, Left = Delete) */}
                        {canManage && (
                          <div className="absolute inset-0 flex items-center justify-between pointer-events-none">
                            <div
                              className={`h-full flex items-center px-5 bg-teal-700 text-white transition-opacity ${
                                activeSwipeX > 10 ? 'opacity-100' : 'opacity-0'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                                <Edit className="h-4 w-4" />
                                <span>Edit</span>
                              </div>
                            </div>
                            <div
                              className={`h-full flex items-center px-5 bg-rose-600 text-white transition-opacity ml-auto ${
                                activeSwipeX < -10 ? 'opacity-100' : 'opacity-0'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                                <Trash2 className="h-4 w-4" />
                                <span>Delete</span>
                              </div>
                            </div>
                          </div>
                        )}

                        <div
                          onTouchStart={(e) => {
                            if (!canManage) return
                            const t = e.touches[0]
                            setSwipeState({ id: troop.id, startX: t.clientX, startY: t.clientY, offsetX: 0 })
                          }}
                          onTouchMove={(e) => {
                            if (!swipeState || swipeState.id !== troop.id) return
                            const t = e.touches[0]
                            const dx = t.clientX - swipeState.startX
                            const dy = t.clientY - swipeState.startY
                            const locked =
                              swipeState.locked ||
                              (Math.abs(dx) > 10 || Math.abs(dy) > 10
                                ? Math.abs(dx) > Math.abs(dy)
                                  ? 'h'
                                  : 'v'
                                : undefined)
                            if (locked === 'v') {
                              setSwipeState(null)
                              return
                            }
                            if (locked === 'h') {
                              const clamped = Math.max(-115, Math.min(115, dx))
                              setSwipeState({ ...swipeState, offsetX: clamped, locked: 'h' })
                            }
                          }}
                          onTouchEnd={() => {
                            if (!swipeState || swipeState.id !== troop.id) return
                            const finalX = swipeState.offsetX
                            setSwipeState(null)
                            if (finalX <= -70) {
                              setDeleteConfirmTroop(troop)
                            } else if (finalX >= 70) {
                              openEditTroop(troop)
                            }
                          }}
                          style={{
                            transform: activeSwipeX ? `translateX(${activeSwipeX}px)` : undefined,
                            transition: swipeState?.id === troop.id ? 'none' : 'transform 180ms ease-out',
                          }}
                          className="relative z-10 bg-white p-3.5 sm:p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 text-sm">{troop.name}</h4>
                            <p className="text-[10px] text-slate-400 font-mono mt-0.5">ID: {troop.id.slice(0, 8)}...</p>
                          </div>
                          <div className="flex items-center justify-between w-full sm:w-auto gap-2.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black bg-teal-50 text-teal-800 border border-teal-100">
                              {troop.sectionName}
                            </span>
                            {canManage && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditTroop(troop)}
                                  className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-xl transition-colors"
                                  title="Edit Troop Unit"
                                >
                                  <Edit className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmTroop(troop)}
                                  className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                                  title="Delete Troop Unit"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>

      {/* Confirm Delete Troop Modal (Gmail-style Confirmation) */}
      {deleteConfirmTroop && (
        <div data-modal="true" className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] space-y-4 shadow-2xl border border-slate-200">
            <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto -mt-1 sm:hidden" />
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-black text-slate-900">Delete Unit / Troop?</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Are you sure you want to delete <strong>&ldquo;{deleteConfirmTroop.name}&rdquo;</strong>? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => setDeleteConfirmTroop(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-50 active:scale-95 transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={confirmDeleteTroop}
                className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{loading ? 'Deleting…' : 'Delete Unit'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Troop Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white w-full max-w-md p-4 sm:p-6 border border-slate-200 rounded-2xl shadow-xl space-y-4 max-h-[88vh] overflow-y-auto my-auto relative">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Create New Troop / Unit</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTroop} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Troop Unit Name</label>
                <input
                  type="text"
                  value={newTroopName}
                  onChange={(e) => setNewTroopName(e.target.value)}
                  required
                  placeholder="e.g. Troop Saint Marc or قيادة الفوج"
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-teal-500 focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Section Type</label>
                <select
                  value={sectionTypeId}
                  onChange={(e) => setSectionTypeId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-teal-500 focus:outline-none sm:text-sm"
                >
                  <option value="">-- Leadership / Council Unit (قيادة الفوج) --</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="w-1/2 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-1/2 bg-teal-700 hover:bg-teal-600 text-white font-bold py-2 px-4 rounded-xl text-xs shadow transition-colors disabled:bg-slate-300 flex items-center justify-center gap-1.5"
                >
                  {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{loading ? 'Creating…' : 'Create Unit'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Troop Modal */}
      {showEditModal && editingTroop && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white w-full max-w-md p-4 sm:p-6 border border-slate-200 rounded-2xl shadow-xl space-y-4 max-h-[88vh] overflow-y-auto my-auto relative">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Edit Troop Unit</h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditTroop} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Troop Unit Name</label>
                <input
                  type="text"
                  value={editTroopName}
                  onChange={(e) => setEditTroopName(e.target.value)}
                  required
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-teal-500 focus:outline-none sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Section Type</label>
                <select
                  value={editSectionTypeId}
                  onChange={(e) => setEditSectionTypeId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-teal-500 focus:outline-none sm:text-sm"
                >
                  <option value="">-- Leadership / Council Unit (قيادة الفوج) --</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="w-1/2 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-1/2 bg-teal-700 hover:bg-teal-600 text-white font-bold py-2 px-4 rounded-xl text-xs shadow transition-colors disabled:bg-slate-300 flex items-center justify-center gap-1.5"
                >
                  {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{loading ? 'Saving…' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  )
}
