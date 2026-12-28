export interface StudentGroup {
  id: number
  name: string
  description: string | null
  memberCount: number
}

export interface StudentGroupMember {
  id: number
  groupId: number
  userId: number
  username: string
  fullName: string
}

export interface UserCreateRequest {
  username: string
  password: string
  fullName: string
  email?: string | null
  phone?: string | null
  studentId?: string | null
  employeeCode?: string | null
  status?: 'ACTIVE' | 'LOCKED' | 'INACTIVE'
  roles: string[]
}

export interface UserUpdateRequest {
  fullName?: string
  email?: string | null
  phone?: string | null
  studentId?: string | null
  employeeCode?: string | null
  status?: 'ACTIVE' | 'LOCKED' | 'INACTIVE'
  roles?: string[]
}

export interface RoleItem {
  id: number
  name: string
  description: string | null
  permissions: string[]
}

export interface PermissionItem {
  id: number
  name: string
  description: string | null
}

export interface AuditLogItem {
  id: number
  userId: number | null
  username: string | null
  action: string
  resourceType: string | null
  resourceId: number | null
  result: string
  reason: string | null
  description: string | null
  meta: Record<string, unknown> | null
  createdAt: string
}
