import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  History,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { approvalApi } from '@/api/endpoints/approvalApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge, Card, CardHeader } from '@/components/ui/Card'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { EmptyState, LoadingPanel, PageHeader, StatusPill } from '@/components/ui/Feedback'
import { FieldLabel, Input, Textarea } from '@/components/ui/FormControls'
import { ProtectedImage } from '@/components/ui/ProtectedImage'
import { useToast } from '@/components/ui/Toast'
import { DIFFICULTY_META, EXAM_STATUS, EXAM_STATUS_META, PERMISSIONS, QUERY_KEYS, VALIDATION_LIMITS } from '@/config/constants'
import { useAuth } from '@/features/auth/AuthContext'
import { cn } from '@/utils/cn'
import { formatDateTime } from '@/utils/formatters'

type QueueTab = 'PENDING' | 'REVIEWED'

export function ApprovalQueuePage() {
  const queryClient = useQueryClient()
  const { toastSuccess, toastError } = useToast()
  const confirm = useConfirm()
  const { hasPermission, hasAnyPermission } = useAuth()
  const canReviewExam = hasPermission(PERMISSIONS.EXAM_REVIEW)
  const canApproveExam = hasPermission(PERMISSIONS.EXAM_APPROVE)
  const canRejectExam = hasPermission(PERMISSIONS.EXAM_REJECT)
  const canRequestChanges = hasAnyPermission([PERMISSIONS.EXAM_REJECT, PERMISSIONS.EXAM_REVIEW])

  const [tab, setTab] = useState<QueueTab>('PENDING')
  const [search, setSearch] = useState('')
  const [selectedExamId, setSelectedExamId] = useState<number>(0)
  const [comment, setComment] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [acting, setActing] = useState(false)

  const { data: pendingExams = [], isLoading: loadingPending } = useQuery({
    queryKey: QUERY_KEYS.APPROVAL_PENDING,
    queryFn: approvalApi.getPendingExams,
  })

  const { data: reviewedExams = [], isLoading: loadingReviewed } = useQuery({
    queryKey: QUERY_KEYS.APPROVAL_REVIEWED,
    queryFn: approvalApi.getReviewedExams,
  })

  const activeList = useMemo(() => {
    const source = tab === 'PENDING' ? pendingExams : reviewedExams
    const q = search.trim().toLowerCase()
    if (!q) return source
    return source.filter((item) => item.title.toLowerCase().includes(q) || item.code.toLowerCase().includes(q))
  }, [tab, pendingExams, reviewedExams, search])

  const activeExamId = useMemo(() => {
    if (activeList.some((e) => e.id === selectedExamId)) return selectedExamId
    return activeList[0]?.id ?? 0
  }, [activeList, selectedExamId])

  const { data: detail, isLoading: loadingDetail } = useQuery({
    queryKey: QUERY_KEYS.APPROVAL_DETAIL(activeExamId),
    queryFn: () => approvalApi.getExamForReview(activeExamId),
    enabled: activeExamId > 0,
  })

  const invalidateApprovalQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.APPROVAL_PENDING }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.APPROVAL_REVIEWED }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.APPROVAL_DETAIL(activeExamId) }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS }),
    ])
  }

  const handleStartReview = async () => {
    if (!activeExamId) return
    setActing(true)
    try {
      await approvalApi.startReview(activeExamId, comment.trim() || undefined)
      await invalidateApprovalQueries()
      toastSuccess('Đã chuyển sang trạng thái Đang thẩm định (IN_REVIEW)')
    } catch (error) {
      toastError('Không thể bắt đầu thẩm định', extractErrorMessage(error))
    } finally {
      setActing(false)
    }
  }

  const handleApprove = async () => {
    if (!activeExamId || !exam) return
    const accepted = await confirm({
      title: 'Phê duyệt & ký HMAC đề thi?',
      description: `Đề "${exam.title}" (${exam.code} · v${exam.versionNo ?? 1}) sẽ được khóa chỉnh sửa và ký niêm phong HMAC-SHA256. Sau khi phê duyệt không thể hoàn tác về bản nháp.`,
      confirmLabel: 'Xác nhận phê duyệt',
      variant: 'success',
    })
    if (!accepted) return
    setActing(true)
    try {
      await approvalApi.approveExam(activeExamId, {
        comment: comment.trim() || undefined,
        otpCode: otpCode.trim() || undefined,
      })
      setComment('')
      setOtpCode('')
      await invalidateApprovalQueries()
      toastSuccess('Đã phê duyệt & ký HMAC-SHA256 thành công')
    } catch (error) {
      toastError('Phê duyệt thất bại', extractErrorMessage(error))
    } finally {
      setActing(false)
    }
  }

  const handleNegativeDecision = async (action: 'REJECT' | 'CHANGES') => {
    if (!activeExamId) return
    if (comment.trim().length < VALIDATION_LIMITS.REJECTION_MIN_COMMENT_CHARS) {
      toastError(
        'Nhận xét quá ngắn',
        `Quy chuẩn Maker–Checker yêu cầu tối thiểu ${VALIDATION_LIMITS.REJECTION_MIN_COMMENT_CHARS} ký tự lý do.`,
      )
      return
    }
    if (action === 'REJECT') {
      const accepted = await confirm({
        title: 'Từ chối đề thi này?',
        description: 'Đề thi sau khi bị từ chối sẽ chuyển sang trạng thái Từ chối và không thể chỉnh sửa tiếp.',
        confirmLabel: 'Xác nhận từ chối',
        variant: 'danger',
      })
      if (!accepted) return
    }
    setActing(true)
    try {
      if (action === 'REJECT') {
        await approvalApi.rejectExam(activeExamId, comment.trim())
        toastSuccess('Đã từ chối đề thi')
      } else {
        await approvalApi.requestChanges(activeExamId, comment.trim())
        toastSuccess('Đã yêu cầu giảng viên chỉnh sửa đề thi')
      }
      setComment('')
      await invalidateApprovalQueries()
    } catch (error) {
      toastError('Thao tác thất bại', extractErrorMessage(error))
    } finally {
      setActing(false)
    }
  }

  const handleVerifyIntegrity = async () => {
    if (!activeExamId) return
    try {
      const res = await approvalApi.verifyIntegrity(activeExamId)
      if (res.valid) {
        toastSuccess('Chữ ký HMAC-SHA256 hợp lệ', `Tag: ${res.integrityTag?.slice(0, 20)}...`)
      } else {
        toastError('Toàn vẹn dữ liệu không khớp!')
      }
    } catch (error) {
      toastError('Chưa có chữ ký toàn vẹn hoặc kiểm tra lỗi', extractErrorMessage(error))
    }
  }

  const exam = detail?.exam
  const canDecide =
    exam?.status === EXAM_STATUS.SUBMITTED || exam?.status === EXAM_STATUS.IN_REVIEW

  return (
    <div>
      <PageHeader
        title="Hàng chờ Phê duyệt Đề thi (Maker–Checker)"
        description="Rà soát độc lập nội dung câu hỏi, kiểm chứng chữ ký HMAC-SHA256 và phê duyệt phát hành."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Pane: Queue List */}
        <Card className="flex flex-col xl:col-span-4">
          <div className="border-b border-slate-100 p-4 space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTab('PENDING')}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  tab === 'PENDING' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                Chờ duyệt ({pendingExams.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('REVIEWED')}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  tab === 'REVIEWED' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                Đã xử lý ({reviewedExams.length})
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Tìm mã đề hoặc tiêu đề..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="max-h-[700px] flex-1 space-y-2 overflow-y-auto p-3">
            {(loadingPending || loadingReviewed) ? (
              <LoadingPanel />
            ) : activeList.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title={tab === 'PENDING' ? 'Không có đề thi chờ duyệt' : 'Chưa có lịch sử duyệt'}
              />
            ) : (
              activeList.map((item) => {
                const isSelected = item.id === activeExamId
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedExamId(item.id)}
                    className={cn(
                      'w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer',
                      isSelected
                        ? 'border-indigo-300 bg-indigo-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-indigo-700">{item.code}</span>
                      <StatusPill value={item.status} metaMap={EXAM_STATUS_META} />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.totalQuestions} câu · {item.durationMinutes} phút · v{item.versionNo ?? 1}
                    </p>
                  </button>
                )
              })
            )}
          </div>
        </Card>

        {/* Right Pane: Inspection & Decision Workbench */}
        <div className="space-y-5 xl:col-span-8">
          {!activeExamId ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Chọn một đề thi bên trái để thẩm định"
              description="Chi tiết câu hỏi, lịch sử phiên bản và bảng ký duyệt sẽ hiển thị tại đây."
            />
          ) : loadingDetail || !detail || !exam ? (
            <LoadingPanel label="Đang tải hồ sơ đề thi..." />
          ) : (
            <>
              {/* Metadata & Integrity Header */}
              <Card>
                <CardHeader
                  title={`${exam.code} — ${exam.title}`}
                  description={`Thời lượng ${exam.durationMinutes} phút · ${exam.totalQuestions} câu hỏi · ${exam.maxScore != null ? `Thang ${exam.maxScore}đ` : `${exam.scorePerQuestion}đ/câu`} · Phiên bản v${exam.versionNo ?? 1}${exam.showAnswersAfterSubmit ? ' · Cho xem đáp án sau nộp' : ''}`}
                  actions={
                    <>
                      <StatusPill value={exam.status} metaMap={EXAM_STATUS_META} />
                      {detail.integritySigned && (
                        <Button size="sm" variant="outline" onClick={() => void handleVerifyIntegrity()}>
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          Xác thực HMAC
                        </Button>
                      )}
                      {canReviewExam && exam.status === EXAM_STATUS.SUBMITTED && (
                        <Button size="sm" variant="secondary" loading={acting} onClick={() => void handleStartReview()}>
                          <Play className="h-3.5 w-3.5" />
                          Bắt đầu thẩm định
                        </Button>
                      )}
                    </>
                  }
                />

                {/* Maker-Checker Decision Panel */}
                {canDecide && (canApproveExam || canRequestChanges || canRejectExam) && (
                  <div className="border-b border-slate-100 bg-slate-50/70 p-5 space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <FieldLabel
                        className="md:col-span-2"
                        label={`Nhận xét thẩm định (Bắt buộc >= ${VALIDATION_LIMITS.REJECTION_MIN_COMMENT_CHARS} ký tự nếu Yêu cầu sửa / Từ chối)`}
                      >
                        <Textarea
                          rows={2}
                          className="min-h-[64px]"
                          placeholder="Ghi chú nội dung cần chỉnh sửa hoặc lý do duyệt..."
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                        />
                      </FieldLabel>
                      <FieldLabel
                        label="Mã OTP 2FA (nếu tài khoản bật MFA)"
                        hint="Để trống nếu chưa kích hoạt MFA"
                      >
                        <Input
                          inputMode="numeric"
                          maxLength={VALIDATION_LIMITS.TOTP_CODE_LENGTH}
                          className="font-mono tracking-widest"
                          placeholder="123456"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        />
                      </FieldLabel>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {canApproveExam && (
                        <Button variant="success" loading={acting} onClick={() => void handleApprove()}>
                          <CheckCircle2 className="h-4 w-4" />
                          Phê duyệt &amp; Ký HMAC
                        </Button>
                      )}
                      {canRequestChanges && (
                        <Button
                          variant="outline"
                          loading={acting}
                          onClick={() => void handleNegativeDecision('CHANGES')}
                        >
                          <RotateCcw className="h-4 w-4 text-amber-600" />
                          Yêu cầu chỉnh sửa
                        </Button>
                      )}
                      {canRejectExam && (
                        <Button
                          variant="danger"
                          loading={acting}
                          onClick={() => void handleNegativeDecision('REJECT')}
                        >
                          <XCircle className="h-4 w-4" />
                          Từ chối đề thi
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {/* Question List for Audit */}
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900">
                      Danh sách câu hỏi ({detail.questions.length})
                    </h4>
                    <span className="text-xs text-slate-500">Đáp án đúng được đánh dấu màu xanh lá</span>
                  </div>
                  <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
                    {detail.questions.map((q, idx) => (
                      <div key={q.examQuestionId} className="rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">
                            Câu {idx + 1}. {q.content}
                          </p>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {q.difficulty && <StatusPill value={q.difficulty} metaMap={DIFFICULTY_META} />}
                            <Badge className="border-slate-200 bg-slate-50 text-slate-700">{q.score}đ</Badge>
                          </div>
                        </div>
                        <ProtectedImage
                          src={q.imageUrl}
                          alt={`Hình minh họa câu ${idx + 1}`}
                          className="mt-2.5 max-h-40 rounded-lg border border-slate-200 bg-slate-50 object-contain"
                          placeholderClassName="mt-2.5 h-28 w-40"
                        />
                        <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {q.answers.map((ans, aIdx) => (
                            <div
                              key={ans.id}
                              className={cn(
                                'flex items-start gap-2 rounded-lg border px-3 py-2 text-xs',
                                ans.correct
                                  ? 'border-emerald-200 bg-emerald-50 font-semibold text-emerald-800'
                                  : 'border-slate-200 bg-slate-50/70 text-slate-700',
                              )}
                            >
                              {ans.correct && <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                              <span>
                                {String.fromCharCode(65 + aIdx)}. {ans.content}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    {detail.questions.length === 0 && (
                      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>Đề thi này chưa có câu hỏi nào.</span>
                      </div>
                    )}
                  </div>
                </div>
              </Card>

              {/* Approval Decision History */}
              {detail.approvals.length > 0 && (
                <Card>
                  <CardHeader
                    title="Lịch sử Kiểm duyệt & Chữ ký phiên bản"
                    actions={<History className="h-4 w-4 text-slate-400" />}
                  />
                  <div className="divide-y divide-slate-100 px-5">
                    {detail.approvals.map((app) => (
                      <div key={app.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-xs">
                        <div>
                          <span className="font-bold text-slate-900">{app.decision}</span>
                          <span className="mx-2 text-slate-400">·</span>
                          <span className="text-slate-600">
                            {app.approverFullName || app.approverUsername || 'Hệ thống'}
                          </span>
                          {app.comment && <p className="mt-1 text-slate-700">&ldquo;{app.comment}&rdquo;</p>}
                        </div>
                        <div className="text-right font-mono text-[11px] text-slate-500">
                          <div>{formatDateTime(app.decidedAt)}</div>
                          {app.integrityTag && <div className="text-emerald-700">HMAC: {app.integrityTag.slice(0, 14)}…</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
