import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Send,
  Trash2,
  Upload,
} from 'lucide-react'
import { catalogApi } from '@/api/endpoints/catalogApi'
import { examApi } from '@/api/endpoints/examApi'
import { extractErrorMessage, extractFieldErrors } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge, Card, CardHeader } from '@/components/ui/Card'
import { DateTimePicker } from '@/components/ui/DateTimePicker'
import { EmptyState, PageHeader, StatusPill } from '@/components/ui/Feedback'
import { FieldLabel, Input } from '@/components/ui/FormControls'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { DIFFICULTY_META, QUERY_KEYS, QUESTION_TYPE_LABELS, VALIDATION_LIMITS } from '@/config/constants'
import { downloadExamImportTemplate, parseExamExcelFile } from '@/services/excel/examExcelService'
import type { ExamQuestionCreateRequest } from '@/types/exam'
import type { ParsedExamExcelRow, Topic } from '@/types/question'
import { cn } from '@/utils/cn'
import { formatFileSize, fromLocalIsoInput } from '@/utils/formatters'

type PreviewFilter = 'ALL' | 'VALID' | 'ERROR'

interface FormErrors {
  title?: string
  durationMinutes?: string
  scorePerQuestion?: string
  maxScore?: string
  maxAttempts?: string
  endTime?: string
  excelFile?: string
}

interface CreatedExamSummary {
  id: number
  code: string
  title: string
  questionCount: number
  submittedForReview: boolean
}

