import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, Download, FileSpreadsheet, FileText } from 'lucide-react'
import { examApi } from '@/api/endpoints/examApi'
import { reportApi } from '@/api/endpoints/operationsApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge, Card, CardHeader } from '@/components/ui/Card'
import { EmptyState, LoadingPanel, PageHeader } from '@/components/ui/Feedback'
import { SelectField } from '@/components/ui/SelectField'
import { useToast } from '@/components/ui/Toast'
import { QUERY_KEYS } from '@/config/constants'
import { formatDateTime, formatScore } from '@/utils/formatters'

const SCORE_BUCKETS = [
  { label: '0 – 2', min: 0, max: 2 },
  { label: '2 – 4', min: 2, max: 4 },
  { label: '4 – 6', min: 4, max: 6 },
  { label: '6 – 8', min: 6, max: 8 },
  { label: '8 – 10+', min: 8, max: Number.POSITIVE_INFINITY },
] as const

export function ReportsPage() {
  const { toastSuccess, toastError } = useToast()

  const { data: exams = [], isLoading: loadingExams } = useQuery({
    queryKey: QUERY_KEYS.EXAMS,
    queryFn: examApi.getExams,
  })

  const [selectedExamId, setSelectedExamId] = useState<number>(0)
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null)

  const activeExamId = selectedExamId || exams[0]?.id || 0

  const { data: report, isLoading: loadingReport } = useQuery({
    queryKey: QUERY_KEYS.EXAM_REPORT(activeExamId),
    queryFn: () => reportApi.getExamReport(activeExamId),
    enabled: activeExamId > 0,
  })

  const distribution = useMemo(() => {
    const scores = (report?.results ?? [])
      .map((r) => (r.score !== null && r.score !== undefined ? Number(r.score) : null))
      .filter((s): s is number => s !== null && !Number.isNaN(s))

    const counts = SCORE_BUCKETS.map((bucket) => ({
      label: bucket.label,
      count: scores.filter((s) =>
        bucket.max === Number.POSITIVE_INFINITY ? s >= bucket.min : s >= bucket.min && s < bucket.max,
      ).length,
    }))
    const maxCount = Math.max(1, ...counts.map((c) => c.count))
    return { counts, maxCount }
  }, [report])

  const handleExport = async (kind: 'excel' | 'pdf') => {
    if (!activeExamId) return
    setExporting(kind)
    try {
      const filename =
        kind === 'excel'
          ? await reportApi.exportExamReportExcel(activeExamId)
          : await reportApi.exportExamReportPdf(activeExamId)
      toastSuccess(`Đã tải xuống ${filename}`)
    } catch (error) {
      toastError('Xuất báo cáo thất bại', extractErrorMessage(error))
    } finally {
      setExporting(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Thống kê kết quả & Xuất báo cáo"
        description="Phân tích phổ điểm thí sinh theo từng kỳ thi và xuất tệp Excel / PDF chính thức từ Backend."
        actions={
          activeExamId > 0 && (
            <>
              <Button
                variant="outline"
                loading={exporting === 'excel'}
                onClick={() => void handleExport('excel')}
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Xuất Excel (.xlsx)
              </Button>
              <Button loading={exporting === 'pdf'} onClick={() => void handleExport('pdf')}>
                <FileText className="h-4 w-4" />
                Xuất PDF (.pdf)
              </Button>
            </>
          )
        }
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-700">Chọn kỳ thi cần thống kê:</span>
          <div className="min-w-[280px] flex-1 max-w-lg">
            <SelectField
              value={String(activeExamId || '')}
              disabled={loadingExams}
              placeholder="Chọn kỳ thi..."
              onValueChange={(val) => setSelectedExamId(Number(val))}
              options={exams.map((e) => ({
                value: String(e.id),
                label: `[${e.code}] ${e.title}`,
              }))}
            />
          </div>
        </div>
      </Card>

      {loadingReport ? (
        <LoadingPanel label="Đang tổng hợp bảng điểm..." />
      ) : !report ? (
        <EmptyState icon={BarChart3} title="Chưa có dữ liệu báo cáo" description="Chọn một đề thi để xem chi tiết." />
      ) : (
        <div className="space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Tổng lượt tham gia</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">{report.totalResults}</p>
              <p className="mt-1 text-xs text-slate-500">
                Đã nộp: <strong>{report.submittedCount}</strong> · Đang thi: {report.doingCount}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Điểm trung bình</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-indigo-700">{formatScore(report.averageScore)}</p>
              <p className="mt-1 text-xs text-slate-500">Trên tổng bài đã chấm</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Điểm cao nhất</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700">{formatScore(report.highestScore)}</p>
              <p className="mt-1 text-xs text-slate-500">Đỉnh phổ điểm kỳ thi</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Điểm thấp nhất</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-rose-700">{formatScore(report.lowestScore)}</p>
              <p className="mt-1 text-xs text-slate-500">Cần theo dõi thêm</p>
            </Card>
          </div>

          {/* Score Distribution Chart */}
          <Card>
            <CardHeader title="Phân bố phổ điểm" description={`Kỳ thi ${report.examTitle} (${report.examCode})`} />
            <div className="grid grid-cols-5 items-end gap-4 px-6 py-6">
              {distribution.counts.map((bucket) => {
                const heightPct = Math.round((bucket.count / distribution.maxCount) * 100)
                return (
                  <div key={bucket.label} className="flex flex-col items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-700">{bucket.count} bài</span>
                    <div className="flex h-36 w-full max-w-[72px] items-end rounded-lg bg-slate-100 p-1">
                      <div
                        className="w-full rounded-md bg-indigo-500 transition-all duration-300"
                        style={{ height: `${Math.max(bucket.count > 0 ? 10 : 0, heightPct)}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-slate-600">{bucket.label}</span>
                  </div>
                )
              })}
            </div>
          </Card>

          {/* Student Result Table */}
          <Card className="overflow-hidden">
            <CardHeader
              title="Danh sách kết quả thí sinh"
              actions={
                <Button size="sm" variant="outline" onClick={() => void handleExport('excel')}>
                  <Download className="h-3.5 w-3.5" />
                  Tải bảng điểm (.xlsx)
                </Button>
              }
            />
            {report.results.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Chưa có thí sinh nào nộp bài cho đề thi này.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">MSSV / Tài khoản</th>
                      <th className="px-4 py-3">Họ tên</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3">Điểm số</th>
                      <th className="px-4 py-3">Bắt đầu</th>
                      <th className="px-4 py-3">Nộp bài</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {report.results.map((row) => (
                      <tr key={row.resultId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                          {row.studentCode || row.username}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{row.studentName || row.username}</td>
                        <td className="px-4 py-3">
                          <Badge
                            className={
                              row.status === 'SUBMITTED'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }
                          >
                            {row.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-indigo-700">{formatScore(row.score)}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(row.startedAt)}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(row.submittedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
