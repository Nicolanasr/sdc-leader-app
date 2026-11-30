'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { X, Landmark, Users, UserPlus, Layers, ClipboardList, Calendar, Wallet, Package, UtensilsCrossed, Megaphone, BookOpen, Award, Clock, User, BellRing } from 'lucide-react'
import { FEATURES } from '@/config/features'

interface Props {
  groupName: string
  currentRole: string
  roles?: string[]
  patrolRole?: string | null
  onClose?: () => void
  onLogout: () => void
}

const navLink = (href: string, label: string, icon: React.ReactNode, active: boolean, onClick?: () => void) => (
  <Link
    key={href}
    href={href}
    prefetch={true}
    onClick={onClick}
    suppressHydrationWarning
    className={`flex items-center gap-3 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold transition-all duration-150 active:scale-[0.98] cursor-pointer ${
      active
        ? 'bg-teal-700 text-white shadow-xs'
        : 'text-teal-100 hover:bg-teal-800 hover:text-white'
    }`}
  >
    {icon}
    <span suppressHydrationWarning>{label}</span>
  </Link>
)

export default function DashboardSidebar({ groupName, currentRole, roles = [], patrolRole, onClose, onLogout }: Props) {
  const pathname = usePathname()

  // Collect all roles held by the user
  const allUserRoles = Array.from(
    new Set([
      currentRole,
      ...(Array.isArray(roles) ? roles : []),
    ].filter(Boolean))
  )

  const isMember = allUserRoles.includes('scout_member') && allUserRoles.length === 1

  const isUnitSecretary = isMember && patrolRole === 'amin_serr'
  const isUnitTreasurer = isMember && patrolRole === 'sandou2'
  const isUnitQuartermaster = isMember && patrolRole === 'tejhizet'

  const hasRole = (targetRoles: string[]) => allUserRoles.some((r) => targetRoles.includes(r))

  // Role permissions per view (Evaluates union of all roles held by user)
  const canAccessCommunications = !isMember && hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'])
  const canAccessLeaders = !isMember && hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'])
  const canAccessTroops = !isMember && hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'])
  const canAccessMembers = isUnitSecretary || hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'ka2ed_fer2a', 'mouse3ed_ka2ed_fer2a', 'chef_troupe', 'configurator'])
  const canAccessLeads = !isMember && hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'mas2oul_intime2', 'configurator'])
  const canAccessAttendance = isUnitSecretary || hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'ka2ed_fer2a', 'mouse3ed_ka2ed_fer2a', 'chef_troupe', 'configurator'])
  const canAccessEvents = true
  const canAccessFinances = isUnitTreasurer || hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_sandou2_group', 'ka2ed_fer2a', 'mouse3ed_ka2ed_fer2a', 'chef_troupe', 'configurator'])
  const canAccessInventory = isUnitQuartermaster || hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_tejhizet_group', 'configurator'])
  const canAccessPantry = !isMember && hasRole(['chef_groupe', 'assistant_chef_groupe', 'amin_mounet_group', 'mas2oul_mounet', 'amin_serr_group', 'configurator'])

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-6 pt-[max(env(safe-area-inset-top),1.5rem)] border-b border-teal-800 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight">{groupName}</h1>
          <p className="text-xs text-teal-300 mt-1">
            {isMember ? (
              isUnitSecretary ? 'Scout Member • Unit Secretary' :
              isUnitTreasurer ? 'Scout Member • Unit Treasurer' :
              isUnitQuartermaster ? 'Scout Member • Unit Quartermaster' :
              'Scout Member Portal'
            ) : 'Group Dashboard'}
          </p>
        </div>
        {onClose && (
          <button
            className="xl:hidden text-teal-200 w-10 h-10 flex items-center justify-center rounded-xl hover:bg-teal-800 active:bg-teal-700 transition-colors cursor-pointer"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Nav links */}
      <nav className="p-4 space-y-1 flex-1">
        {navLink(
          '/group/dashboard',
          isMember ? 'My Profile' : 'Dashboard Overview',
          isMember ? <User className="h-4 w-4" /> : <Landmark className="h-4 w-4" />,
          pathname === '/group/dashboard',
          onClose
        )}

        {!isMember && (
          navLink(
            '/group/dashboard/profile',
            'My Profile',
            <User className="h-4 w-4" />,
            pathname === '/group/dashboard/profile',
            onClose
          )
        )}

        {canAccessLeaders && (
          navLink('/group/dashboard/leaders', 'Leaders & Council', <Users className="h-4 w-4" />, pathname === '/group/dashboard/leaders', onClose)
        )}

        {canAccessCommunications && (
          navLink('/group/dashboard/broadcast', 'Communications & Alerts', <Megaphone className="h-4 w-4" />, pathname.startsWith('/group/dashboard/broadcast') || pathname.startsWith('/group/dashboard/notifications'), onClose)
        )}

        {canAccessTroops && (
          navLink('/group/dashboard/troops', 'Units / Troops', <Layers className="h-4 w-4" />, pathname === '/group/dashboard/troops', onClose)
        )}

        {canAccessMembers && (
          navLink('/group/dashboard/members', isMember ? 'Unit Youth Roster' : 'Youth Roster', <Users className="h-4 w-4" />, pathname === '/group/dashboard/members', onClose)
        )}

        {canAccessLeads && (
          navLink('/group/dashboard/leads', 'Join / Leads', <UserPlus className="h-4 w-4" />, pathname.startsWith('/group/dashboard/leads'), onClose)
        )}

        {FEATURES.scoutProgression && !isMember && canAccessMembers && (
          navLink('/group/dashboard/progression', 'Progression & Badges', <Award className="h-4 w-4" />, pathname.startsWith('/group/dashboard/progression'), onClose)
        )}

        {canAccessAttendance && (
          navLink('/group/dashboard/attendance', isMember ? 'Unit Attendance' : 'Attendance', <ClipboardList className="h-4 w-4" />, pathname === '/group/dashboard/attendance', onClose)
        )}

        {FEATURES.sessionPlanner && !isMember && canAccessAttendance && (
          navLink('/group/dashboard/planner', 'Session Planner (Canevas)', <Clock className="h-4 w-4" />, pathname.startsWith('/group/dashboard/planner'), onClose)
        )}

        {canAccessEvents && (
          navLink(
            '/group/dashboard/events',
            isMember ? 'My Events & Camps' : 'Events & Camps',
            <Calendar className="h-4 w-4" />,
            pathname.startsWith('/group/dashboard/events'),
            onClose
          )
        )}

        {navLink('/group/dashboard/library', 'Library & Archive', <BookOpen className="h-4 w-4" />, pathname.startsWith('/group/dashboard/library'), onClose)}

        {canAccessFinances && (
          navLink('/group/dashboard/finances', isMember ? 'Troop Dues & Treasury' : 'Treasury & Dues', <Wallet className="h-4 w-4" />, pathname.startsWith('/group/dashboard/finances'), onClose)
        )}

        {canAccessInventory && (
          navLink('/group/dashboard/inventory', isMember ? 'Unit Equipment & Gear' : 'Equipment & Gear', <Package className="h-4 w-4" />, pathname.startsWith('/group/dashboard/inventory'), onClose)
        )}

        {canAccessPantry && (
          navLink('/group/dashboard/pantry', 'Provisions & Pantry', <UtensilsCrossed className="h-4 w-4" />, pathname.startsWith('/group/dashboard/pantry'), onClose)
        )}


      </nav>

      {/* Logout */}
      <div className="p-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] border-t border-teal-800">
        <button
          onClick={onLogout}
          className="w-full text-center px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-bold text-teal-200 hover:bg-teal-800 hover:text-white active:bg-teal-700 transition-all cursor-pointer"
        >
          Log Out
        </button>
      </div>
    </div>
  )
}
