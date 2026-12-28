import { Fragment, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Save } from 'lucide-react'
import { adminApi } from '@/api/endpoints/operationsApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge, Card, CardHeader } from '@/components/ui/Card'
import { EmptyState, LoadingPanel, PageHeader } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { QUERY_KEYS } from '@/config/constants'
import { useAuth } from '@/features/auth/AuthContext'

export function RbacMatrixPage() {
  const queryClient = useQueryClient()
  const { toastSuccess, toastError } = useToast()
  const { refreshProfile } = useAuth()

  const { data: roles = [], isLoading: loadingRoles } = useQuery({
    queryKey: QUERY_KEYS.ROLES,
    queryFn: adminApi.getRoles,
  })
  const { data: permissions = [], isLoading: loadingPerms } = useQuery({
    queryKey: QUERY_KEYS.PERMISSIONS,
    queryFn: adminApi.getPermissions,
  })

  const [editsByRole, setEditsByRole] = useState<Record<number, Set<string>>>({})
  const [savingRoleId, setSavingRoleId] = useState<number | null>(null)

  const effectiveRolePermissions = useMemo(() => {
    const map: Record<number, Set<string>> = {}
    for (const r of roles) {
      map[r.id] = editsByRole[r.id] ?? new Set(r.permissions)
    }
    return map
  }, [roles, editsByRole])

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, typeof permissions>()
    for (const perm of permissions) {
      const prefix = perm.name.split(':')[0] ?? 'other'
      const list = groups.get(prefix) ?? []
      list.push(perm)
      groups.set(prefix, list)
    }
    return Array.from(groups.entries())
  }, [permissions])

  const togglePermission = (roleId: number, permName: string) => {
    setEditsByRole((prev) => {
      const base = prev[roleId] ?? effectiveRolePermissions[roleId] ?? new Set<string>()
      const current = new Set(base)
      if (current.has(permName)) current.delete(permName)
      else current.add(permName)
      return { ...prev, [roleId]: current }
    })
  }

  const handleSaveRole = async (roleId: number, roleName: string) => {
    setSavingRoleId(roleId)
    try {
      const list = Array.from(effectiveRolePermissions[roleId] ?? [])
      await adminApi.updateRolePermissions(roleId, list)
      setEditsByRole((prev) => {
        const next = { ...prev }
        delete next[roleId]
        return next
      })
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ROLES })
      await refreshProfile()
      toastSuccess(`Đã cập nhật quyền cho ${roleName}`)
    } catch (error) {
      toastError('Cập nhật RBAC thất bại', extractErrorMessage(error))
    } finally {
      setSavingRoleId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title={`Ma trận Phân quyền RBAC (${roles.length || 4} Roles × ${permissions.length || 24} Permissions)`}
        description="Cấu hình chi tiết từng quyền AOP (@RequirePermission) áp dụng trên API Backend."
      />

      {(loadingRoles || loadingPerms) ? (
        <LoadingPanel />
      ) : roles.length === 0 ? (
        <EmptyState icon={KeyRound} title="Chưa có dữ liệu phân quyền RBAC" />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader
            title="Bảng phân quyền theo nhóm chức năng"
            description="Đánh dấu quyền tương ứng và bấm Lưu ở cột từng vai trò."
          />
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Quyền (Permission)</th>
                  {roles.map((role) => (
                    <th key={role.id} className="px-4 py-3 text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <Badge className="border-indigo-200 bg-indigo-50 text-indigo-700">{role.name}</Badge>
                        <Button
                          size="sm"
                          variant="outline"
                          loading={savingRoleId === role.id}
                          onClick={() => void handleSaveRole(role.id, role.name)}
                        >
                          <Save className="h-3 w-3" />
                          Lưu
                        </Button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {groupedPermissions.map(([groupName, perms]) => (
                  <Fragment key={groupName}>
                    <tr className="bg-slate-50/90">
                      <td colSpan={roles.length + 1} className="px-4 py-2 text-xs font-bold uppercase text-slate-500">
                        Nhóm {groupName} ({perms.length})
                      </td>
                    </tr>
                    {perms.map((perm) => (
                      <tr key={perm.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-2.5">
                          <div className="font-mono text-xs font-semibold text-slate-900">{perm.name}</div>
                          {perm.description && <div className="text-xs text-slate-500">{perm.description}</div>}
                        </td>
                        {roles.map((role) => {
                          const checked = effectiveRolePermissions[role.id]?.has(perm.name) ?? false
                          return (
                            <td key={`${role.id}-${perm.id}`} className="px-4 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePermission(role.id, perm.name)}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600 cursor-pointer"
                              />
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