export function ExamExcelImportPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toastSuccess, toastError } = useToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const titleInputRef = useRef<HTMLInputElement | null>(null)

  const { data: subjects = [] } = useQuery({
    queryKey: QUERY_KEYS.SUBJECTS,
    queryFn: catalogApi.getSubjects,
  })
  const { data: groups = [] } = useQuery({
    queryKey: QUERY_KEYS.GROUPS,
    queryFn: catalogApi.getGroups,
  })

  const [title, setTitle] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('45')
  const [scorePerQuestion, setScorePerQuestion] = useState('1')
  const [maxScore, setMaxScore] = useState('')
  const [maxAttempts, setMaxAttempts] = useState('1')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([])
  const [shuffleQuestions, setShuffleQuestions] = useState(true)
  const [shuffleAnswers, setShuffleAnswers] = useState(true)
  const [showAnswersAfterSubmit, setShowAnswersAfterSubmit] = useState(false)
  const [submitReviewImmediately, setSubmitReviewImmediately] = useState(false)

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [parsedRows, setParsedRows] = useState<ParsedExamExcelRow[]>([])
  const [filterMode, setFilterMode] = useState<PreviewFilter>('ALL')
  const [dragActive, setDragActive] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({})
  const [createdSummary, setCreatedSummary] = useState<CreatedExamSummary | null>(null)

  const clearFieldError = (field: keyof FormErrors) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  const stats = useMemo(() => {
    const valid = parsedRows.filter((r) => r.isValid).length
    return { total: parsedRows.length, valid, invalid: parsedRows.length - valid }
  }, [parsedRows])

  const scoringPreview = useMemo(() => {
    const defaultWeight = Number(scorePerQuestion)
    const safeDefault = Number.isFinite(defaultWeight) && defaultWeight > 0 ? defaultWeight : 0
    const validRows = parsedRows.filter((r) => r.isValid)
    const totalWeight = validRows.reduce((sum, r) => sum + (r.score ?? safeDefault), 0)
    const customScoreRows = validRows.filter((r) => r.score !== null && r.score > 0).length
    const scaleTarget = maxScore.trim() ? Number(maxScore) : null
    const validScale = scaleTarget !== null && Number.isFinite(scaleTarget) && scaleTarget > 0 ? scaleTarget : null
    return {
      questionCount: validRows.length,
      totalWeight: Number(totalWeight.toFixed(2)),
      customScoreRows,
      scaleTarget: validScale,
    }
  }, [maxScore, parsedRows, scorePerQuestion])

  const rowSequenceMap = useMemo(() => {
    const map = new Map<ParsedExamExcelRow, number>()
    parsedRows.forEach((row, index) => {
      map.set(row, index + 1)
    })
    return map
  }, [parsedRows])

  const filteredRows = useMemo(() => {
    if (filterMode === 'VALID') return parsedRows.filter((r) => r.isValid)
    if (filterMode === 'ERROR') return parsedRows.filter((r) => !r.isValid)
    return parsedRows
  }, [filterMode, parsedRows])

  const toggleGroup = (id: number) => {
    setSelectedGroupIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const handleFilePicked = async (file: File | null) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      toastError('Định dạng không hỗ trợ', 'Vui lòng chọn tệp Excel định dạng .xlsx.')
      return
    }
    if (file.size > VALIDATION_LIMITS.MAX_EXCEL_SIZE_BYTES) {
      toastError('Tệp quá lớn', 'Dung lượng tệp tối đa là 10MB.')
      return
    }

    setParsing(true)
    try {
      const topicsBySubject: Record<number, Topic[]> = {}
      await Promise.all(
        subjects.map(async (s) => {
          try {
            topicsBySubject[s.id] = await catalogApi.getTopicsBySubject(s.id)
          } catch {
            topicsBySubject[s.id] = []
          }
        }),
      )

      const result = await parseExamExcelFile(file, subjects, topicsBySubject)
      setSelectedFile(file)
      setParsedRows(result.rows)
      setFilterMode(result.errorCount > 0 ? 'ERROR' : 'ALL')
      clearFieldError('excelFile')
      toastSuccess(`Đã phân tích ${result.rows.length} dòng`, `${result.validCount} hợp lệ, ${result.errorCount} dòng lỗi.`)
    } catch (error) {
      toastError('Không thể đọc tệp Excel', extractErrorMessage(error))
    } finally {
      setParsing(false)
    }
  }

  const clearSelectedFile = () => {
    setSelectedFile(null)
    setParsedRows([])
    setFilterMode('ALL')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const validateBeforeSubmit = (): boolean => {
    const nextErrors: FormErrors = {}
    const parsedDuration = Number(durationMinutes)
    const parsedScore = Number(scorePerQuestion)
    const parsedMaxScore = maxScore.trim() ? Number(maxScore) : null
    const parsedMaxAttempts = Number(maxAttempts)

    if (!title.trim()) {
      nextErrors.title = 'Vui lòng nhập tiêu đề đề thi.'
    }
    if (!durationMinutes.trim() || !Number.isFinite(parsedDuration) || parsedDuration < 1) {
      nextErrors.durationMinutes = 'Thời lượng tối thiểu 1 phút.'
    }
    if (!scorePerQuestion.trim() || !Number.isFinite(parsedScore) || parsedScore <= 0) {
      nextErrors.scorePerQuestion = 'Điểm phải lớn hơn 0.'
    }
    if (parsedMaxScore !== null && (!Number.isFinite(parsedMaxScore) || parsedMaxScore < 0.1)) {
      nextErrors.maxScore = 'Thang điểm quy đổi tối thiểu là 0.1.'
    }
    if (!maxAttempts.trim() || !Number.isFinite(parsedMaxAttempts) || parsedMaxAttempts < 1) {
      nextErrors.maxAttempts = 'Số lượt tối thiểu là 1.'
    }
    if (startTime && endTime && endTime <= startTime) {
      nextErrors.endTime = 'Thời gian đóng thi phải sau thời gian mở thi.'
    }
    if (!selectedFile) {
      nextErrors.excelFile = 'Vui lòng chọn tệp Excel (.xlsx) chứa danh sách câu hỏi.'
    } else if (stats.valid === 0) {
      nextErrors.excelFile = 'Tệp Excel chưa có câu hỏi hợp lệ nào để lưu.'
    }

    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.title) {
        titleInputRef.current?.focus()
      }
      toastError('Thông tin chưa đầy đủ', 'Vui lòng kiểm tra các trường được đánh dấu đỏ.')
      return false
    }
    return true
  }

  const resetForm = () => {
    setTitle('')
    setStartTime('')
    setEndTime('')
    setSelectedGroupIds([])
    setShowAnswersAfterSubmit(false)
    setSubmitReviewImmediately(false)
    setFieldErrors({})
    clearSelectedFile()
  }

  const handleSaveExamWithQuestions = async () => {
    if (!validateBeforeSubmit()) {
      return
    }
    const validRows = parsedRows.filter((r) => r.isValid && r.subjectId !== null)

    setSaving(true)
    try {
      const parsedMaxScore = maxScore.trim() ? Number(maxScore) : null
      const createdExam = await examApi.createExam({
        title: title.trim(),
        durationMinutes: Number(durationMinutes),
        scorePerQuestion: Number(scorePerQuestion),
        maxScore: parsedMaxScore,
        maxAttempts: Number(maxAttempts),
        startTime: fromLocalIsoInput(startTime),
        endTime: fromLocalIsoInput(endTime),
        shuffleQuestions,
        shuffleAnswers,
        showAnswersAfterSubmit,
        groupIds: selectedGroupIds,
      })

      const payload: ExamQuestionCreateRequest[] = validRows.map((row, index) => ({
        subjectId: row.subjectId as number,
        topicId: row.topicId,
        content: row.content,
        type: row.type,
        difficulty: row.difficulty,
        orderIndex: index + 1,
        score: row.score ?? Number(scorePerQuestion),
        answers: row.answers.map((ans) => ({
          content: ans.content,
          correct: ans.correct,
          explanation: ans.explanation || null,
        })),
      }))

      await examApi.createExamQuestionsBatch(createdExam.id, payload)

      if (submitReviewImmediately) {
        await examApi.submitForReview(createdExam.id)
      }

      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      toastSuccess(
        `Đã tạo đề "${createdExam.title}" với ${payload.length} câu hỏi`,
        submitReviewImmediately ? 'Đề thi đã được gửi sang hàng chờ phê duyệt.' : 'Đề thi đã được lưu dưới dạng Bản nháp.',
      )
      setCreatedSummary({
        id: createdExam.id,
        code: createdExam.code,
        title: createdExam.title,
        questionCount: payload.length,
        submittedForReview: submitReviewImmediately,
      })
      resetForm()
    } catch (error) {
      const beFieldErrors = extractFieldErrors(error)
      if (Object.keys(beFieldErrors).length > 0) {
        setFieldErrors((prev) => ({
          ...prev,
          title: beFieldErrors.title ?? prev.title,
          durationMinutes: beFieldErrors.durationMinutes ?? prev.durationMinutes,
          scorePerQuestion: beFieldErrors.scorePerQuestion ?? prev.scorePerQuestion,
          maxAttempts: beFieldErrors.maxAttempts ?? prev.maxAttempts,
        }))
      }
      toastError('Lưu đề thi thất bại', extractErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Tạo đề thi & Import câu hỏi từ Excel"
        description="Tải file mẫu chuẩn, kiểm tra lỗi từng dòng tức thì trên trình duyệt trước khi lưu giao dịch lên máy chủ."
        actions={
          <>
            <Button variant="outline" onClick={() => downloadExamImportTemplate(subjects)}>
              <Download className="h-4 w-4" />
              Tải file mẫu (.xlsx)
            </Button>
            <Button
              loading={saving}
              onClick={handleSaveExamWithQuestions}
            >
              <Send className="h-4 w-4" />
              {stats.valid > 0 ? `Tạo đề & Import ${stats.valid} câu` : 'Tạo đề & Import'}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Split Pane: Exam Form & Excel Dropzone */}
        <Card className="xl:col-span-5">
          <CardHeader
            title="1. Cấu hình đề thi & Tệp Excel"
            description="Thiết lập metadata cho đề thi và chọn tệp .xlsx câu hỏi."
          />
          <div className="space-y-4 p-5">
            <FieldLabel label="Tiêu đề đề thi" required error={fieldErrors.title}>
              <Input
                ref={titleInputRef}
                hasError={Boolean(fieldErrors.title)}
                placeholder="VD: Kiểm tra An toàn Ứng dụng Di động — K18"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (e.target.value.trim()) clearFieldError('title')
                }}
              />
            </FieldLabel>

            <div className="grid grid-cols-3 gap-3">
              <FieldLabel label="Thời lượng (phút)" required error={fieldErrors.durationMinutes}>
                <Input
                  type="number"
                  min={1}
                  hasError={Boolean(fieldErrors.durationMinutes)}
                  value={durationMinutes}
                  onChange={(e) => {
                    setDurationMinutes(e.target.value)
                    clearFieldError('durationMinutes')
                  }}
                />
              </FieldLabel>
              <FieldLabel label="Điểm / câu (trọng số)" required error={fieldErrors.scorePerQuestion}>
                <Input
                  type="number"
                  min={0.01}
                  step="any"
                  hasError={Boolean(fieldErrors.scorePerQuestion)}
                  value={scorePerQuestion}
                  onChange={(e) => {
                    setScorePerQuestion(e.target.value)
                    clearFieldError('scorePerQuestion')
                  }}
                />
              </FieldLabel>
              <FieldLabel label="Số lượt tối đa" error={fieldErrors.maxAttempts}>
                <Input
                  type="number"
                  min={1}
                  hasError={Boolean(fieldErrors.maxAttempts)}
                  value={maxAttempts}
                  onChange={(e) => {
                    setMaxAttempts(e.target.value)
                    clearFieldError('maxAttempts')
                  }}
                />
              </FieldLabel>
            </div>

            <FieldLabel
              label="Thang điểm quy đổi (tùy chọn — VD: 10)"
              error={fieldErrors.maxScore}
            >
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0.1}
                  step="any"
                  placeholder="Để trống = cộng trực tiếp điểm từng câu; nhập 10 = tự quy đổi về thang 10"
                  hasError={Boolean(fieldErrors.maxScore)}
                  value={maxScore}
                  onChange={(e) => {
                    setMaxScore(e.target.value)
                    clearFieldError('maxScore')
                  }}
                />
                <Button
                  type="button"
                  variant={maxScore.trim() === '10' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setMaxScore((prev) => (prev.trim() === '10' ? '' : '10'))
                    clearFieldError('maxScore')
                  }}
                >
                  Thang 10
                </Button>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                {scoringPreview.questionCount > 0 ? (
                  scoringPreview.scaleTarget !== null ? (
                    <>
                      <span className="font-semibold text-indigo-700">
                        Tạm tính ({scoringPreview.questionCount} câu):
                      </span>{' '}
                      Tổng trọng số = <span className="font-mono font-semibold">{scoringPreview.totalWeight}</span> → Tự động quy đổi về chuẩn{' '}
                      <span className="font-mono font-semibold text-emerald-700">{scoringPreview.scaleTarget}</span> điểm.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-slate-800">
                        Tạm tính ({scoringPreview.questionCount} câu):
                      </span>{' '}
                      Cộng trực tiếp = <span className="font-mono font-semibold">{scoringPreview.totalWeight}</span> điểm
                      {scoringPreview.customScoreRows > 0
                        ? ` (gồm ${scoringPreview.customScoreRows} câu có điểm riêng từ cột SCORE)`
                        : ' (chưa quy đổi)'}
                      . Muốn chấm thang 10 hãy bấm <span className="font-semibold text-indigo-700">Thang 10</span>.
                    </>
                  )
                ) : scoringPreview.scaleTarget !== null ? (
                  `Khi chấm bài, hệ thống tự quy đổi theo tỷ lệ (điểm đúng / tổng trọng số) × ${scoringPreview.scaleTarget} điểm — tránh lẻ 10/60.`
                ) : (
                  'Mẹo: Với đề nhiều câu (VD 60 câu), giữ Điểm/câu = 1 và bấm "Thang 10" để tự quy đổi chuẩn 10.00 điểm.'
                )}
              </p>
            </FieldLabel>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldLabel label="Mở thi từ (tùy chọn)">
                <DateTimePicker
                  value={startTime}
                  onChange={(v) => {
                    setStartTime(v)
                    clearFieldError('endTime')
                  }}
                  placeholder="Chọn giờ mở thi..."
                />
              </FieldLabel>
              <FieldLabel label="Đóng thi lúc (tùy chọn)" error={fieldErrors.endTime}>
                <DateTimePicker
                  value={endTime}
                  onChange={(v) => {
                    setEndTime(v)
                    clearFieldError('endTime')
                  }}
                  placeholder="Chọn giờ đóng thi..."
                />
              </FieldLabel>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-700">Gắn nhóm lớp dự kiến</p>
              <div className="flex flex-wrap gap-1.5">
                {groups.map((group) => {
                  const selected = selectedGroupIds.includes(group.id)
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                        selected
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                      )}
                    >
                      {group.name}
                    </button>
                  )
                })}
                {groups.length === 0 && <span className="text-xs text-slate-400">Chưa có nhóm lớp nào.</span>}
              </div>
            </div>

            <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={(e) => setShuffleQuestions(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Trộn câu hỏi</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shuffleAnswers}
                  onChange={(e) => setShuffleAnswers(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Trộn đáp án</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAnswersAfterSubmit}
                  onChange={(e) => setShowAnswersAfterSubmit(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Xem đáp án sau khi nộp bài</span>
              </label>
              <label className="inline-flex items-center gap-2 font-medium text-indigo-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={submitReviewImmediately}
                  onChange={(e) => setSubmitReviewImmediately(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Gửi kiểm duyệt ngay sau khi lưu</span>
              </label>
            </div>

            {/* Drag & Drop Excel Dropzone */}
            <div className="space-y-2">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-700">
                <p className="font-semibold text-indigo-900">Hướng dẫn điền file Excel mẫu (.xlsx):</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  <li>
                    Cột <span className="font-mono font-semibold">SCORE</span>: có thể <strong>để trống</strong> để tự nhận theo ô{' '}
                    <strong>Điểm / câu</strong> ở trên; chỉ điền số khi muốn chia trọng số riêng (VD: câu Dễ <span className="font-mono">1</span>, câu Khó <span className="font-mono">2</span>).
                  </li>
                  <li>
                    Cột <span className="font-mono font-semibold">CORRECT</span>: ghi <span className="font-mono">A</span> với{' '}
                    <span className="font-mono">SINGLE</span>/<span className="font-mono">TRUE_FALSE</span>, hoặc{' '}
                    <span className="font-mono">A,B,D</span> với <span className="font-mono">MULTI</span>.
                  </li>
                </ul>
              </div>
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragActive(false)
                  const dropped = e.dataTransfer.files?.[0] ?? null
                  void handleFilePicked(dropped)
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer',
                  fieldErrors.excelFile
                    ? 'border-rose-400 bg-rose-50/50 hover:border-rose-500'
                    : dragActive
                      ? 'border-indigo-500 bg-indigo-50/70'
                      : 'border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30',
                )}
              >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={(e) => void handleFilePicked(e.target.files?.[0] ?? null)}
              />
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-xs border border-slate-200">
                <Upload className="h-5 w-5" />
              </div>
              {selectedFile ? (
                <>
                  <p className="mt-3 text-sm font-bold text-slate-900">{selectedFile.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{formatFileSize(selectedFile.size)} · Bấm để thay tệp khác</p>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                      {stats.valid} dòng hợp lệ
                    </Badge>
                    {stats.invalid > 0 && (
                      <Badge className="border-rose-200 bg-rose-50 text-rose-700">
                        {stats.invalid} dòng lỗi
                      </Badge>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        clearSelectedFile()
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Gỡ tệp
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-3 text-sm font-semibold text-slate-800">
                    {parsing ? 'Đang đọc dữ liệu Excel...' : 'Kéo thả tệp .xlsx vào đây hoặc bấm để chọn'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Hỗ trợ cấu trúc ORDER, SUBJECT, CONTENT, TYPE, DIFFICULTY, ANSWER_A..D, CORRECT (tối đa 10MB)
                  </p>
                </>
              )}
              </div>
              {fieldErrors.excelFile && (
                <p className="text-xs font-medium text-rose-600">{fieldErrors.excelFile}</p>
              )}
            </div>
          </div>
        </Card>

        {/* Right Split Pane: Live Excel Row Preview Table */}
        <Card className="flex flex-col xl:col-span-7">
          <CardHeader
            title="2. Xem trước dữ liệu Import (Preview)"
            description="Các dòng lỗi sẽ tự động bị bỏ qua hoặc bạn có thể sửa trực tiếp trên Excel và tải lại."
            actions={
              parsedRows.length > 0 && (
                <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 p-1">
                  {(['ALL', 'VALID', 'ERROR'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilterMode(tab)}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                        filterMode === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900',
                      )}
                    >
                      {tab === 'ALL'
                        ? `Tất cả (${stats.total})`
                        : tab === 'VALID'
                          ? `Hợp lệ (${stats.valid})`
                          : `Cảnh báo lỗi (${stats.invalid})`}
                    </button>
                  ))}
                </div>
              )
            }
          />

          <div className="flex-1 p-5">
            {parsedRows.length === 0 ? (
              <EmptyState
                icon={FileSpreadsheet}
                title="Chưa có dữ liệu xem trước"
                description="Hãy tải tệp Excel mẫu ở góc trên, điền danh sách câu hỏi rồi kéo thả vào khung bên trái để kiểm tra."
                action={
                  <Button variant="outline" size="sm" onClick={() => downloadExamImportTemplate(subjects)}>
                    <Download className="h-3.5 w-3.5" />
                    Tải file mẫu (.xlsx)
                  </Button>
                }
              />
            ) : (
              <div className="max-h-[640px] overflow-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">STT</th>
                      <th className="px-3 py-2.5">Môn học</th>
                      <th className="px-3 py-2.5">Nội dung câu hỏi</th>
                      <th className="px-3 py-2.5">Loại / Mức</th>
                      <th className="px-3 py-2.5">Đáp án đúng</th>
                      <th className="px-3 py-2.5">Kiểm tra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredRows.map((row) => {
                      const correctLabels = row.answers
                        .filter((a) => a.correct)
                        .map((a) => `${a.label}`)
                        .join(', ')
                      return (
                        <tr key={`${row.rowNumber}-${row.content}`} className={cn(!row.isValid && 'bg-rose-50/70')}>
                          <td
                            className="px-3 py-3 font-mono font-semibold text-slate-500"
                            title={`Dòng Excel #${row.rowNumber}`}
                          >
                            #{rowSequenceMap.get(row) ?? row.rowNumber - 1}
                          </td>
                          <td className="px-3 py-3 font-medium text-slate-700">{row.subjectName || '—'}</td>
                          <td className="max-w-xs px-3 py-3 text-slate-900">
                            <p className="line-clamp-2 font-medium">{row.content || '(Trống)'}</p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {row.answers.map((a) => `${a.label}. ${a.content}`).join(' · ')}
                            </p>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              <span className="font-semibold text-slate-700">
                                {QUESTION_TYPE_LABELS[row.type as keyof typeof QUESTION_TYPE_LABELS] ?? row.type}
                              </span>
                              <StatusPill value={row.difficulty} metaMap={DIFFICULTY_META} />
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono font-bold text-indigo-700">{correctLabels || '—'}</td>
                          <td className="px-3 py-3">
                            {row.isValid ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Hợp lệ
                              </span>
                            ) : (
                              <div className="space-y-1 text-rose-700">
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                  {row.errors[0]}
                                </span>
                                {row.errors.length > 1 && (
                                  <p className="text-[11px] text-rose-600">+{row.errors.length - 1} lỗi khác</p>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Created Exam Success Modal */}
      <Modal
        open={Boolean(createdSummary)}
        onClose={() => setCreatedSummary(null)}
        title="Tạo đề thi & Import thành công"
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreatedSummary(null)}>
              Tạo đề khác
            </Button>
            <Button onClick={() => navigate('/teacher/exams')}>
              Xem danh sách Đề thi
            </Button>
          </>
        }
      >
        {createdSummary && (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-emerald-900">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold">{createdSummary.title}</p>
                <p className="text-xs text-emerald-800">
                  Mã đề: <span className="font-mono font-semibold">{createdSummary.code}</span> · Đã lưu{' '}
                  <strong>{createdSummary.questionCount}</strong> câu hỏi
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Trạng thái hiện tại:{' '}
              <strong>
                {createdSummary.submittedForReview ? 'Đã gửi phê duyệt (Chờ duyệt)' : 'Bản nháp (Chưa gửi duyệt)'}
              </strong>
              . Bạn có thể tiếp tục tạo đề mới tại đây hoặc mở danh sách Đề thi để quản lý.
            </p>
          </div>
        )}
      </Modal>
    </div>
  )
}
