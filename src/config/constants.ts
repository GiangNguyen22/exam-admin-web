export const ROLES = {
  ADMIN: 'ADMIN',
  TEACHER: 'TEACHER',
  APPROVER: 'APPROVER',
  STUDENT: 'STUDENT',
} as const

export const PERMISSIONS = {
  QUESTION_CREATE: 'question:create',
  QUESTION_VIEW: 'question:view',
  QUESTION_UPDATE: 'question:update',
  QUESTION_DELETE: 'question:delete',
  QUESTION_IMPORT: 'question:import',
  USER_VIEW: 'user:view',
  USER_CREATE: 'user:create',
  USER_UPDATE: 'user:update',
  USER_LOCK: 'user:lock',
  AUDIT_VIEW: 'audit:view',
  RBAC_MANAGE: 'rbac:manage',
  EXAM_CREATE: 'exam:create',
  EXAM_DELETE: 'exam:delete',
  EXAM_GENERATE: 'exam:generate',
  EXAM_SUBMIT: 'exam:submit',
  EXAM_SUBMIT_REVIEW: 'exam:submitReview',
  EXAM_REVIEW: 'exam:review',
  EXAM_APPROVE: 'exam:approve',
  EXAM_REJECT: 'exam:reject',
  EXAM_RELEASE: 'exam:release',
  EXAM_REVOKE: 'exam:revoke',
  EXAM_VIEW_RESULTS: 'exam:viewResults',
  EXAM_VIEW_OWN_RESULTS: 'exam:viewOwnResults',
  PROCTORING_VIEW: 'proctoring:view',
} as const

export type RoleName = (typeof ROLES)[keyof typeof ROLES]

export const WEB_ALLOWED_ROLES: readonly RoleName[] = [ROLES.ADMIN, ROLES.TEACHER, ROLES.APPROVER]

export const MFA_ELIGIBLE_ROLES: readonly RoleName[] = [ROLES.ADMIN, ROLES.APPROVER]

export const ROLE_META: Record<
  RoleName,
  { label: string; badgeClass: string; subtitle: string; defaultPath: string }
> = {
  ADMIN: {
    label: 'Quản trị viên',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    subtitle: 'Quản trị hệ thống & RBAC',
    defaultPath: '/admin/users',
  },
  TEACHER: {
    label: 'Giảng viên',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    subtitle: 'Soạn đề, Import & Thống kê',
    defaultPath: '/teacher/import',
  },
  APPROVER: {
    label: 'Người kiểm duyệt',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    subtitle: 'Kiểm duyệt Maker–Checker',
    defaultPath: '/approvals',
  },
  STUDENT: {
    label: 'Thí sinh',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    subtitle: 'Chỉ hỗ trợ trên ứng dụng Android',
    defaultPath: '/login',
  },
}

export const EXAM_STATUS = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  IN_REVIEW: 'IN_REVIEW',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SCHEDULED: 'SCHEDULED',
  RELEASED: 'RELEASED',
  CLOSED: 'CLOSED',
  REVOKED: 'REVOKED',
} as const

export type ExamStatusType = (typeof EXAM_STATUS)[keyof typeof EXAM_STATUS]

export const EXAM_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; editable: boolean }
> = {
  DRAFT: {
    label: 'Bản nháp',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    editable: true,
  },
  SUBMITTED: {
    label: 'Chờ duyệt',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    editable: false,
  },
  IN_REVIEW: {
    label: 'Đang thẩm định',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    editable: false,
  },
  CHANGES_REQUESTED: {
    label: 'Yêu cầu sửa',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    editable: false,
  },
  APPROVED: {
    label: 'Đã duyệt (HMAC)',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    editable: false,
  },
  REJECTED: {
    label: 'Từ chối',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    editable: false,
  },
  SCHEDULED: {
    label: 'Đã lên lịch',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    editable: false,
  },
  RELEASED: {
    label: 'Đang phát hành',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    editable: false,
  },
  CLOSED: {
    label: 'Đã đóng',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    editable: false,
  },
  REVOKED: {
    label: 'Đã thu hồi',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    editable: false,
  },
}

