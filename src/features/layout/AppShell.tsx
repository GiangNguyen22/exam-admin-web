import { useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { MFA_ELIGIBLE_ROLES, ROLE_META, STORAGE_KEYS, type RoleName } from '@/config/constants'
import { getAuthorizedNavItems, NAV_ITEMS, type NavItemConfig } from '@/config/navigation'
import { cn } from '@/utils/cn'
import { getInitials } from '@/utils/formatters'
import { useAuth } from '@/features/auth/AuthContext'
import { MfaSettingsModal } from '@/features/auth/MfaSettingsModal'
import { UserProfileModal } from '@/features/auth/UserProfileModal'
import { useExamWorkflowRealtime } from './useExamWorkflowRealtime'

export function AppShell() {
  const { user, roles, permissions, logout, hasAnyRole } = useAuth()
  const { pendingApprovalCount } = useExamWorkflowRealtime()
  const location = useLocation()
  const canConfigureMfa = hasAnyRole(MFA_ELIGIBLE_ROLES)

  const [collapsed, setCollapsed] = useState<boolean>(
    () => localStorage.getItem(STORAGE_KEYS.ACTIVE_SIDEBAR_COLLAPSED) === 'true',
  )
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [mfaModalOpen, setMfaModalOpen] = useState(false)

  const navItems = useMemo(
    () => getAuthorizedNavItems(roles, permissions),
    [roles, permissions],
  )

  const groupedSections = useMemo(() => {
    const groups = new Map<string, NavItemConfig[]>()
    for (const item of navItems) {
      const existing = groups.get(item.section) ?? []
      existing.push(item)
      groups.set(item.section, existing)
    }
    return Array.from(groups.entries())
  }, [navItems])

  const activeNavItem = useMemo(
    () => NAV_ITEMS.find((item) => location.pathname.startsWith(item.path)),
    [location.pathname],
  )

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SIDEBAR_COLLAPSED, String(next))
      return next
    })
  }

  const primaryRole = (roles[0] as RoleName | undefined) ?? 'TEACHER'
  const roleLabel = ROLE_META[primaryRole]?.subtitle ?? 'Admin Portal'

  const renderSidebarContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Header */}
      <div className={cn('flex h-[60px] items-center border-b border-slate-200 px-4', isCompact && 'justify-center px-2')}>
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <ShieldCheck className="h-5 w-5" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#1E3A5F]">Internal Exam</p>
              <p className="truncate text-[11px] text-slate-500">{roleLabel}</p>
            </div>
          )}
        </div>
      </div>

      {/* Grouped Navigation Links — clean white background & balanced font weights */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4">
        {groupedSections.map(([sectionTitle, items]) => (
          <div key={sectionTitle} className="space-y-1">
            {!isCompact && (
              <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-slate-400">
                {sectionTitle}
              </p>
            )}
            {items.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  title={isCompact ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors',
                      isCompact && 'justify-center px-2',
                      isActive
                        ? 'bg-indigo-50 font-semibold text-indigo-700'
                        : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-indigo-600' : 'text-slate-500',
                        )}
                      />
                      {!isCompact && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.id === 'approvals-queue' && pendingApprovalCount > 0 && (
                            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                              {pendingApprovalCount > 99 ? '99+' : pendingApprovalCount}
                            </span>
                          )}
                        </>
                      )}
                      {isCompact && item.id === 'approvals-queue' && pendingApprovalCount > 0 && (
                        <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-rose-500" />
                      )}
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Bottom User Card */}
      <div className="border-t border-slate-200 p-3">
        {(() => {
          const cardContent = (
            <>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] text-xs font-bold text-white">
                {getInitials(user?.fullName || user?.username)}
              </div>
              {!isCompact && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {user?.fullName || user?.username}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {canConfigureMfa
                      ? `${roles.join(', ')} · ${user?.mfaEnabled ? '2FA Bật' : 'Chưa bật 2FA'}`
                      : `${user?.employeeCode || user?.username} · ${roles.join(', ')}`}
                  </p>
                </div>
              )}
            </>
          )
          const cardClass = cn(
            'flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2 text-left transition-colors hover:bg-slate-100 cursor-pointer',
            isCompact && 'justify-center p-1.5',
          )
          return (
            <button type="button" onClick={() => setProfileModalOpen(true)} className={cardClass} title="Xem hồ sơ cá nhân">
              {cardContent}
            </button>
          )
        })()}
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 lg:block',
          collapsed ? 'w-[72px]' : 'w-[248px]',
        )}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[260px] border-r border-slate-200 bg-white shadow-xl">
            {renderSidebarContent(false)}
          </div>
          <div className="flex-1 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex cursor-pointer"
              aria-label="Thu gọn/mở rộng thanh bên"
            >
              {collapsed ? <PanelLeftOpen className="h-4.5 w-4.5" /> : <PanelLeftClose className="h-4.5 w-4.5" />}
            </button>

            <div className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-sm">
              <span className="font-medium text-slate-500">{activeNavItem?.breadcrumbGroup ?? 'Hệ thống'}</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold text-slate-900">{activeNavItem?.label ?? 'Tổng quan'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {roles.map((role) => {
              const meta = ROLE_META[role as RoleName]
              return (
                <Badge key={role} className={cn('hidden sm:inline-flex', meta?.badgeClass)}>
                  {meta?.label ?? role}
                </Badge>
              )
            })}
            {canConfigureMfa && (
              <Button variant="outline" size="sm" onClick={() => setMfaModalOpen(true)} className="hidden md:inline-flex">
                Bảo mật 2FA
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      <UserProfileModal
        open={profileModalOpen}
        canConfigureMfa={canConfigureMfa}
        onClose={() => setProfileModalOpen(false)}
        onOpenMfa={() => setMfaModalOpen(true)}
        onLogout={logout}
      />

      {canConfigureMfa && (
        <MfaSettingsModal open={mfaModalOpen} onClose={() => setMfaModalOpen(false)} />
      )}
    </div>
  )
}
