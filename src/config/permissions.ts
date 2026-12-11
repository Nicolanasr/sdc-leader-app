export const ROLE_PERMISSIONS = {
  communications: ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'],
  leaders: ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'],
  troops: ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'],
  members: [
    'chef_groupe',
    'assistant_chef_groupe',
    'amin_serr_group',
    'ka2ed_fer2a',
    'mouse3ed_ka2ed_fer2a',
    'chef_troupe',
    'configurator',
  ],
  leads: ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'mas2oul_intime2', 'configurator'],
  attendance: [
    'chef_groupe',
    'assistant_chef_groupe',
    'amin_serr_group',
    'ka2ed_fer2a',
    'mouse3ed_ka2ed_fer2a',
    'chef_troupe',
    'configurator',
  ],
  finances: [
    'chef_groupe',
    'assistant_chef_groupe',
    'amin_sandou2_group',
    'ka2ed_fer2a',
    'mouse3ed_ka2ed_fer2a',
    'chef_troupe',
    'configurator',
  ],
  inventory: ['chef_groupe', 'assistant_chef_groupe', 'amin_tejhizet_group', 'configurator'],
  pantry: ['chef_groupe', 'assistant_chef_groupe', 'amin_mounet_group', 'mas2oul_mounet', 'amin_serr_group', 'configurator'],
  manageEvents: ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'mas2oul_nachatet', 'configurator'],
  manageLibrary: ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'],
  officialDocs: ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'ka2ed_idare', 'configurator'],
  auditLogs: ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'],
} as const

export type PermissionKey = keyof typeof ROLE_PERMISSIONS

export function collectUserRoles(currentRole?: string | null, roles?: string[] | null, roleScopes?: string[] | null): string[] {
  return Array.from(
    new Set([currentRole, ...(Array.isArray(roles) ? roles : []), ...(Array.isArray(roleScopes) ? roleScopes : [])].filter(Boolean) as string[])
  )
}

export function hasPermission(userRoles: string[], key: PermissionKey): boolean {
  const allowed: readonly string[] = ROLE_PERMISSIONS[key]
  return userRoles.some((r) => allowed.includes(r))
}

export function getMenuPermissions(currentRole: string, roles: string[] = [], patrolRole?: string | null) {
  const allUserRoles = collectUserRoles(currentRole, roles)
  const isMember = allUserRoles.includes('scout_member') && allUserRoles.length === 1
  const isUnitSecretary = isMember && patrolRole === 'amin_serr'
  const isUnitTreasurer = isMember && patrolRole === 'sandou2'
  const isUnitQuartermaster = isMember && patrolRole === 'tejhizet'

  return {
    allUserRoles,
    isMember,
    isUnitSecretary,
    isUnitTreasurer,
    isUnitQuartermaster,
    canAccessCommunications: !isMember && hasPermission(allUserRoles, 'communications'),
    canAccessLeaders: !isMember && hasPermission(allUserRoles, 'leaders'),
    canAccessTroops: !isMember && hasPermission(allUserRoles, 'troops'),
    canAccessMembers: isUnitSecretary || hasPermission(allUserRoles, 'members'),
    canAccessLeads: !isMember && hasPermission(allUserRoles, 'leads'),
    canAccessAttendance: isUnitSecretary || hasPermission(allUserRoles, 'attendance'),
    canAccessEvents: true,
    canAccessFinances: isUnitTreasurer || hasPermission(allUserRoles, 'finances'),
    canAccessInventory: isUnitQuartermaster || hasPermission(allUserRoles, 'inventory'),
    canAccessPantry: !isMember && hasPermission(allUserRoles, 'pantry'),
    canManageEvents: !isMember && hasPermission(allUserRoles, 'manageEvents'),
    canManageLibrary: !isMember && hasPermission(allUserRoles, 'manageLibrary'),
    canAccessOfficialDocs: !isMember && hasPermission(allUserRoles, 'officialDocs'),
    canAccessAuditLogs: !isMember && hasPermission(allUserRoles, 'auditLogs'),
  }
}
