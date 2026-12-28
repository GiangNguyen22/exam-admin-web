import type { LucideIcon } from 'lucide-react'
import {
  BarChart3,
  ClipboardCheck,
  Database,
  Eye,
  FileSpreadsheet,
  FolderKanban,
  KeyRound,
  ScrollText,
  Users,
} from 'lucide-react'
import { PERMISSIONS, ROLES, type RoleName } from './constants'

export interface NavItemConfig {
  id: string
  label: string
  path: string
  section: string
  icon: LucideIcon
  roles: readonly RoleName[]
  requiredAnyPermissions: readonly string[]
  breadcrumbGroup: string
}

export const NO_ACCESS_PATH = '/no-access'

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'teacher-import',
    label: 'Import Excel & Tạo đề',
    path: '/teacher/import',
    section: 'Quản lý học liệu',
    breadcrumbGroup: 'Giảng viên',
    icon: FileSpreadsheet,
    roles: [ROLES.TEACHER, ROLES.ADMIN],
    requiredAnyPermissions: [PERMISSIONS.EXAM_CREATE],
  },
  {
    id: 'teacher-questions',
    label: 'Ngân hàng câu hỏi',
    path: '/teacher/questions',
    section: 'Quản lý học liệu',
    breadcrumbGroup: 'Giảng viên',
    icon: Database,
    roles: [ROLES.TEACHER, ROLES.ADMIN],
    requiredAnyPermissions: [
      PERMISSIONS.QUESTION_VIEW,
      PERMISSIONS.QUESTION_CREATE,
      PERMISSIONS.QUESTION_UPDATE,
      PERMISSIONS.QUESTION_DELETE,
      PERMISSIONS.QUESTION_IMPORT,
    ],
  },
  {
    id: 'teacher-exams',
    label: 'Đề thi & Phát hành',
    path: '/teacher/exams',
    section: 'Quản lý học liệu',
    breadcrumbGroup: 'Giảng viên',
    icon: FolderKanban,
    roles: [ROLES.TEACHER, ROLES.ADMIN],
    requiredAnyPermissions: [
      PERMISSIONS.EXAM_CREATE,
      PERMISSIONS.EXAM_GENERATE,
      PERMISSIONS.EXAM_SUBMIT_REVIEW,
      PERMISSIONS.EXAM_RELEASE,
      PERMISSIONS.EXAM_REVOKE,
      PERMISSIONS.EXAM_DELETE,
    ],
  },
  {
    id: 'approvals-queue',
    label: 'Hàng chờ phê duyệt',
    path: '/approvals',
    section: 'Kiểm duyệt đề thi',
    breadcrumbGroup: 'Người kiểm duyệt',
    icon: ClipboardCheck,
    roles: [ROLES.APPROVER, ROLES.ADMIN],
    requiredAnyPermissions: [
      PERMISSIONS.EXAM_REVIEW,
      PERMISSIONS.EXAM_APPROVE,
      PERMISSIONS.EXAM_REJECT,
    ],
  },
  {
    id: 'proctoring-monitor',
    label: 'Giám sát phòng thi',
    path: '/proctoring',
    section: 'Vận hành & Báo cáo',
    breadcrumbGroup: 'Vận hành',
    icon: Eye,
    roles: [ROLES.TEACHER, ROLES.ADMIN],
    requiredAnyPermissions: [PERMISSIONS.PROCTORING_VIEW],
  },
  {
    id: 'reports-analytics',
    label: 'Thống kê & Xuất file',
    path: '/reports',
    section: 'Vận hành & Báo cáo',
    breadcrumbGroup: 'Báo cáo',
    icon: BarChart3,
    roles: [ROLES.TEACHER, ROLES.ADMIN],
    requiredAnyPermissions: [PERMISSIONS.EXAM_VIEW_RESULTS],
  },
  {
    id: 'admin-users',
    label: 'Tài khoản & Nhóm lớp',
    path: '/admin/users',
    section: 'Quản trị hệ thống',
    breadcrumbGroup: 'Quản trị',
    icon: Users,
    roles: [ROLES.ADMIN],
    requiredAnyPermissions: [
      PERMISSIONS.USER_VIEW,
      PERMISSIONS.USER_CREATE,
      PERMISSIONS.USER_UPDATE,
      PERMISSIONS.USER_LOCK,
    ],
  },
  {
    id: 'admin-rbac',
    label: 'Phân quyền RBAC',
    path: '/admin/rbac',
    section: 'Quản trị hệ thống',
    breadcrumbGroup: 'Quản trị',
    icon: KeyRound,
    roles: [ROLES.ADMIN],
    requiredAnyPermissions: [PERMISSIONS.RBAC_MANAGE],
  },
  {
    id: 'admin-audit',
    label: 'Nhật ký Audit & Xuất file',
    path: '/admin/audit-logs',
    section: 'Quản trị hệ thống',
    breadcrumbGroup: 'Quản trị',
    icon: ScrollText,
    roles: [ROLES.ADMIN],
    requiredAnyPermissions: [PERMISSIONS.AUDIT_VIEW],
  },
]

export function canAccessNavItem(
  item: NavItemConfig,
  userRoles: readonly string[],
  userPermissions: readonly string[],
): boolean {
  const roleOk = item.roles.some((role) => userRoles.includes(role))
  if (!roleOk) return false
  if (item.requiredAnyPermissions.length === 0) return true
  return item.requiredAnyPermissions.some((perm) => userPermissions.includes(perm))
}

export function getAuthorizedNavItems(
  userRoles: readonly string[],
  userPermissions: readonly string[],
): NavItemConfig[] {
  return NAV_ITEMS.filter((item) => canAccessNavItem(item, userRoles, userPermissions))
}

export function getDefaultRouteForRoles(
  userRoles: readonly string[],
  userPermissions: readonly string[],
): string {
  const authorized = getAuthorizedNavItems(userRoles, userPermissions)
  if (authorized.length === 0) {
    return NO_ACCESS_PATH
  }
  if (
    userRoles.includes(ROLES.APPROVER) &&
    !userRoles.includes(ROLES.TEACHER) &&
    !userRoles.includes(ROLES.ADMIN) &&
    authorized.some((item) => item.path === '/approvals')
  ) {
    return '/approvals'
  }
  if (
    userRoles.includes(ROLES.TEACHER) &&
    !userRoles.includes(ROLES.ADMIN) &&
    authorized.some((item) => item.path === '/teacher/import')
  ) {
    return '/teacher/import'
  }
  return authorized[0].path
}
