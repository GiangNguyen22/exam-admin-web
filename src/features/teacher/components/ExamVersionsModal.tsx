import { useQuery } from '@tanstack/react-query'
import { History, ShieldCheck } from 'lucide-react'
import { examApi } from '@/api/endpoints/examApi'
import { EmptyState, LoadingPanel, StatusPill } from '@/components/ui/Feedback'
import { Modal } from '@/components/ui/Modal'
import { EXAM_STATUS_META, QUERY_KEYS } from '@/config/constants'
import type { Exam } from '@/types/exam'
import { formatDateTime } from '@/utils/formatters'

export function ExamVersionsModal({
  exam,
  onClose,
}: {
  exam: Exam | null
  onClose: () => void
}) {
  const { data: versions = [], isLoading } = useQuery({
    queryKey: QUERY_KEYS.EXAM_VERSIONS(exam?.id ?? 0),
    queryFn: () => examApi.getVersions(exam!.id),
    enabled: Boolean(exam),
  })

  return (
    <Modal
      open={Boolean(exam)}
      onClose={onClose}
      title={exam ? `Lịch sử phiên bản: ${exam.code}` : 'Lịch sử phiên bản'}
      subtitle={exam?.title}
      maxWidthClass="max-w-xl"
    >
      {isLoading ? (
        <LoadingPanel label="Đang tải lịch sử phiên bản..." />
      ) : versions.length === 0 ? (
        <EmptyState icon={History} title="Chưa có lịch sử phiên bản" />
      ) : (
        <div className="space-y-3">
          {versions.map((ver) => (
            <div key={ver.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-indigo-700">v{ver.versionNo}</span>
                  <StatusPill value={ver.status} metaMap={EXAM_STATUS_META} />
                </div>
                <span className="font-mono text-[11px] text-slate-500">{formatDateTime(ver.createdAt)}</span>
              </div>
              {ver.notes && <p className="text-slate-700">{ver.notes}</p>}
              {ver.integrityTag && (
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">HMAC: {ver.integrityTag}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
