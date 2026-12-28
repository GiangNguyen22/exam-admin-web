import { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  XCircle,
} from 'lucide-react'
import { questionApi } from '@/api/endpoints/questionApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { StatusPill } from '@/components/ui/Feedback'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import {
  DIFFICULTY_META,
  QUESTION_TYPE_LABELS,
  VALIDATION_LIMITS,
} from '@/config/constants'
import {
  downloadQuestionBankTemplate,
  parseQuestionBankExcelFile,
  translateQuestionImportError,
} from '@/services/excel/examExcelService'
import type {
  ParsedQuestionBankResult,
  Question,
  QuestionImportResponse,
  Subject,
  Topic,
} from '@/types/question'
import { cn } from '@/utils/cn'

interface QuestionBankImportModalProps {
  open: boolean
  onClose: () => void
  subjects: Subject[]
  existingQuestions: Question[]
  loadTopicsForSubjects: () => Promise<Record<number, Topic[]>>
  onImported: () => Promise<void>
}

type PreviewFilter = 'ALL' | 'VALID' | 'ERROR'

export function QuestionBankImportModal({
  open,
  onClose,
  subjects,
  existingQuestions,
  loadTopicsForSubjects,
  onImported,
}: QuestionBankImportModalProps) {
  const { toastSuccess, toastWarning, toastError } = useToast()
  const excelInputRef = useRef<HTMLInputElement | null>(null)

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ParsedQuestionBankResult | null>(null)
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>('ALL')
  const [parsing, setParsing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<QuestionImportResponse | null>(null)

  const resetState = () => {
    setSelectedFile(null)
    setPreview(null)
    setPreviewFilter('ALL')
    setImportResult(null)
    if (excelInputRef.current) excelInputRef.current.value = ''
  }

  const handleClose = () => {
    if (importing) return
    resetState()
    onClose()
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
    setImportResult(null)
    try {
      const topicsBySubject = await loadTopicsForSubjects()
      const parsed = await parseQuestionBankExcelFile(file, subjects, topicsBySubject, existingQuestions)
      setSelectedFile(file)
      setPreview(parsed)
      setPreviewFilter(parsed.errorCount > 0 && parsed.validCount === 0 ? 'ERROR' : 'ALL')
    } catch (error) {
      setSelectedFile(null)
      setPreview(null)
      toastError('Không thể đọc tệp Excel', extractErrorMessage(error))
    } finally {
      setParsing(false)
      if (excelInputRef.current) excelInputRef.current.value = ''
    }
  }

  const handleConfirmImport = async () => {
    if (!selectedFile) return
    setImporting(true)
    try {
      const result = await questionApi.importQuestionsExcel(selectedFile)
      setImportResult(result)
      await onImported()

      const totalGroups = result.totalGroups || preview?.groups.length || result.importedQuestions
      const skippedCount = Math.max(0, totalGroups - result.importedQuestions)

      if (result.importedQuestions > 0 && result.errors.length === 0) {
        toastSuccess(`Đã nhập ${result.importedQuestions}/${totalGroups} câu hỏi vào ngân hàng`)
      } else if (result.importedQuestions > 0 && result.errors.length > 0) {
        const skippedLabel = skippedCount > 0 ? `${skippedCount} câu bị bỏ qua` : `${result.errors.length} lỗi`
        toastWarning(
          `Đã nhập ${result.importedQuestions}/${totalGroups} câu — ${skippedLabel}`,
          'Xem chi tiết lỗi theo từng QUESTION_KEY bên dưới.',
        )
      } else {
        toastError('Import chưa thành công', 'Không có câu hỏi nào được lưu. Kiểm tra chi tiết lỗi bên dưới.')
      }
    } catch (error) {
      toastError('Import Excel thất bại', extractErrorMessage(error))
    } finally {
      setImporting(false)
    }
  }

  const visibleGroups = useMemo(() => {
    if (!preview) return []
    if (previewFilter === 'VALID') return preview.groups.filter((g) => g.isValid)
    if (previewFilter === 'ERROR') return preview.groups.filter((g) => !g.isValid)
    return preview.groups
  }, [preview, previewFilter])

  const resultSummary = useMemo(() => {
    if (!importResult) return null
    const totalGroups = importResult.totalGroups || preview?.groups.length || importResult.importedQuestions
    const skippedCount = Math.max(0, totalGroups - importResult.importedQuestions)
    const translatedErrors = importResult.errors.map(translateQuestionImportError)
    return {
      totalGroups,
      skippedCount,
      translatedErrors,
    }
  }, [importResult, preview])

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import Ngân hàng câu hỏi từ Excel"
      subtitle="Mỗi dòng Excel là 1 phương án trả lời; các dòng chung QUESTION_KEY sẽ được gom thành 1 câu hỏi."
      maxWidthClass="max-w-4xl"
      footer={
        <>
          <Button variant="outline" disabled={importing} onClick={handleClose}>
            Đóng
          </Button>
          {preview && !importResult && (
            <Button
              loading={importing}
              disabled={parsing || preview.validCount === 0}
              onClick={() => void handleConfirmImport()}
            >
              <Upload className="h-4 w-4" />
              Xác nhận Import ({preview.validCount} câu hợp lệ)
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5">
          <div className="space-y-0.5 text-xs text-indigo-950">
            <p className="font-semibold">Định dạng mẫu Ngân hàng câu hỏi</p>
            <p className="text-indigo-800">
              Cột bắt buộc: <code>QUESTION_KEY</code>, <code>SUBJECT_NAME</code>, <code>CONTENT</code>,{' '}
              <code>TYPE</code>, <code>DIFFICULTY</code>, <code>ANSWER_CONTENT</code>, <code>ANSWER_CORRECT</code>.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => downloadQuestionBankTemplate(subjects)}>
            <Download className="h-3.5 w-3.5" />
            Tải mẫu Excel
          </Button>
        </div>

        <input
          ref={excelInputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(e) => void handleFilePicked(e.target.files?.[0] ?? null)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-700">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-indigo-600" />
            {selectedFile ? (
              <span>
                Tệp đã chọn: <strong className="text-slate-900">{selectedFile.name}</strong>
              </span>
            ) : (
              <span>Chọn tệp <code>.xlsx</code> để kiểm tra và xem trước câu hỏi trước khi lưu.</span>
            )}
          </div>
          <Button
            size="sm"
            variant={selectedFile ? 'outline' : 'primary'}
            loading={parsing}
            disabled={importing}
            onClick={() => excelInputRef.current?.click()}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {selectedFile ? 'Chọn tệp khác' : 'Chọn tệp .xlsx'}
          </Button>
        </div>

        {/* Step 2: Preview grouped questions before submitting */}
        {preview && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-slate-200 bg-slate-100 text-slate-800">
                  {preview.totalExcelRows} dòng dữ liệu → gom thành {preview.groups.length} câu hỏi
                </Badge>
                <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                  Hợp lệ: {preview.validCount} câu
                </Badge>
                {preview.errorCount > 0 && (
                  <Badge className="border-amber-200 bg-amber-50 text-amber-800">
                    Báo lỗi / Trùng lặp: {preview.errorCount} câu
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                {(
                  [
                    { key: 'ALL', label: `Tất cả (${preview.groups.length})` },
                    { key: 'VALID', label: `Hợp lệ (${preview.validCount})` },
                    { key: 'ERROR', label: `Lỗi / Trùng (${preview.errorCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPreviewFilter(tab.key)}
                    className={cn(
                      'rounded-md px-2.5 py-1 font-medium transition cursor-pointer',
                      previewFilter === tab.key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900',
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {preview.validCount === 0 && !importResult && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  Không có câu hỏi hợp lệ mới nào để import. Hãy sửa lỗi hoặc bỏ các câu trùng lặp bên dưới rồi chọn lại tệp.
                </span>
              </div>
            )}

            <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {visibleGroups.map((group, index) => (
                <div
                  key={`${group.questionKey}-${group.firstRowNumber}-${index}`}
                  className={cn(
                    'rounded-xl border p-3 text-xs',
                    group.isValid
                      ? 'border-slate-200 bg-slate-50/60'
                      : group.isDuplicate
                        ? 'border-amber-200 bg-amber-50/60'
                        : 'border-rose-200 bg-rose-50/60',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="border-indigo-200 bg-indigo-50 font-mono text-indigo-700">
                        {group.questionKey}
                      </Badge>
                      <span className="text-[11px] text-slate-500">
                        Dòng {group.firstRowNumber} · {group.rowCount} dòng đáp án
                      </span>
                      {group.subjectName && (
                        <Badge className="border-slate-200 bg-white text-slate-700">{group.subjectName}</Badge>
                      )}
                      {group.topicName && (
                        <Badge className="border-sky-200 bg-sky-50 text-sky-700">{group.topicName}</Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="border-slate-200 bg-white text-slate-700">
                        {QUESTION_TYPE_LABELS[group.type as keyof typeof QUESTION_TYPE_LABELS] ?? (group.type || 'N/A')}
                      </Badge>
                      {group.difficulty && (
                        <StatusPill value={group.difficulty} metaMap={DIFFICULTY_META} />
                      )}
                      {group.isValid ? (
                        <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Hợp lệ
                        </Badge>
                      ) : group.isDuplicate ? (
                        <Badge className="border-amber-300 bg-amber-100 text-amber-800">
                          <AlertTriangle className="mr-1 h-3 w-3" />
                          Trùng lặp (sẽ bỏ qua)
                        </Badge>
                      ) : (
                        <Badge className="border-rose-200 bg-rose-100 text-rose-700">
                          <XCircle className="mr-1 h-3 w-3" />
                          Lỗi dữ liệu
                        </Badge>
                      )}
                    </div>
                  </div>

                  <p className="mt-2 text-sm font-medium text-slate-900">{group.content || '(Chưa có nội dung)'}</p>

                  {group.answers.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {group.answers.map((ans, aIdx) => (
                        <span
                          key={`${ans.rowNumber}-${aIdx}`}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]',
                            ans.correct
                              ? 'border-emerald-200 bg-emerald-50 font-semibold text-emerald-700'
                              : 'border-slate-200 bg-white text-slate-600',
                          )}
                        >
                          {ans.correct && <CheckCircle2 className="h-3 w-3" />}
                          {ans.content}
                        </span>
                      ))}
                    </div>
                  )}

                  {group.errors.length > 0 && (
                    <ul className={cn('mt-2 space-y-0.5 text-[11px]', group.isDuplicate ? 'text-amber-800' : 'text-rose-700')}>
                      {group.errors.map((err, eIdx) => (
                        <li key={eIdx}>• {err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Post-import result summary & localized error details */}
        {importResult && resultSummary && (
          <div
            className={cn(
              'space-y-3 rounded-xl border p-4 text-xs',
              importResult.importedQuestions > 0 && importResult.errors.length === 0
                ? 'border-emerald-200 bg-emerald-50/60'
                : importResult.importedQuestions > 0
                  ? 'border-amber-200 bg-amber-50/70'
                  : 'border-rose-200 bg-rose-50/70',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                {importResult.importedQuestions > 0 && importResult.errors.length === 0 ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="text-emerald-900">
                      Đã nhập {importResult.importedQuestions}/{resultSummary.totalGroups} câu hỏi (
                      {importResult.importedAnswers} đáp án) thành công.
                    </span>
                  </>
                ) : importResult.importedQuestions > 0 ? (
                  <>
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <span className="text-amber-900">
                      Đã nhập {importResult.importedQuestions}/{resultSummary.totalGroups} câu —{' '}
                      {resultSummary.skippedCount > 0
                        ? `${resultSummary.skippedCount} câu bị bỏ qua`
                        : `${importResult.errors.length} cảnh báo`}{' '}
                      (xem chi tiết bên dưới)
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-rose-600" />
                    <span className="text-rose-900">
                      Chưa nhập được câu hỏi nào (0/{resultSummary.totalGroups} câu) — xem chi tiết lỗi bên dưới.
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge className="border-emerald-200 bg-white text-emerald-700">
                  Đã lưu: {importResult.importedQuestions}/{resultSummary.totalGroups} câu ({importResult.importedAnswers}{' '}
                  đáp án)
                </Badge>
                {importResult.errors.length > 0 && (
                  <Badge className="border-rose-200 bg-white text-rose-700">
                    {importResult.errors.length} lỗi / bỏ qua
                  </Badge>
                )}
              </div>
            </div>

            {resultSummary.translatedErrors.length > 0 && (
              <ul className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-white/80 bg-white/80 p-3 text-rose-800">
                {resultSummary.translatedErrors.map((err, i) => (
                  <li key={i} className="flex flex-wrap items-baseline gap-1.5">
                    {err.keyLabel && (
                      <Badge className="border-indigo-200 bg-indigo-50 font-mono text-[11px] text-indigo-700">
                        {err.keyLabel}
                      </Badge>
                    )}
                    <span className="font-semibold text-slate-800">
                      {err.rowLabel} · {err.fieldLabel}:
                    </span>
                    <span>{err.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
