import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, FileText, ScrollText, Search } from 'lucide-react'
import { adminApi } from '@/api/endpoints/operationsApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/Card'
import { EmptyState, LoadingPanel, PageHeader } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/FormControls'
import { Modal } from '@/components/ui/Modal'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { useToast } from '@/components/ui/Toast'
import { QUERY_KEYS } from '@/config/constants'
import type { AuditLogItem } from '@/types/admin'
import { formatDateTime } from '@/utils/formatters'

export function AuditLogsPage() {
  const { toastSuccess, toastError } = useToast()

  const [actionFilter, setActionFilter] = useState('')
  const [resourceTypeFilter, setResourceTypeFilter] = useState('')
  const [resourceIdFilter, setResourceIdFilter] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null)
  const [selectedMetaLog, setSelectedMetaLog] = useState<AuditLogItem | null>(null)

  const filters = {
    action: actionFilter,
    resourceType: resourceTypeFilter,
    resourceId: resourceIdFilter,
  }

  const { data: pagedData, isLoading, refetch } = useQuery({
    queryKey: QUERY_KEYS.AUDIT_LOGS({ ...filters, page: currentPage - 1, size: pageSize }),
    queryFn: () => adminApi.getAuditLogsPaged({ ...filters, page: currentPage - 1, size: pageSize }),
    placeholderData: keepPreviousData,
  })

  const paginatedLogs = pagedData?.content ?? []
  const totalItems = pagedData?.totalElements ?? 0
  const safePage = currentPage

  const handleExport = async (kind: 'excel' | 'pdf') => {
    setExporting(kind)
    try {
      const filename =
        kind === 'excel'
          ? await adminApi.exportAuditLogsExcel(filters)
          : await adminApi.exportAuditLogsPdf(filters)
      toastSuccess(`Đã tải xuống ${filename}`)
    } catch (error) {
      toastError('Xuất nhật ký thất bại', extractErrorMessage(error))
    } finally {
      setExporting(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Nhật ký Audit & Cảnh báo Bảo mật"
        description="Theo dõi truy vết hành động quan trọng, vi phạm phân quyền, MFA/Device Binding và xuất báo cáo PDF/Excel."
        actions={
          <>
            <Button variant="outline" loading={exporting === 'excel'} onClick={() => void handleExport('excel')}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Xuất Excel (.xlsx)
            </Button>
            <Button loading={exporting === 'pdf'} onClick={() => void handleExport('pdf')}>
              <FileText className="h-4 w-4" />
              Xuất PDF (.pdf)
            </Button>
          </>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <Input
            placeholder="Lọc Action (VD: exam:approve)"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value)
              setCurrentPage(1)
            }}
          />
          <Input
            placeholder="Resource Type (VD: exam, auth)"
            value={resourceTypeFilter}
            onChange={(e) => {
              setResourceTypeFilter(e.target.value)
              setCurrentPage(1)
            }}
          />
          <Input
            placeholder="Resource ID"
            value={resourceIdFilter}
            onChange={(e) => {
              setResourceIdFilter(e.target.value)
              setCurrentPage(1)
            }}
          />
          <Button variant="outline" onClick={() => void refetch()}>
            <Search className="h-4 w-4" />
            Làm mới
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <LoadingPanel label="Đang tải nhật ký Audit..." />
      ) : totalItems === 0 ? (
        <EmptyState icon={ScrollText} title="Không có bản ghi Audit nào khớp bộ lọc" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Người thực hiện</th>
                  <th className="px-4 py-3">Action / Tài nguyên</th>
                  <th className="px-4 py-3">Kết quả</th>
                  <th className="px-4 py-3">Mô tả</th>
                  <th className="px-4 py-3 text-right">Meta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                      {log.username || 'system'}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-mono font-semibold text-indigo-700">{log.action}</div>
                      {log.resourceType && (
                        <div className="text-slate-500">
                          {log.resourceType}
                          {log.resourceId ? `#${log.resourceId}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        className={
                          log.result === 'allow'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-rose-200 bg-rose-50 text-rose-700'
                        }
                      >
                        {log.result.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="max-w-md px-4 py-3 text-xs text-slate-700">
                      <p>{log.description || log.reason || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {log.meta && (
                        <Button size="sm" variant="ghost" onClick={() => setSelectedMetaLog(log)}>
                          JSON
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            totalItems={totalItems}
            currentPage={safePage}
            pageSize={pageSize}
            itemLabel="nhật ký"
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </Card>
      )}

      <Modal
        open={Boolean(selectedMetaLog)}
        onClose={() => setSelectedMetaLog(null)}
        title={selectedMetaLog ? `Chi tiết Audit #${selectedMetaLog.id}` : 'Metadata'}
      >
        <pre className="max-h-96 overflow-auto rounded-xl bg-slate-900 p-4 font-mono text-xs text-slate-100">
          {JSON.stringify(selectedMetaLog?.meta ?? {}, null, 2)}
        </pre>
      </Modal>
    </div>
  )
}
