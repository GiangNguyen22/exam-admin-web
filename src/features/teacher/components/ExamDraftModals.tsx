import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { DateTimePicker } from '@/components/ui/DateTimePicker'
import { FieldLabel, Input } from '@/components/ui/FormControls'
import { Modal } from '@/components/ui/Modal'
import type { StudentGroup } from '@/types/admin'
import type { Exam, ExamQuestion, ExamQuestionCreateRequest, ExamUpdateRequest } from '@/types/exam'
import type { AnswerDraft, Subject } from '@/types/question'
import { createDefaultAnswers } from '@/types/question'
import { cn } from '@/utils/cn'
import { fromLocalIsoInput, toLocalIsoInput } from '@/utils/formatters'
import { QuestionFormFields } from './QuestionFormFields'

export function EditExamModal({
  open,
  exam,
  groups,
  saving,
  onClose,
  onSave,
}: {
  open: boolean
  exam: Exam | null
  groups: StudentGroup[]
  saving: boolean
  onClose: () => void
  onSave: (examId: number | null, payload: ExamUpdateRequest) => Promise<void>
}) {
  const isCreateMode = exam === null
  const [title, setTitle] = useState(() => exam?.title ?? '')
  const [duration, setDuration] = useState(() => String(exam?.durationMinutes ?? 45))
  const [scorePerQuestion, setScorePerQuestion] = useState(() => String(exam?.scorePerQuestion ?? 1))
  const [maxScore, setMaxScore] = useState(() => (exam?.maxScore != null ? String(exam.maxScore) : ''))
  const [maxAttempts, setMaxAttempts] = useState(() => String(exam?.maxAttempts ?? 1))
  const [startTime, setStartTime] = useState(() => toLocalIsoInput(exam?.startTime))
  const [endTime, setEndTime] = useState(() => toLocalIsoInput(exam?.endTime))
  const [shuffleQuestions, setShuffleQuestions] = useState(() => Boolean(exam?.shuffleQuestions ?? true))
  const [shuffleAnswers, setShuffleAnswers] = useState(() => Boolean(exam?.shuffleAnswers ?? true))
  const [showAnswersAfterSubmit, setShowAnswersAfterSubmit] = useState(() =>
    Boolean(exam?.showAnswersAfterSubmit ?? false),
  )
  const [groupIds, setGroupIds] = useState<number[]>(() => exam?.groupIds ?? [])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async () => {
    const parsedDuration = Number(duration)
    const parsedScore = Number(scorePerQuestion)
    const parsedMaxScore = maxScore.trim() ? Number(maxScore) : null
    const parsedAttempts = Number(maxAttempts)

    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tiêu đề đề thi.')
      return
    }
    if (!duration.trim() || !Number.isFinite(parsedDuration) || parsedDuration < 1) {
      setErrorMsg('Thời lượng phải tối thiểu 1 phút.')
      return
    }
    if (!scorePerQuestion.trim() || !Number.isFinite(parsedScore) || parsedScore <= 0) {
      setErrorMsg('Điểm mỗi câu phải lớn hơn 0.')
      return
    }
    if (parsedMaxScore !== null && (!Number.isFinite(parsedMaxScore) || parsedMaxScore < 0.1)) {
      setErrorMsg('Thang điểm quy đổi tối thiểu là 0.1.')
      return
    }
    if (!maxAttempts.trim() || !Number.isFinite(parsedAttempts) || parsedAttempts < 1) {
      setErrorMsg('Số lượt làm tối đa phải lớn hơn hoặc bằng 1.')
      return
    }
    if (startTime && endTime && endTime <= startTime) {
      setErrorMsg('Thời gian đóng thi phải sau thời gian mở thi.')
      return
    }

    setErrorMsg(null)
    await onSave(exam?.id ?? null, {
      title: title.trim(),
      durationMinutes: parsedDuration,
      scorePerQuestion: parsedScore,
      maxScore: parsedMaxScore,
      maxAttempts: parsedAttempts,
      startTime: fromLocalIsoInput(startTime),
      endTime: fromLocalIsoInput(endTime),
      shuffleQuestions,
      shuffleAnswers,
      showAnswersAfterSubmit,
      groupIds,
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={exam ? `Chỉnh sửa đề thi: ${exam.code}` : 'Tạo đề thi mới (Thủ công)'}
      subtitle={
        isCreateMode
          ? 'Tạo bản nháp đề thi trước, sau đó chọn câu hỏi từ Ngân hàng hoặc tự soạn.'
          : 'Chỉ hỗ trợ chỉnh sửa khi đề đang ở trạng thái Bản nháp hoặc Yêu cầu sửa.'
      }
      maxWidthClass="max-w-xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button loading={saving} onClick={() => void handleSubmit()}>
            {isCreateMode ? 'Tạo đề nháp' : 'Lưu thay đổi'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        <FieldLabel label="Tiêu đề đề thi" required>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Kiểm tra giữa kỳ An toàn thông tin"
          />
        </FieldLabel>

        <div className="grid grid-cols-3 gap-3">
          <FieldLabel label="Thời lượng (phút)" required>
            <Input type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} />
          </FieldLabel>
          <FieldLabel label="Điểm / câu" required>
            <Input
              type="number"
              min={0.01}
              step="any"
              value={scorePerQuestion}
              onChange={(e) => setScorePerQuestion(e.target.value)}
            />
          </FieldLabel>
          <FieldLabel label="Số lượt tối đa" required>
            <Input type="number" min={1} value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} />
          </FieldLabel>
        </div>

        <FieldLabel label="Thang điểm quy đổi (tùy chọn — VD: 10)">
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={0.1}
              step="any"
              placeholder="Để trống = cộng thẳng điểm từng câu; nhập 10 = tự quy đổi về thang 10"
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
            />
            <Button
              type="button"
              variant={maxScore.trim() === '10' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setMaxScore((prev) => (prev.trim() === '10' ? '' : '10'))}
            >
              Thang 10
            </Button>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {maxScore.trim() && Number.isFinite(Number(maxScore)) && Number(maxScore) > 0
              ? `Khi chấm bài, hệ thống tự quy đổi theo tỷ lệ (điểm đúng / tổng trọng số) × ${Number(maxScore)} điểm.`
              : 'Nếu để trống, tổng điểm đề bằng tổng điểm từng câu cộng lại.'}
          </p>
        </FieldLabel>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldLabel label="Mở thi từ (tùy chọn)">
            <DateTimePicker value={startTime} onChange={setStartTime} placeholder="Chọn giờ mở thi..." />
          </FieldLabel>
          <FieldLabel label="Đóng thi lúc (tùy chọn)">
            <DateTimePicker value={endTime} onChange={setEndTime} placeholder="Chọn giờ đóng thi..." />
          </FieldLabel>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-700">Nhóm lớp dự kiến</p>
          <div className="flex flex-wrap gap-1.5">
            {groups.map((g) => {
              const selected = groupIds.includes(g.id)
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() =>
                    setGroupIds((prev) => (prev.includes(g.id) ? prev.filter((x) => x !== g.id) : [...prev, g.id]))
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
        </div>
      </div>
    </Modal>
  )
}

export function ExamQuestionEditorModal({
  open,
  examScorePerQuestion,
  question,
  subjects,
  saving,
  onClose,
  onSave,
}: {
  open: boolean
  examScorePerQuestion: number
  question: ExamQuestion | null
  subjects: Subject[]
  saving: boolean
  onClose: () => void
  onSave: (payload: ExamQuestionCreateRequest, existingQuestionId?: number) => Promise<void>
}) {
  const [subjectId, setSubjectId] = useState<number>(() => question?.subjectId ?? subjects[0]?.id ?? 0)
  const [topicId, setTopicId] = useState<number | null>(() => question?.topicId ?? null)
  const [type, setType] = useState<string>(() => question?.type ?? 'SINGLE')
  const [difficulty, setDifficulty] = useState<string>(() => question?.difficulty ?? 'MEDIUM')
  const [score, setScore] = useState<string>(() => String(question?.score ?? examScorePerQuestion ?? 0.5))
  const [content, setContent] = useState(() => question?.content ?? '')
  const [imageUrl, setImageUrl] = useState(() => question?.imageUrl ?? '')
  const [answers, setAnswers] = useState<AnswerDraft[]>(() =>
    question && question.answers.length > 0
      ? question.answers.map((a) => ({
          content: a.content,
          correct: a.correct,
          explanation: a.explanation ?? '',
        }))
      : createDefaultAnswers(),
  )
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async () => {
    const nonEmpty = answers.filter((a) => a.content.trim().length > 0)
    const parsedScore = Number(score)
    if (!subjectId || !content.trim() || nonEmpty.length === 0) {
      setErrorMsg('Chọn môn học, nhập nội dung và ít nhất 1 đáp án.')
      return
    }
    if (!nonEmpty.some((a) => a.correct)) {
      setErrorMsg('Phải chọn ít nhất 1 đáp án đúng.')
      return
    }
    if (!score.trim() || !Number.isFinite(parsedScore) || parsedScore <= 0) {
      setErrorMsg('Điểm câu hỏi phải lớn hơn 0.')
      return
    }

    setErrorMsg(null)
    await onSave(
      {
        subjectId,
        topicId,
        content: content.trim(),
        type,
        difficulty,
        score: parsedScore,
        imageUrl: imageUrl.trim() || null,
        orderIndex: question?.orderIndex,
        answers: nonEmpty.map((a) => ({
          content: a.content.trim(),
          correct: a.correct,
          explanation: a.explanation.trim() || null,
        })),
      },
      question?.questionId,
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={question ? `Sửa câu hỏi #${question.orderIndex}` : 'Thêm câu hỏi mới vào đề thi'}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button loading={saving} onClick={() => void handleSubmit()}>
            {question ? 'Cập nhật câu hỏi' : 'Thêm câu hỏi'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        <QuestionFormFields
          subjectId={subjectId}
          onSubjectChange={setSubjectId}
          topicId={topicId}
          onTopicChange={setTopicId}
          type={type}
          onTypeChange={setType}
          difficulty={difficulty}
          onDifficultyChange={setDifficulty}
          content={content}
          onContentChange={setContent}
          imageUrl={imageUrl}
          onImageUrlChange={setImageUrl}
          answers={answers}
          onAnswersChange={setAnswers}
          subjects={subjects}
          scoreInput={{ value: score, onChange: setScore }}
          radioGroupName="exam-question-correct"
        />
      </div>
    </Modal>
  )
}
