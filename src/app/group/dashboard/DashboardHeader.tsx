'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Menu, User, RotateCw } from 'lucide-react'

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
    <header className="bg-white/95 backdrop-blur-xs sticky top-0 z-30 border-b border-slate-200 px-3 sm:px-6 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2 sm:py-3 flex items-center justify-between xl:justify-end shrink-0">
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
    </header>
  )
}
