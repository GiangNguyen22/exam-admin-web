import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Database, Search } from 'lucide-react'
import { questionApi } from '@/api/endpoints/questionApi'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { EmptyState, LoadingPanel, StatusPill } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/FormControls'
import { Modal } from '@/components/ui/Modal'
import { SelectField } from '@/components/ui/SelectField'
import {
  DIFFICULTY_LEVELS,
  DIFFICULTY_META,
  QUERY_KEYS,
  QUESTION_TYPE_LABELS,
  type QuestionTypeValue,
} from '@/config/constants'
import type { Exam, ExamQuestion, ExamQuestionCreateRequest } from '@/types/exam'
import type { Question, Subject } from '@/types/question'
import { cn } from '@/utils/cn'

export function BankQuestionPickerModal({
  open,
  exam,
  existingQuestions,
  subjects,
  saving,
  onClose,
  onAddBatch,
}: {
  open: boolean
  exam: Exam | null
  existingQuestions: ExamQuestion[]
  subjects: Subject[]
  saving: boolean
  onClose: () => void
  onAddBatch: (payload: ExamQuestionCreateRequest[]) => Promise<void>
}) {
  const { data: bankQuestions = [], isLoading } = useQuery({
    queryKey: QUERY_KEYS.QUESTIONS,
    queryFn: questionApi.getQuestions,
    enabled: open,
  })

  const [search, setSearch] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  const existingSignatures = useMemo(
    () => new Set(existingQuestions.map((q) => q.content.trim().toLowerCase())),
    [existingQuestions],
  )

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bankQuestions.filter((item) => {
      if (subjectFilter && String(item.subjectId) !== subjectFilter) return false
      if (difficultyFilter && item.difficulty !== difficultyFilter) return false
      if (q && !item.content.toLowerCase().includes(q) && !item.subjectName.toLowerCase().includes(q)) return false
      return true
    })
  }, [bankQuestions, search, subjectFilter, difficultyFilter])

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleConfirm = async () => {
    if (!exam || selectedIds.length === 0) return
    const startOrder = existingQuestions.length + 1
    const picked = bankQuestions.filter(
      (q) => selectedIds.includes(q.id) && !existingSignatures.has(q.content.trim().toLowerCase()),
    )
    if (picked.length === 0) return

    const payload: ExamQuestionCreateRequest[] = picked.map((q: Question, idx: number) => ({
      subjectId: q.subjectId,
      topicId: q.topicId,
      content: q.content,
      type: q.type,
      difficulty: q.difficulty,
      imageUrl: q.imageUrl,
      orderIndex: startOrder + idx,
      score: exam.scorePerQuestion,
      answers: q.answers.map((a) => ({
        content: a.content,
        correct: a.correct,
        explanation: a.explanation ?? null,
      })),
    }))
    await onAddBatch(payload)
  }

  const selectableIds = useMemo(
    () =>
      filteredQuestions
        .filter((q) => !existingSignatures.has(q.content.trim().toLowerCase()))
        .map((q) => q.id),
    [filteredQuestions, existingSignatures],
  )
  const selectableIdSet = useMemo(() => new Set(selectableIds), [selectableIds])
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const allFilteredSelected =
    selectableIds.length > 0 && selectableIds.every((id) => selectedIdSet.has(id))

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !selectableIdSet.has(id)))
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...selectableIds])))
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chọn câu hỏi từ Ngân hàng"
      subtitle={
        exam
          ? `Đề: ${exam.code} — ${exam.title} (${exam.maxScore != null ? `Thang ${exam.maxScore}đ · trọng số mặc định ${exam.scorePerQuestion}` : `Mặc định ${exam.scorePerQuestion}đ/câu`})`
          : undefined
      }
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <span className="mr-auto text-xs font-medium text-slate-500">
            Đã chọn {selectedIds.length} câu hỏi
          </span>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button loading={saving} disabled={selectedIds.length === 0} onClick={() => void handleConfirm()}>
            Thêm {selectedIds.length > 0 ? `${selectedIds.length} ` : ''}câu vào đề
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm nội dung câu hỏi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <SelectField
            value={subjectFilter}
            onValueChange={setSubjectFilter}
            placeholder="Tất cả môn học"
            options={[
              { value: '', label: 'Tất cả môn học' },
              ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
            ]}
          />
          <SelectField
            value={difficultyFilter}
            onValueChange={setDifficultyFilter}
            placeholder="Tất cả độ khó"
            options={[
              { value: '', label: 'Tất cả độ khó' },
              ...DIFFICULTY_LEVELS.map((d) => ({ value: d, label: DIFFICULTY_META[d].label })),
            ]}
          />
        </div>

        {(selectableIds.length > 0 || selectedIds.length > 0) && (
          <div className="flex items-center justify-end gap-4">
            {selectedIds.length > 0 && (!allFilteredSelected || selectedIds.length > selectableIds.length) && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs font-semibold text-slate-600 hover:text-rose-600 hover:underline cursor-pointer"
              >
                Bỏ chọn hết ({selectedIds.length})
              </button>
            )}
            {selectableIds.length > 0 && (
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className={cn(
                  'text-xs font-semibold hover:underline cursor-pointer',
                  allFilteredSelected ? 'text-rose-600' : 'text-indigo-600',
                )}
              >
                {allFilteredSelected
                  ? `Bỏ chọn tất cả (${selectableIds.length})`
                  : `Chọn tất cả câu hợp lệ (${selectableIds.length})`}
              </button>
            )}
          </div>
        )}

        {isLoading ? (
          <LoadingPanel label="Đang tải ngân hàng câu hỏi..." />
        ) : filteredQuestions.length === 0 ? (
          <EmptyState icon={Database} title="Không có câu hỏi phù hợp" description="Hãy điều chỉnh bộ lọc hoặc thêm câu hỏi ở Ngân hàng." />
        ) : (
          <div className="max-h-[400px] space-y-2 overflow-y-auto pr-1">
            {filteredQuestions.map((q) => {
              const alreadyInExam = existingSignatures.has(q.content.trim().toLowerCase())
              const checked = selectedIds.includes(q.id)
              return (
                <button
                  key={q.id}
                  type="button"
                  disabled={alreadyInExam}
                  onClick={() => toggleSelect(q.id)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                    alreadyInExam
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-65'
                      : checked
                        ? 'cursor-pointer border-indigo-300 bg-indigo-50/70'
                        : 'cursor-pointer border-slate-200 bg-white hover:bg-slate-50',
                  )}
                >
                  <div
                    className={cn(
                      'mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border',
                      alreadyInExam
                        ? 'border-slate-300 bg-slate-200 text-slate-500'
                        : checked
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white',
                    )}
                  >
                    {(checked || alreadyInExam) && <Check className="h-3 w-3" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="border-slate-200 bg-slate-100 text-slate-700">{q.subjectName}</Badge>
                      {q.topicName && <Badge className="border-sky-200 bg-sky-50 text-sky-700">{q.topicName}</Badge>}
                      <StatusPill value={q.difficulty} metaMap={DIFFICULTY_META} />
                      <span className="text-[11px] text-slate-500">
                        {QUESTION_TYPE_LABELS[q.type as QuestionTypeValue] ?? q.type}
                      </span>
                      {alreadyInExam && (
                        <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Đã có trong đề</Badge>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-900">{q.content}</p>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </Modal>
  )
}
