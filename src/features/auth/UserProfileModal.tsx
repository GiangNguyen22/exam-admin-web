import { ShieldCheck, User as UserIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { ROLE_META, USER_STATUS_META, type RoleName } from '@/config/constants'
import { getInitials } from '@/utils/formatters'
import { useAuth } from './AuthContext'

export function UserProfileModal({
  open,
  canConfigureMfa,
  onClose,
  onOpenMfa,
  onLogout,
}: {
  open: boolean
  canConfigureMfa: boolean
  onClose: () => void
  onOpenMfa: () => void
  onLogout: () => void
}) {
  const { user, roles } = useAuth()
  const statusMeta = USER_STATUS_META[user?.status ?? 'ACTIVE']

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hồ sơ cá nhân"
      subtitle="Thông tin tài khoản đang đăng nhập trên Cổng Quản trị Web"
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onLogout}>
            Đăng xuất
          </Button>
          {canConfigureMfa && (
            <Button
              onClick={() => {
                onClose()
                onOpenMfa()
              }}
            >
              <ShieldCheck className="h-4 w-4" />
              Cấu hình 2FA
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] text-sm font-bold text-white">
            {getInitials(user?.fullName || user?.username)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900">{user?.fullName || user?.username || '—'}</p>
            <p className="truncate font-mono text-xs text-slate-500">@{user?.username || '—'}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {roles.map((r) => (
                <Badge key={r} className={ROLE_META[r as RoleName]?.badgeClass}>
                  {ROLE_META[r as RoleName]?.label ?? r}
                </Badge>
              ))}
              <Badge className={statusMeta?.badgeClass}>{statusMeta?.label ?? user?.status ?? 'Hoạt động'}</Badge>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white text-xs">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-slate-500">Email</span>
            <span className="font-medium text-slate-800">{user?.email || 'Chưa cập nhật'}</span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-slate-500">Số điện thoại</span>
            <span className="font-medium text-slate-800">{user?.phone || 'Chưa cập nhật'}</span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-slate-500">Mã cán bộ / nhân viên</span>
            <span className="font-mono font-medium text-slate-800">{user?.employeeCode || '—'}</span>
          </div>
          {canConfigureMfa && (
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Bảo mật 2 lớp (TOTP 2FA)</span>
              <Badge className={user?.mfaEnabled ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'}>
                {user?.mfaEnabled ? 'Đã bật' : 'Chưa bật'}
              </Badge>
            </div>
          )}
        </div>

        {!canConfigureMfa && (
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            <UserIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>Xác thực hai lớp (TOTP 2FA) chỉ áp dụng cho vai trò ADMIN và APPROVER.</span>
          </div>
        )}
      </div>
    </Modal>
  )
}