export const RELEASE_STATUS_META: Record<string, { label: string; badgeClass: string; active?: boolean }> = {
  SCHEDULED: {
    label: 'Đã lên lịch',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    active: true,
  },
  RELEASED: {
    label: 'Đang phát hành',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    active: true,
  },
  CLOSED: {
    label: 'Đã đóng',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  REVOKED: {
    label: 'Đã thu hồi',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
}

export const QUESTION_TYPES = ['SINGLE', 'MULTI', 'TRUE_FALSE', 'FILL_BLANK'] as const
export type QuestionTypeValue = (typeof QUESTION_TYPES)[number]

export const QUESTION_TYPE_LABELS: Record<QuestionTypeValue, string> = {
  SINGLE: 'Một đáp án',
  MULTI: 'Nhiều đáp án',
  TRUE_FALSE: 'Đúng / Sai',
  FILL_BLANK: 'Điền khuyết',
}

export const DIFFICULTY_LEVELS = ['EASY', 'MEDIUM', 'HARD'] as const
export type DifficultyValue = (typeof DIFFICULTY_LEVELS)[number]

export const DIFFICULTY_META: Record<DifficultyValue, { label: string; badgeClass: string }> = {
  EASY: { label: 'Dễ', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  MEDIUM: { label: 'Trung bình', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  HARD: { label: 'Khó', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
}

export const RISK_LEVEL_META: Record<string, { label: string; badgeClass: string }> = {
  LOW: { label: 'Thấp', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  MEDIUM: { label: 'Trung bình', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  HIGH: { label: 'Cao', badgeClass: 'bg-orange-50 text-orange-800 border-orange-200' },
  CRITICAL: { label: 'Nghiêm trọng', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
}

export const PROCTORING_ATTEMPT_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  DOING: { label: 'Đang thi', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  SUBMITTED: { label: 'Đã nộp bài', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
  CANCELLED: { label: 'Đã hủy', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
}

export const USER_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  ACTIVE: { label: 'Hoạt động', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOCKED: { label: 'Đã khóa', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  INACTIVE: { label: 'Tạm ngưng', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
}

export const VALIDATION_LIMITS = {
  REJECTION_MIN_COMMENT_CHARS: 10,
  REVOKE_MIN_REASON_CHARS: 5,
  TOTP_CODE_LENGTH: 6,
  MAX_EXCEL_SIZE_BYTES: 10 * 1024 * 1024,
  MIN_PASSWORD_CHARS: 6,
  ANSWER_LABELS: ['A', 'B', 'C', 'D', 'E', 'F'] as const,
} as const

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'exam_portal_access_token',
  REFRESH_TOKEN: 'exam_portal_refresh_token',
  USER_ROLES: 'exam_portal_roles',
  ACTIVE_SIDEBAR_COLLAPSED: 'exam_portal_sidebar_collapsed',
} as const

export const QUERY_KEYS = {
  ME: ['auth', 'me'] as const,
  SUBJECTS: ['catalog', 'subjects'] as const,
  TOPICS: (subjectId: number) => ['catalog', 'topics', subjectId] as const,
  GROUPS: ['catalog', 'groups'] as const,
  GROUP_MEMBERS: (groupId: number) => ['groups', groupId, 'members'] as const,
  QUESTIONS: ['questions'] as const,
  QUESTIONS_PAGED: (params: Record<string, string | number>) => ['questions', 'paged', params] as const,
  EXAMS: ['exams'] as const,
  EXAMS_PAGED: (params: Record<string, string | number>) => ['exams', 'paged', params] as const,
  EXAM_QUESTIONS: (examId: number) => ['exams', examId, 'questions'] as const,
  EXAM_VERSIONS: (examId: number) => ['exams', examId, 'versions'] as const,
  EXAM_RELEASES: (examId: number) => ['exams', examId, 'releases'] as const,
  APPROVAL_PENDING: ['approvals', 'pending'] as const,
  APPROVAL_REVIEWED: ['approvals', 'reviewed'] as const,
  APPROVAL_DETAIL: (examId: number) => ['approvals', 'detail', examId] as const,
  EXAM_REPORT: (examId: number) => ['reports', 'exam', examId] as const,
  PROCTORING_SUMMARY: (examId: number) => ['proctoring', 'summary', examId] as const,
  PROCTORING_EVENTS: (examId: number) => ['proctoring', 'events', examId] as const,
  USERS: ['admin', 'users'] as const,
  ROLES: ['admin', 'rbac', 'roles'] as const,
  PERMISSIONS: ['admin', 'rbac', 'permissions'] as const,
  AUDIT_LOGS: (filters: Record<string, string | number>) => ['admin', 'audit-logs', filters] as const,
} as const
