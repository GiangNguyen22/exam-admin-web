import { downloadAttachment, httpClient, unwrapApi } from '../httpClient'
import type { AuditLogItem, PermissionItem, RoleItem, UserCreateRequest, UserUpdateRequest } from '@/types/admin'
import type { PageResponse } from '@/types/api'
import type { UserProfile } from '@/types/auth'
import type { ExamReport, ProctoringEvent, ProctoringSummary } from '@/types/report'

export const reportApi = {
  getExamReport: (examId: number) => unwrapApi<ExamReport>(httpClient.get(`/api/results/exams/${examId}/report`)),

  exportExamReportExcel: (examId: number) =>
    downloadAttachment(`/api/results/exams/${examId}/report/export/excel`, `exam-report-${examId}.xlsx`),

  exportExamReportPdf: (examId: number) =>
    downloadAttachment(`/api/results/exams/${examId}/report/export/pdf`, `exam-report-${examId}.pdf`),
}

export const proctoringApi = {
  getSummary: (examId: number) =>
    unwrapApi<ProctoringSummary>(httpClient.get(`/api/exams/${examId}/proctoring-events/summary`)),

  getEvents: (examId: number) =>
    unwrapApi<ProctoringEvent[]>(httpClient.get(`/api/exams/${examId}/proctoring-events`)),

  sendAlertToStudent: (examId: number, studentId: number, payload: { message: string; severity: 'WARNING' | 'CRITICAL' }) =>
    unwrapApi<unknown>(httpClient.post(`/api/exams/${examId}/proctoring-events/students/${studentId}/alert`, payload)),
}

export const adminApi = {
  getUsers: () => unwrapApi<UserProfile[]>(httpClient.get('/api/users')),

  createUser: (payload: UserCreateRequest) => unwrapApi<UserProfile>(httpClient.post('/api/users', payload)),

  updateUser: (userId: number, payload: UserUpdateRequest) =>
    unwrapApi<UserProfile>(httpClient.put(`/api/users/${userId}`, payload)),

  lockUser: (userId: number) => unwrapApi<UserProfile>(httpClient.put(`/api/users/${userId}/lock`)),

  unlockUser: (userId: number) => unwrapApi<UserProfile>(httpClient.put(`/api/users/${userId}/unlock`)),

  updateUserRoles: (userId: number, roles: string[]) =>
    unwrapApi<UserProfile>(httpClient.put(`/api/users/${userId}/roles`, { roles })),

  getRoles: () => unwrapApi<RoleItem[]>(httpClient.get('/api/rbac/roles')),

  getPermissions: () => unwrapApi<PermissionItem[]>(httpClient.get('/api/rbac/permissions')),

  updateRolePermissions: (roleId: number, permissions: string[]) =>
    unwrapApi<RoleItem>(httpClient.put(`/api/rbac/roles/${roleId}/permissions`, { permissions })),

  getAuditLogs: (params: { action?: string; resourceType?: string; resourceId?: string }) => {
    const query = buildAuditParams(params)
    return unwrapApi<AuditLogItem[]>(httpClient.get('/api/audit-logs', { params: query }))
  },

  getAuditLogsPaged: (params: {
    action?: string
    resourceType?: string
    resourceId?: string
    page: number
    size: number
  }) => {
    const query = { ...buildAuditParams(params), page: params.page, size: params.size }
    return unwrapApi<PageResponse<AuditLogItem>>(httpClient.get('/api/audit-logs/paged', { params: query }))
  },

  exportAuditLogsExcel: (params: { action?: string; resourceType?: string; resourceId?: string }) =>
    downloadAttachment('/api/audit-logs/export/excel', 'audit-logs.xlsx', { params: buildAuditParams(params) }),

  exportAuditLogsPdf: (params: { action?: string; resourceType?: string; resourceId?: string }) =>
    downloadAttachment('/api/audit-logs/export/pdf', 'audit-logs.pdf', { params: buildAuditParams(params) }),
}

function buildAuditParams(params: { action?: string; resourceType?: string; resourceId?: string }) {
  const clean: Record<string, string | number> = {}
  if (params.action?.trim()) clean.action = params.action.trim()
  if (params.resourceType?.trim()) clean.resourceType = params.resourceType.trim()
  if (params.resourceId?.trim() && !Number.isNaN(Number(params.resourceId))) {
    clean.resourceId = Number(params.resourceId)
  }
  return clean
}
