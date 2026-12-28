import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  Copy,
  Database,
  Eye,
  FilePlus2,
  FolderKanban,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { catalogApi } from '@/api/endpoints/catalogApi'
import { examApi } from '@/api/endpoints/examApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/Card'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { DateTimePicker } from '@/components/ui/DateTimePicker'
import { EmptyState, LoadingPanel, PageHeader, StatusPill } from '@/components/ui/Feedback'
import { FieldLabel, Input } from '@/components/ui/FormControls'
import { Modal } from '@/components/ui/Modal'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { ProtectedImage } from '@/components/ui/ProtectedImage'
import { SelectField } from '@/components/ui/SelectField'
import { useToast } from '@/components/ui/Toast'
import {
  EXAM_STATUS,
  EXAM_STATUS_META,
  PERMISSIONS,
  QUERY_KEYS,
  RELEASE_STATUS_META,
  VALIDATION_LIMITS,
} from '@/config/constants'
import { useAuth } from '@/features/auth/AuthContext'
import type { Exam, ExamQuestion, ExamQuestionCreateRequest, ExamRelease, ExamUpdateRequest } from '@/types/exam'
import { cn } from '@/utils/cn'
import { formatDateTime, fromLocalIsoInput, toLocalIsoInput } from '@/utils/formatters'
import { BankQuestionPickerModal } from './components/BankQuestionPickerModal'
import { EditExamModal, ExamQuestionEditorModal } from './components/ExamDraftModals'
import { ExamVersionsModal } from './components/ExamVersionsModal'

