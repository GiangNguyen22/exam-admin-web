import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ShieldOff } from 'lucide-react'
import { EmptyState, LoadingPanel } from '@/components/ui/Feedback'
import {
  canAccessNavItem,
  getDefaultRouteForRoles,
  NAV_ITEMS,
  NO_ACCESS_PATH,
} from '@/config/navigation'
import { useAuth } from '@/features/auth/AuthContext'
import { LoginPage } from '@/features/auth/LoginPage'
import { AppShell } from '@/features/layout/AppShell'

const ExamExcelImportPage = lazy(() =>
  import('@/features/teacher/ExamExcelImportPage').then((m) => ({ default: m.ExamExcelImportPage })),
)
const QuestionBankPage = lazy(() =>
  import('@/features/teacher/QuestionBankPage').then((m) => ({ default: m.QuestionBankPage })),
)
const ExamManagerPage = lazy(() =>
  import('@/features/teacher/ExamManagerPage').then((m) => ({ default: m.ExamManagerPage })),
)
const ReportsPage = lazy(() =>
  import('@/features/teacher/ReportsPage').then((m) => ({ default: m.ReportsPage })),
)
const ApprovalQueuePage = lazy(() =>
  import('@/features/approver/ApprovalQueuePage').then((m) => ({ default: m.ApprovalQueuePage })),
)
const ProctoringMonitorPage = lazy(() =>
  import('@/features/shared/ProctoringMonitorPage').then((m) => ({ default: m.ProctoringMonitorPage })),
)
const UsersGroupsPage = lazy(() =>
  import('@/features/admin/UsersGroupsPage').then((m) => ({ default: m.UsersGroupsPage })),
)
const RbacMatrixPage = lazy(() =>
  import('@/features/admin/RbacMatrixPage').then((m) => ({ default: m.RbacMatrixPage })),
)
const AuditLogsPage = lazy(() =>
  import('@/features/admin/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
)

function AccessGuard({ path, children }: { path: string; children: ReactNode }) {
  const { roles, permissions } = useAuth()
  const navItem = NAV_ITEMS.find((item) => item.path === path)
  if (!navItem || !canAccessNavItem(navItem, roles, permissions)) {
    return <Navigate to={getDefaultRouteForRoles(roles, permissions)} replace />
  }
  return <Suspense fallback={<LoadingPanel />}>{children}</Suspense>
}

function NoAccessPage() {
  return (
    <EmptyState
      icon={ShieldOff}
      title="Chưa được cấp quyền chức năng"
      description="Tài khoản của bạn hiện chưa có quyền RBAC phù hợp cho bất kỳ màn hình nào trên Cổng Quản trị. Vui lòng liên hệ Quản trị viên để cấu hình quyền."
    />
  )
}

function ProtectedShell() {
  const { isAuthenticated, isInitializing } = useAuth()

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <LoadingPanel label="Đang xác thực phiên làm việc..." />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <AppShell />
}

function RoleLandingRedirect() {
  const { roles, permissions } = useAuth()
  return <Navigate to={getDefaultRouteForRoles(roles, permissions)} replace />
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedShell />}>
        <Route index element={<RoleLandingRedirect />} />
        <Route path={NO_ACCESS_PATH} element={<NoAccessPage />} />

        <Route
          path="/teacher/import"
          element={
            <AccessGuard path="/teacher/import">
              <ExamExcelImportPage />
            </AccessGuard>
          }
        />
        <Route
          path="/teacher/questions"
          element={
            <AccessGuard path="/teacher/questions">
              <QuestionBankPage />
            </AccessGuard>
          }
        />
        <Route
          path="/teacher/exams"
          element={
            <AccessGuard path="/teacher/exams">
              <ExamManagerPage />
            </AccessGuard>
          }
        />
        <Route
          path="/reports"
          element={
            <AccessGuard path="/reports">
              <ReportsPage />
            </AccessGuard>
          }
        />

        <Route
          path="/approvals"
          element={
            <AccessGuard path="/approvals">
              <ApprovalQueuePage />
            </AccessGuard>
          }
        />

        <Route
          path="/proctoring"
          element={
            <AccessGuard path="/proctoring">
              <ProctoringMonitorPage />
            </AccessGuard>
          }
        />

        <Route
          path="/admin/users"
          element={
            <AccessGuard path="/admin/users">
              <UsersGroupsPage />
            </AccessGuard>
          }
        />
        <Route
          path="/admin/rbac"
          element={
            <AccessGuard path="/admin/rbac">
              <RbacMatrixPage />
            </AccessGuard>
          }
        />
        <Route
          path="/admin/audit-logs"
          element={
            <AccessGuard path="/admin/audit-logs">
              <AuditLogsPage />
            </AccessGuard>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