export function ExamManagerPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toastSuccess, toastError } = useToast()
  const confirm = useConfirm()
  const { hasPermission } = useAuth()
  const canCreateExam = hasPermission(PERMISSIONS.EXAM_CREATE)
  const canGenerateExam = hasPermission(PERMISSIONS.EXAM_GENERATE)
  const canSubmitReview = hasPermission(PERMISSIONS.EXAM_SUBMIT_REVIEW)
  const canDeleteExam = hasPermission(PERMISSIONS.EXAM_DELETE)
  const canReleaseExam = hasPermission(PERMISSIONS.EXAM_RELEASE)
  const canRevokeExam = hasPermission(PERMISSIONS.EXAM_REVOKE)
  const canAddExamQuestion = hasPermission(PERMISSIONS.QUESTION_CREATE)
  const canUpdateExamQuestion = hasPermission(PERMISSIONS.QUESTION_UPDATE)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [scheduleFilter, setScheduleFilter] = useState<'ALL' | 'ACTIVE' | 'ENDED'>('ALL')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const { data: pagedExams, isLoading } = useQuery({
    queryKey: QUERY_KEYS.EXAMS_PAGED({
      search: search.trim(),
      status: statusFilter,
      schedule: scheduleFilter,
      page: currentPage - 1,
      size: pageSize,
    }),
    queryFn: () =>
      examApi.getExamsPaged({
        search,
        status: statusFilter,
        schedule: scheduleFilter,
        page: currentPage - 1,
        size: pageSize,
      }),
    placeholderData: keepPreviousData,
  })
  const paginatedExams = pagedExams?.content ?? []
  const totalExamItems = pagedExams?.totalElements ?? 0
  const safePage = currentPage
  const { data: subjects = [] } = useQuery({
    queryKey: QUERY_KEYS.SUBJECTS,
    queryFn: catalogApi.getSubjects,
  })
  const { data: groups = [] } = useQuery({
    queryKey: QUERY_KEYS.GROUPS,
    queryFn: catalogApi.getGroups,
  })

  // Generate Exam Modal
  const [generateOpen, setGenerateOpen] = useState(false)
  const [genTitle, setGenTitle] = useState('')
  const [genSubjectId, setGenSubjectId] = useState<number>(0)
  const [genTopicId, setGenTopicId] = useState<number | null>(null)
  const [genDuration, setGenDuration] = useState('45')
  const [genScore, setGenScore] = useState('1')
  const [genMaxScore, setGenMaxScore] = useState('')
  const [genMaxAttempts, setGenMaxAttempts] = useState('1')
  const [genStartTime, setGenStartTime] = useState('')
  const [genEndTime, setGenEndTime] = useState('')
  const [genEasy, setGenEasy] = useState('5')
  const [genMedium, setGenMedium] = useState('5')
  const [genHard, setGenHard] = useState('2')
  const [genGroups, setGenGroups] = useState<number[]>([])
  const [generating, setGenerating] = useState(false)

  const { data: genTopics = [] } = useQuery({
    queryKey: QUERY_KEYS.TOPICS(genSubjectId),
    queryFn: () => catalogApi.getTopicsBySubject(genSubjectId),
    enabled: generateOpen && genSubjectId > 0,
  })

  // Questions Inspector + Draft Create/Edit Modal
  const [inspectExam, setInspectExam] = useState<Exam | null>(null)
  const [inspectQuestions, setInspectQuestions] = useState<ExamQuestion[]>([])
  const [loadingInspect, setLoadingInspect] = useState(false)
  const [examFormOpen, setExamFormOpen] = useState(false)
  const [editingExam, setEditingExam] = useState<Exam | null>(null)
  const [savingExamEdit, setSavingExamEdit] = useState(false)
  const [questionEditorOpen, setQuestionEditorOpen] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState<ExamQuestion | null>(null)
  const [savingQuestionEdit, setSavingQuestionEdit] = useState(false)
  const [bankPickerOpen, setBankPickerOpen] = useState(false)
  const [addingFromBank, setAddingFromBank] = useState(false)
  const [versionsTarget, setVersionsTarget] = useState<Exam | null>(null)

  // Release & Revoke Modal
  const [releaseExamTarget, setReleaseExamTarget] = useState<Exam | null>(null)
  const [existingReleases, setExistingReleases] = useState<ExamRelease[]>([])
  const [releaseGroupIds, setReleaseGroupIds] = useState<number[]>([])
  const [releaseStart, setReleaseStart] = useState('')
  const [releaseEnd, setReleaseEnd] = useState('')
  const [revokeReason, setRevokeReason] = useState('')
  const [singleRevokeTarget, setSingleRevokeTarget] = useState<ExamRelease | null>(null)
  const [singleRevokeReason, setSingleRevokeReason] = useState('')
  const [releasing, setReleasing] = useState(false)

  const handleSaveExamForm = async (examId: number | null, payload: ExamUpdateRequest) => {
    setSavingExamEdit(true)
    try {
      if (examId !== null) {
        await examApi.updateExam(examId, payload)
        toastSuccess('Đã cập nhật thông tin đề thi')
      } else {
        const created = await examApi.createExam(payload)
        toastSuccess(`Đã tạo đề nháp "${created.title}" (${created.code})`)
      }
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      setExamFormOpen(false)
      setEditingExam(null)
    } catch (error) {
      toastError(examId !== null ? 'Cập nhật đề thi thất bại' : 'Tạo đề thi thất bại', extractErrorMessage(error))
    } finally {
      setSavingExamEdit(false)
    }
  }

  const handleAddQuestionsFromBank = async (payload: ExamQuestionCreateRequest[]) => {
    if (!inspectExam || payload.length === 0) return
    setAddingFromBank(true)
    try {
      await examApi.createExamQuestionsBatch(inspectExam.id, payload)
      const refreshed = await examApi.getExamQuestions(inspectExam.id)
      setInspectQuestions(refreshed)
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      setBankPickerOpen(false)
      toastSuccess(`Đã thêm ${payload.length} câu hỏi từ Ngân hàng vào đề`)
    } catch (error) {
      toastError('Thêm câu hỏi thất bại', extractErrorMessage(error))
    } finally {
      setAddingFromBank(false)
    }
  }

  const handleSaveExamQuestion = async (payload: ExamQuestionCreateRequest, existingQuestionId?: number) => {
    if (!inspectExam) return
    setSavingQuestionEdit(true)
    try {
      if (existingQuestionId) {
        await examApi.updateExamQuestion(inspectExam.id, existingQuestionId, payload)
        toastSuccess('Đã cập nhật câu hỏi trong đề thi')
      } else {
        await examApi.createExamQuestion(inspectExam.id, payload)
        toastSuccess('Đã thêm câu hỏi mới vào đề thi')
      }
      const refreshed = await examApi.getExamQuestions(inspectExam.id)
      setInspectQuestions(refreshed)
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      setQuestionEditorOpen(false)
      setEditingQuestion(null)
    } catch (error) {
      toastError('Lưu câu hỏi thất bại', extractErrorMessage(error))
    } finally {
      setSavingQuestionEdit(false)
    }
  }

  const openQuestionsModal = async (exam: Exam) => {
    setInspectExam(exam)
    setLoadingInspect(true)
    try {
      const qs = await examApi.getExamQuestions(exam.id)
      setInspectQuestions(qs)
    } catch (error) {
      toastError('Không thể tải câu hỏi', extractErrorMessage(error))
    } finally {
      setLoadingInspect(false)
    }
  }

  const handleSubmitReview = async (exam: Exam) => {
    if (exam.totalQuestions <= 0) {
      toastError('Đề thi chưa có câu hỏi', 'Vui lòng thêm ít nhất 1 câu hỏi trước khi gửi duyệt.')
      return
    }
    const accepted = await confirm({
      title: 'Gửi đề thi đi phê duyệt?',
      description: `Sau khi gửi "${exam.title}" (${exam.code}), đề thi sẽ được khóa chỉnh sửa để Người kiểm duyệt thẩm định.`,
      confirmLabel: 'Gửi duyệt ngay',
      variant: 'primary',
    })
    if (!accepted) return
    try {
      await examApi.submitForReview(exam.id)
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      toastSuccess(`Đã gửi duyệt đề "${exam.title}"`)
    } catch (error) {
      toastError('Gửi duyệt thất bại', extractErrorMessage(error))
    }
  }

  const handleVerifyIntegrity = async (exam: Exam) => {
    try {
      const verify = await examApi.verifyIntegrity(exam.id)
      if (verify.valid) {
        toastSuccess('Toàn vẹn HMAC-SHA256 hợp lệ', `Phiên bản v${verify.versionNo} chưa bị chỉnh sửa.`)
      } else {
        toastError('Cảnh báo toàn vẹn', 'Chữ ký HMAC không khớp!')
      }
    } catch (error) {
      toastError('Kiểm tra toàn vẹn thất bại', extractErrorMessage(error))
    }
  }

  const handleDeleteExam = async (exam: Exam) => {
    const accepted = await confirm({
      title: 'Xóa đề thi?',
      description: `Bạn có chắc chắn muốn xóa đề "${exam.title}" (${exam.code})? Thao tác này không thể hoàn tác.`,
      confirmLabel: 'Xóa đề thi',
      variant: 'danger',
    })
    if (!accepted) return
    try {
      await examApi.deleteExam(exam.id)
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      toastSuccess('Đã xóa đề thi')
    } catch (error) {
      toastError('Xóa đề thất bại', extractErrorMessage(error))
    }
  }

  const handleCloneExam = async (exam: Exam) => {
    const accepted = await confirm({
      title: 'Nhân bản thành đề nháp mới?',
      description: `Hệ thống sẽ tạo một đề nháp mới (DRAFT) sao chép cấu hình và toàn bộ ${exam.totalQuestions} câu hỏi từ "${exam.title}" (${exam.code}). Đề gốc và chữ ký/lịch sử duyệt sẽ giữ nguyên.`,
      confirmLabel: 'Nhân bản đề thi',
      variant: 'primary',
    })
    if (!accepted) return
    try {
      const cloned = await examApi.cloneExam(exam.id)
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      toastSuccess(
        `Đã nhân bản thành đề nháp mới (${cloned.code})`,
        `Sao chép ${cloned.totalQuestions} câu hỏi từ ${exam.code}. Bạn có thể sửa và gửi duyệt lại.`,
      )
    } catch (error) {
      toastError('Nhân bản đề thất bại', extractErrorMessage(error))
    }
  }

  const openReleaseModal = async (exam: Exam) => {
    setReleaseExamTarget(exam)
    setReleaseGroupIds(exam.groupIds ?? [])
    setReleaseStart(toLocalIsoInput(exam.startTime))
    setReleaseEnd(toLocalIsoInput(exam.endTime))
    setRevokeReason('')
    setSingleRevokeTarget(null)
    setSingleRevokeReason('')
    try {
      const releases = await examApi.getReleasesByExam(exam.id)
      setExistingReleases(releases)
    } catch {
      setExistingReleases([])
    }
  }

  const handleRevokeSingleRelease = async () => {
    if (!releaseExamTarget || !singleRevokeTarget) return
    if (singleRevokeReason.trim().length < VALIDATION_LIMITS.REVOKE_MIN_REASON_CHARS) {
      toastError(
        'Lý do quá ngắn',
        `Nhập tối thiểu ${VALIDATION_LIMITS.REVOKE_MIN_REASON_CHARS} ký tự để thu hồi ca phát hành.`,
      )
      return
    }
    setReleasing(true)
    try {
      await examApi.revokeRelease(singleRevokeTarget.id, singleRevokeReason.trim())
      const allReleases = await examApi.getReleasesByExam(releaseExamTarget.id)
      setExistingReleases(allReleases)
      setSingleRevokeTarget(null)
      setSingleRevokeReason('')
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      toastSuccess(`Đã thu hồi ca thi của nhóm ${singleRevokeTarget.groupName}`)
    } catch (error) {
      toastError('Thu hồi ca thi thất bại', extractErrorMessage(error))
    } finally {
      setReleasing(false)
    }
  }

  const handleReleaseSubmit = async () => {
    if (!releaseExamTarget) return
    const activeGroupIds = new Set(
      existingReleases
        .filter((r) => RELEASE_STATUS_META[r.status]?.active)
        .map((r) => r.groupId),
    )
    const targetGroups = releaseGroupIds.filter((id) => !activeGroupIds.has(id))
    if (targetGroups.length === 0) {
      toastError('Chưa chọn nhóm lớp mới', 'Vui lòng chọn ít nhất một nhóm sinh viên chưa phát hành.')
      return
    }
    setReleasing(true)
    try {
      const created = await examApi.releaseExam(releaseExamTarget.id, {
        groupIds: targetGroups,
        startTime: fromLocalIsoInput(releaseStart),
        endTime: fromLocalIsoInput(releaseEnd),
      })
      const allReleases = await examApi.getReleasesByExam(releaseExamTarget.id)
      setExistingReleases(allReleases)
      setReleaseExamTarget((prev) =>
        prev
          ? {
              ...prev,
              status: created[0]?.status ?? prev.status,
              releaseStatus: created[0]?.status ?? prev.releaseStatus,
            }
          : null,
      )
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      toastSuccess(`Đã phát hành đề "${releaseExamTarget.title}" cho ${created.length} nhóm lớp`)
    } catch (error) {
      toastError('Phát hành thất bại', extractErrorMessage(error))
    } finally {
      setReleasing(false)
    }
  }

  const handleRevokeAll = async () => {
    if (!releaseExamTarget) return
    if (revokeReason.trim().length < VALIDATION_LIMITS.REVOKE_MIN_REASON_CHARS) {
      toastError('Lý do quá ngắn', `Nhập tối thiểu ${VALIDATION_LIMITS.REVOKE_MIN_REASON_CHARS} ký tự để thu hồi phát hành.`)
      return
    }
    const accepted = await confirm({
      title: 'Thu hồi phát hành đề thi?',
      description: `Thao tác này sẽ thu hồi toàn bộ đợt phát hành đang mở của "${releaseExamTarget.title}" và hủy các lượt đang làm bài.`,
      confirmLabel: 'Xác nhận thu hồi',
      variant: 'danger',
    })
    if (!accepted) return
    setReleasing(true)
    try {
      const updated = await examApi.revokeAllReleases(releaseExamTarget.id, revokeReason.trim())
      setExistingReleases(updated)
      setRevokeReason('')
      setReleaseExamTarget((prev) =>
        prev ? { ...prev, status: EXAM_STATUS.REVOKED, releaseStatus: EXAM_STATUS.REVOKED } : null,
      )
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      toastSuccess('Đã thu hồi phát hành đề thi')
    } catch (error) {
      toastError('Thu hồi thất bại', extractErrorMessage(error))
    } finally {
      setReleasing(false)
    }
  }

  const handleGenerateExam = async () => {
    const duration = Number(genDuration)
    const score = Number(genScore)
    const parsedMaxScore = genMaxScore.trim() ? Number(genMaxScore) : null
    const maxAtt = Number(genMaxAttempts || '1')
    const easy = Number(genEasy || '0')
    const medium = Number(genMedium || '0')
    const hard = Number(genHard || '0')

    if (!genTitle.trim()) {
      toastError('Thiếu tiêu đề đề thi')
      return
    }
    if (!genDuration.trim() || !Number.isFinite(duration) || duration < 1) {
      toastError('Thời lượng phải tối thiểu 1 phút')
      return
    }
    if (!genScore.trim() || !Number.isFinite(score) || score <= 0) {
      toastError('Điểm mỗi câu phải lớn hơn 0')
      return
    }
    if (parsedMaxScore !== null && (!Number.isFinite(parsedMaxScore) || parsedMaxScore < 0.1)) {
      toastError('Thang điểm quy đổi tối thiểu là 0.1')
      return
    }
    if (!Number.isFinite(maxAtt) || maxAtt < 1) {
      toastError('Số lượt tối đa phải lớn hơn hoặc bằng 1')
      return
    }
    if (genStartTime && genEndTime && genEndTime <= genStartTime) {
      toastError('Thời gian đóng thi phải sau thời gian mở thi')
      return
    }
    if (easy + medium + hard <= 0) {
      toastError('Số câu hỏi phải lớn hơn 0')
      return
    }
    setGenerating(true)
    try {
      await examApi.generateExam({
        title: genTitle.trim(),
        durationMinutes: duration,
        scorePerQuestion: score,
        maxScore: parsedMaxScore,
        subjectId: genSubjectId || null,
        topicId: genTopicId,
        easyCount: easy,
        mediumCount: medium,
        hardCount: hard,
        startTime: fromLocalIsoInput(genStartTime),
        endTime: fromLocalIsoInput(genEndTime),
        maxAttempts: maxAtt,
        groupIds: genGroups,
      })
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      setGenerateOpen(false)
      setGenTitle('')
      setGenTopicId(null)
      setGenStartTime('')
      setGenEndTime('')
      setGenMaxScore('')
      toastSuccess('Đã sinh đề thi tự động từ ngân hàng câu hỏi')
    } catch (error) {
      toastError('Sinh đề thất bại', extractErrorMessage(error))
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Quản lý Đề thi & Phát hành"
        description="Theo dõi vòng đời Maker–Checker, kiểm tra chữ ký toàn vẹn HMAC-SHA256 và phát hành đề tới các nhóm lớp."
        actions={
          <>
            {canGenerateExam && (
              <Button
                variant="outline"
                onClick={() => {
                  setGenSubjectId(subjects[0]?.id ?? 0)
                  setGenTopicId(null)
                  setGenerateOpen(true)
                }}
              >
                <Sparkles className="h-4 w-4" />
                Sinh đề từ Ngân hàng
              </Button>
            )}
            {canCreateExam && (
              <Button
                variant="outline"
                onClick={() => {
                  setEditingExam(null)
                  setExamFormOpen(true)
                }}
              >
                <FilePlus2 className="h-4 w-4" />
                Tạo đề thủ công
              </Button>
            )}
            {canCreateExam && (
              <Button onClick={() => navigate('/teacher/import')}>
                <Plus className="h-4 w-4" />
                Import Excel
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-5 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm theo mã đề hoặc tiêu đề..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setCurrentPage(1)
              }}
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { id: 'ALL', label: 'Tất cả thời gian' },
                { id: 'ACTIVE', label: 'Lịch thi (Sắp / Đang mở)' },
                { id: 'ENDED', label: 'Đã kết thúc' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setScheduleFilter(opt.id)
                  setCurrentPage(1)
                }}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  scheduleFilter === opt.id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {['', ...Object.values(EXAM_STATUS)].map((st) => {
            const active = statusFilter === st
            return (
              <button
                key={st || 'ALL'}
                type="button"
                onClick={() => {
                  setStatusFilter(st)
                  setCurrentPage(1)
                }}
                className={cn(
                  'rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  active
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                )}
              >
                {st ? EXAM_STATUS_META[st]?.label ?? st : !statusFilter && !search.trim() && scheduleFilter === 'ALL' ? `Tất cả (${totalExamItems})` : 'Tất cả'}
              </button>
            )
          })}
        </div>
      </Card>

      {isLoading ? (
        <LoadingPanel label="Đang tải danh sách đề thi..." />
      ) : totalExamItems === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="Chưa có đề thi phù hợp"
          description="Tạo đề mới từ Excel hoặc sinh ngẫu nhiên từ ngân hàng câu hỏi."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Mã đề</th>
                  <th className="px-4 py-3">Tiêu đề &amp; Cấu hình</th>
                  <th className="px-4 py-3">Trạng thái đề</th>
                  <th className="px-4 py-3">Đợt phát hành</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedExams.map((exam) => {
                  const canSubmit = EXAM_STATUS_META[exam.status]?.editable
                  const isApprovedOnly = exam.status === EXAM_STATUS.APPROVED
                  const isActiveReleased =
                    exam.status === EXAM_STATUS.SCHEDULED || exam.status === EXAM_STATUS.RELEASED
                  const isClosed = exam.status === EXAM_STATUS.CLOSED
                  const isRevoked = exam.status === EXAM_STATUS.REVOKED
                  const showReleaseControls = isApprovedOnly || isActiveReleased || isClosed || isRevoked
                  return (
                    <tr key={exam.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">
                        <div>{exam.code}</div>
                        <button
                          type="button"
                          onClick={() => setVersionsTarget(exam)}
                          className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline cursor-pointer"
                          title="Xem lịch sử phiên bản"
                        >
                          <History className="h-3 w-3" />v{exam.versionNo ?? 1}
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">{exam.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {exam.totalQuestions} câu · {exam.durationMinutes} phút ·{' '}
                          {exam.maxScore != null ? `Thang ${exam.maxScore}đ` : `${exam.scorePerQuestion}đ/câu`}
                          {exam.showAnswersAfterSubmit ? ' · Xem đáp án' : ''}
                        </p>
                        {(exam.createdAt || exam.updatedAt) && (
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                            {exam.createdAt ? `Tạo: ${formatDateTime(exam.createdAt)}` : ''}
                            {exam.createdAt && exam.updatedAt && exam.updatedAt !== exam.createdAt ? ' · ' : ''}
                            {exam.updatedAt && exam.updatedAt !== exam.createdAt
                              ? `Cập nhật: ${formatDateTime(exam.updatedAt)}`
                              : ''}
                          </p>
                        )}
                        {exam.latestReviewComment && (
                          <p className="mt-1 text-xs font-medium text-amber-700">
                            Phản hồi duyệt: &ldquo;{exam.latestReviewComment}&rdquo;
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusPill value={exam.status} metaMap={EXAM_STATUS_META} />
                      </td>
                      <td className="px-4 py-3.5">
                        {exam.releaseStatus ? (
                          <StatusPill value={exam.releaseStatus} metaMap={RELEASE_STATUS_META} />
                        ) : (
                          <span className="text-xs text-slate-400">Chưa phát hành</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => void openQuestionsModal(exam)}>
                            <Eye className="h-3.5 w-3.5" />
                            Xem câu hỏi
                          </Button>
                          {canSubmit && canCreateExam && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingExam(exam)
                                setExamFormOpen(true)
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Sửa đề
                            </Button>
                          )}
                          {canSubmit && canSubmitReview && (
                            <Button size="sm" onClick={() => void handleSubmitReview(exam)}>
                              <Send className="h-3.5 w-3.5" />
                              Gửi duyệt
                            </Button>
                          )}
                          {showReleaseControls && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => void handleVerifyIntegrity(exam)}>
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                                HMAC
                              </Button>
                              {isApprovedOnly && (canReleaseExam || canRevokeExam) && (
                                <Button
                                  size="sm"
                                  variant={canReleaseExam ? 'success' : 'outline'}
                                  onClick={() => void openReleaseModal(exam)}
                                >
                                  {canReleaseExam && canRevokeExam
                                    ? 'Phát hành / Thu hồi'
                                    : canReleaseExam
                                      ? 'Phát hành'
                                      : 'Thu hồi'}
                                </Button>
                              )}
                              {isActiveReleased && (canReleaseExam || canRevokeExam) && (
                                <Button size="sm" variant="outline" onClick={() => void openReleaseModal(exam)}>
                                  <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                                  {canRevokeExam && !canReleaseExam ? 'Thu hồi' : 'Quản lý / Thu hồi'}
                                </Button>
                              )}
                              {isClosed && canReleaseExam && (
                                <Button size="sm" variant="outline" onClick={() => void openReleaseModal(exam)}>
                                  Phát hành ca mới
                                </Button>
                              )}
                              {isRevoked && (canReleaseExam || canRevokeExam) && (
                                <Button size="sm" variant="ghost" onClick={() => void openReleaseModal(exam)}>
                                  Lịch sử phát hành
                                </Button>
                              )}
                            </>
                          )}
                          {!canSubmit && canCreateExam && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleCloneExam(exam)}
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Nhân bản
                            </Button>
                          )}
                          {canSubmit && canDeleteExam && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() => void handleDeleteExam(exam)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            totalItems={totalExamItems}
            currentPage={safePage}
            pageSize={pageSize}
            itemLabel="đề thi"
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </Card>
      )}

      {/* Inspect Questions Modal */}
      <Modal
        open={Boolean(inspectExam)}
        onClose={() => setInspectExam(null)}
        title={inspectExam ? `${inspectExam.code} — ${inspectExam.title}` : 'Chi tiết câu hỏi'}
        subtitle={inspectExam ? `${inspectQuestions.length} câu hỏi · ${inspectExam.durationMinutes} phút` : undefined}
        maxWidthClass="max-w-3xl"
        footer={
          inspectExam && EXAM_STATUS_META[inspectExam.status]?.editable && canAddExamQuestion ? (
            <>
              <Button variant="outline" onClick={() => setInspectExam(null)}>
                Đóng
              </Button>
              <Button variant="outline" onClick={() => setBankPickerOpen(true)}>
                <Database className="h-4 w-4" />
                Chọn từ Ngân hàng
              </Button>
              <Button
                onClick={() => {
                  setEditingQuestion(null)
                  setQuestionEditorOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                Thêm câu hỏi
              </Button>
            </>
          ) : undefined
        }
      >
        {loadingInspect ? (
          <LoadingPanel />
        ) : inspectQuestions.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Đề thi chưa có câu hỏi nào.</p>
        ) : (
          <div className="space-y-3">
            {inspectQuestions.map((q, idx) => {
              const isEditableExam = Boolean(inspectExam && EXAM_STATUS_META[inspectExam.status]?.editable)
              return (
                <div key={q.examQuestionId} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      Câu {idx + 1}. {q.content}
                    </p>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge>{q.score}đ</Badge>
                      {isEditableExam && canUpdateExamQuestion && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingQuestion(q)
                            setQuestionEditorOpen(true)
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <ProtectedImage
                    src={q.imageUrl}
                    alt={`Hình minh họa câu ${idx + 1}`}
                    className="mt-2.5 max-h-40 rounded-lg border border-slate-200 bg-white object-contain"
                    placeholderClassName="mt-2.5 h-28 w-40"
                  />
                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {q.answers.map((ans, aIdx) => (
                      <div
                        key={ans.id}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs',
                          ans.correct
                            ? 'border-emerald-200 bg-emerald-50 font-semibold text-emerald-800'
                            : 'border-slate-200 bg-white text-slate-700',
                        )}
                      >
                        {ans.correct && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                        <span>
                          {String.fromCharCode(65 + aIdx)}. {ans.content}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Modal>

      <EditExamModal
        key={`${examFormOpen ? 'open' : 'closed'}-${editingExam?.id ?? 'new'}`}
        open={examFormOpen}
        exam={editingExam}
        groups={groups}
        saving={savingExamEdit}
        onClose={() => {
          setExamFormOpen(false)
          setEditingExam(null)
        }}
        onSave={handleSaveExamForm}
      />

      <BankQuestionPickerModal
        key={`${bankPickerOpen ? 'open' : 'closed'}-${inspectExam?.id ?? 0}`}
        open={bankPickerOpen}
        exam={inspectExam}
        existingQuestions={inspectQuestions}
        subjects={subjects}
        saving={addingFromBank}
        onClose={() => setBankPickerOpen(false)}
        onAddBatch={handleAddQuestionsFromBank}
      />

      <ExamVersionsModal exam={versionsTarget} onClose={() => setVersionsTarget(null)} />

      <ExamQuestionEditorModal
        key={`${questionEditorOpen ? 'open' : 'closed'}-${editingQuestion?.examQuestionId ?? 'new'}`}
        open={questionEditorOpen}
        examScorePerQuestion={inspectExam?.scorePerQuestion ?? 0.5}
        question={editingQuestion}
        subjects={subjects}
        saving={savingQuestionEdit}
        onClose={() => {
          setQuestionEditorOpen(false)
          setEditingQuestion(null)
        }}
        onSave={handleSaveExamQuestion}
      />

      {/* Generate Random Exam Modal */}
      <Modal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        title="Sinh đề tự động từ Ngân hàng câu hỏi"
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setGenerateOpen(false)}>
              Hủy
            </Button>
            <Button loading={generating} onClick={handleGenerateExam}>
              Sinh đề thi
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FieldLabel label="Tiêu đề đề thi" required>
            <Input value={genTitle} onChange={(e) => setGenTitle(e.target.value)} placeholder="VD: Đề thi giữa kỳ K18" />
          </FieldLabel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldLabel label="Môn học">
              <SelectField
                value={String(genSubjectId)}
                onValueChange={(val) => {
                  setGenSubjectId(Number(val))
                  setGenTopicId(null)
                }}
                options={[
                  { value: '0', label: 'Ngẫu nhiên tất cả' },
                  ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
                ]}
              />
            </FieldLabel>
            <FieldLabel label="Chủ đề (tùy chọn)">
              <SelectField
                value={genTopicId ? String(genTopicId) : ''}
                disabled={genSubjectId <= 0}
                placeholder={genSubjectId > 0 ? 'Tất cả chủ đề' : 'Chọn môn học trước'}
                onValueChange={(val) => setGenTopicId(val ? Number(val) : null)}
                options={[
                  { value: '', label: 'Tất cả chủ đề' },
                  ...genTopics.map((t) => ({ value: String(t.id), label: t.name })),
                ]}
              />
            </FieldLabel>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FieldLabel label="Thời lượng (phút)">
              <Input type="number" min={1} value={genDuration} onChange={(e) => setGenDuration(e.target.value)} />
            </FieldLabel>
            <FieldLabel label="Điểm / câu">
              <Input type="number" min={0.01} step="any" value={genScore} onChange={(e) => setGenScore(e.target.value)} />
            </FieldLabel>
            <FieldLabel label="Số lượt tối đa">
              <Input type="number" min={1} value={genMaxAttempts} onChange={(e) => setGenMaxAttempts(e.target.value)} />
            </FieldLabel>
          </div>
          <FieldLabel label="Thang điểm quy đổi (tùy chọn — VD: 10)">
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={0.1}
                step="any"
                placeholder="Để trống = cộng thẳng điểm từng câu; nhập 10 = tự quy đổi về thang 10"
                value={genMaxScore}
                onChange={(e) => setGenMaxScore(e.target.value)}
              />
              <Button
                type="button"
                variant={genMaxScore.trim() === '10' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setGenMaxScore((prev) => (prev.trim() === '10' ? '' : '10'))}
              >
                Thang 10
              </Button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {genMaxScore.trim() && Number.isFinite(Number(genMaxScore)) && Number(genMaxScore) > 0
                ? `Hệ thống quy đổi điểm tổng về thang ${Number(genMaxScore)} dù số lượng câu lẻ (VD: 60 câu).`
                : 'Nếu để trống, tổng điểm đề = (số câu) × (Điểm / câu).'}
            </p>
          </FieldLabel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldLabel label="Mở thi từ (tùy chọn)">
              <DateTimePicker value={genStartTime} onChange={setGenStartTime} placeholder="Chọn giờ mở thi..." />
            </FieldLabel>
            <FieldLabel label="Đóng thi lúc (tùy chọn)">
              <DateTimePicker value={genEndTime} onChange={setGenEndTime} placeholder="Chọn giờ đóng thi..." />
            </FieldLabel>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FieldLabel label="Số câu Dễ">
              <Input type="number" min={0} value={genEasy} onChange={(e) => setGenEasy(e.target.value)} />
            </FieldLabel>
            <FieldLabel label="Số câu Trung bình">
              <Input type="number" min={0} value={genMedium} onChange={(e) => setGenMedium(e.target.value)} />
            </FieldLabel>
            <FieldLabel label="Số câu Khó">
              <Input type="number" min={0} value={genHard} onChange={(e) => setGenHard(e.target.value)} />
            </FieldLabel>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700">Nhóm lớp áp dụng</p>
            <div className="flex flex-wrap gap-1.5">
              {groups.map((g) => {
                const selected = genGroups.includes(g.id)
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      setGenGroups((prev) => (prev.includes(g.id) ? prev.filter((x) => x !== g.id) : [...prev, g.id]))
                    }
                    className={cn(
                      'rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer',
                      selected ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600',
                    )}
                  >
                    {g.name}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </Modal>

      {/* Release & Revoke Modal */}
      <Modal
        open={Boolean(releaseExamTarget)}
        onClose={() => setReleaseExamTarget(null)}
        title={
          releaseExamTarget
            ? releaseExamTarget.status === EXAM_STATUS.REVOKED
              ? `Lịch sử phát hành (Đã thu hồi): ${releaseExamTarget.title}`
              : releaseExamTarget.status === EXAM_STATUS.CLOSED
                ? `Phát hành ca mới & Lịch sử: ${releaseExamTarget.title}`
                : releaseExamTarget.status === EXAM_STATUS.RELEASED || releaseExamTarget.status === EXAM_STATUS.SCHEDULED
                  ? `Quản lý phát hành & Thu hồi: ${releaseExamTarget.title}`
                  : `Phát hành đề: ${releaseExamTarget.title}`
            : 'Phát hành đề thi'
        }
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-5">
          {releaseExamTarget?.status === EXAM_STATUS.REVOKED ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 space-y-1">
              <p>
                Phiên bản đề thi này đã bị thu hồi và không thể phát hành lại. Vui lòng tạo phiên bản/đề thi mới nếu
                cần tổ chức lại.
              </p>
              {existingReleases.every((r) => !r.revokeReason) && releaseExamTarget.latestReviewComment && (
                <p className="text-rose-700">Lý do: {releaseExamTarget.latestReviewComment}</p>
              )}
            </div>
          ) : canReleaseExam ? (
            <>
              <div>
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  {existingReleases.some((r) => RELEASE_STATUS_META[r.status]?.active)
                    ? 'Phát hành bổ sung cho nhóm lớp chưa mở thi'
                    : 'Chọn nhóm lớp được phép dự thi'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {groups.map((g) => {
                    const alreadyActive = existingReleases.some(
                      (r) => r.groupId === g.id && RELEASE_STATUS_META[r.status]?.active,
                    )
                    const checked = releaseGroupIds.includes(g.id) && !alreadyActive
                    return (
                      <button
                        key={g.id}
                        type="button"
                        disabled={alreadyActive}
                        onClick={() =>
                          setReleaseGroupIds((prev) =>
                            prev.includes(g.id) ? prev.filter((x) => x !== g.id) : [...prev, g.id],
                          )
                        }
                        className={cn(
                          'rounded-lg border px-3 py-1.5 text-xs font-semibold',
                          alreadyActive
                            ? 'cursor-not-allowed border-emerald-200 bg-emerald-50 text-emerald-700 opacity-85'
                            : checked
                              ? 'cursor-pointer border-indigo-300 bg-indigo-50 text-indigo-700'
                              : 'cursor-pointer border-slate-200 text-slate-600',
                        )}
                      >
                        {g.name} ({g.memberCount}){alreadyActive ? ' · Đã phát hành' : ''}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FieldLabel label="Thời gian mở đề">
                  <DateTimePicker
                    value={releaseStart}
                    onChange={setReleaseStart}
                    placeholder="Chọn giờ mở đề..."
                  />
                </FieldLabel>
                <FieldLabel label="Thời gian đóng đề">
                  <DateTimePicker
                    value={releaseEnd}
                    onChange={setReleaseEnd}
                    placeholder="Chọn giờ đóng đề..."
                  />
                </FieldLabel>
              </div>

              <Button className="w-full" variant="success" loading={releasing} onClick={handleReleaseSubmit}>
                {existingReleases.some((r) => RELEASE_STATUS_META[r.status]?.active)
                  ? 'Phát hành bổ sung cho nhóm đã chọn'
                  : 'Xác nhận Phát hành đề thi'}
              </Button>
            </>
          ) : null}

          {existingReleases.length > 0 && (
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <h4 className="text-xs font-bold text-slate-800">Lịch sử phát hành hiện có</h4>
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {existingReleases.map((rel) => {
                  const canRevokeSingle = Boolean(RELEASE_STATUS_META[rel.status]?.active)
                  const isSelectedSingle = singleRevokeTarget?.id === rel.id
                  return (
                    <div
                      key={rel.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-slate-900">{rel.groupName}</span>
                          <span className="ml-2 text-slate-500">
                            {formatDateTime(rel.startTime)} → {formatDateTime(rel.endTime)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusPill value={rel.status} metaMap={RELEASE_STATUS_META} />
                          {canRevokeSingle && canRevokeExam && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-rose-600 hover:bg-rose-50"
                              onClick={() => {
                                setSingleRevokeTarget(isSelectedSingle ? null : rel)
                                setSingleRevokeReason('')
                              }}
                            >
                              Thu hồi ca này
                            </Button>
                          )}
                        </div>
                      </div>
                      {rel.status === EXAM_STATUS.REVOKED && rel.revokeReason && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                          <span className="font-semibold">Lý do thu hồi:</span> {rel.revokeReason}
                        </div>
                      )}
                      {isSelectedSingle && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2">
                          <Input
                            placeholder={`Lý do thu hồi nhóm ${rel.groupName} (>= ${VALIDATION_LIMITS.REVOKE_MIN_REASON_CHARS} ký tự)...`}
                            value={singleRevokeReason}
                            onChange={(e) => setSingleRevokeReason(e.target.value)}
                            className="flex-1 text-xs"
                          />
                          <Button size="sm" variant="danger" loading={releasing} onClick={handleRevokeSingleRelease}>
                            Xác nhận
                          </Button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {canRevokeExam &&
            (releaseExamTarget?.status === EXAM_STATUS.APPROVED ||
              existingReleases.some((r) => RELEASE_STATUS_META[r.status]?.active)) && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-2.5">
                <FieldLabel
                  label={
                    releaseExamTarget?.status === EXAM_STATUS.APPROVED && existingReleases.length === 0
                      ? `Thu hồi đề đã duyệt (khóa vĩnh viễn phiên bản này — tối thiểu ${VALIDATION_LIMITS.REVOKE_MIN_REASON_CHARS} ký tự)`
                      : `Thu hồi toàn bộ phát hành (tối thiểu ${VALIDATION_LIMITS.REVOKE_MIN_REASON_CHARS} ký tự)`
                  }
                >
                  <Input
                    placeholder="Nhập lý do thu hồi..."
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                  />
                </FieldLabel>
                <Button size="sm" variant="danger" loading={releasing} onClick={handleRevokeAll}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  {releaseExamTarget?.status === EXAM_STATUS.APPROVED && existingReleases.length === 0
                    ? 'Thu hồi đề thi'
                    : 'Thu hồi phát hành'}
                </Button>
              </div>
            )}
        </div>
      </Modal>
    </div>
  )
}
