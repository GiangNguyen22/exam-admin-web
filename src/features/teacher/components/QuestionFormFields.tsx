import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Plus, Trash2 } from 'lucide-react'
import { catalogApi } from '@/api/endpoints/catalogApi'
import { questionApi } from '@/api/endpoints/questionApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { FieldLabel, Input, Textarea } from '@/components/ui/FormControls'
import { ProtectedImage } from '@/components/ui/ProtectedImage'
import { SelectField } from '@/components/ui/SelectField'
import { useToast } from '@/components/ui/Toast'
import {
  DIFFICULTY_LEVELS,
  DIFFICULTY_META,
  QUERY_KEYS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
} from '@/config/constants'
import type { AnswerDraft, Subject } from '@/types/question'
import { resolveMediaUrl } from '@/utils/formatters'

interface QuestionFormFieldsProps {
  subjectId: number
  onSubjectChange: (subjectId: number) => void
  topicId: number | null
  onTopicChange: (topicId: number | null) => void
  type: string
  onTypeChange: (type: string) => void
  difficulty: string
  onDifficultyChange: (difficulty: string) => void
  content: string
  onContentChange: (content: string) => void
  imageUrl: string
  onImageUrlChange: (imageUrl: string) => void
  answers: AnswerDraft[]
  onAnswersChange: (updater: (prev: AnswerDraft[]) => AnswerDraft[]) => void
  subjects: Subject[]
  scoreInput?: {
    value: string
    onChange: (val: string) => void
  }
  radioGroupName?: string
}

export function QuestionFormFields({
  subjectId,
  onSubjectChange,
  topicId,
  onTopicChange,
  type,
  onTypeChange,
  difficulty,
  onDifficultyChange,
  content,
  onContentChange,
  imageUrl,
  onImageUrlChange,
  answers,
  onAnswersChange,
  subjects,
  scoreInput,
  radioGroupName = 'question-correct',
}: QuestionFormFieldsProps) {
  const queryClient = useQueryClient()
  const { toastSuccess, toastError } = useToast()
  const imageFileRef = useRef<HTMLInputElement | null>(null)

  const [uploadingImage, setUploadingImage] = useState(false)
  const [addingTopic, setAddingTopic] = useState(false)
  const [newTopicName, setNewTopicName] = useState('')
  const [savingTopic, setSavingTopic] = useState(false)

  const { data: topics = [] } = useQuery({
    queryKey: QUERY_KEYS.TOPICS(subjectId),
    queryFn: () => catalogApi.getTopicsBySubject(subjectId),
    enabled: subjectId > 0,
  })

  const handleImageUpload = async (file: File | null) => {
    if (!file) return
    setUploadingImage(true)
    try {
      const uploaded = await questionApi.uploadQuestionImage(file)
      onImageUrlChange(uploaded.url)
      toastSuccess('Đã tải ảnh minh họa lên máy chủ')
    } catch (error) {
      toastError('Tải ảnh thất bại', extractErrorMessage(error))
    } finally {
      setUploadingImage(false)
      if (imageFileRef.current) imageFileRef.current.value = ''
    }
  }

  const handleCreateTopic = async () => {
    if (!subjectId || !newTopicName.trim()) return
    setSavingTopic(true)
    try {
      const created = await catalogApi.createTopic(subjectId, { name: newTopicName.trim() })
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TOPICS(subjectId) })
      onTopicChange(created.id)
      setNewTopicName('')
      setAddingTopic(false)
      toastSuccess(`Đã thêm chủ đề "${created.name}"`)
    } catch (error) {
      toastError('Không thể thêm chủ đề', extractErrorMessage(error))
    } finally {
      setSavingTopic(false)
    }
  }

  const resolvedPreviewUrl = resolveMediaUrl(imageUrl)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FieldLabel label="Môn học" required>
          <SelectField
            value={String(subjectId || '')}
            placeholder="Chọn môn học..."
            onValueChange={(val) => {
              onSubjectChange(Number(val))
              onTopicChange(null)
            }}
            options={subjects.map((s) => ({ value: String(s.id), label: s.name }))}
          />
        </FieldLabel>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Chủ đề / Bài học</span>
            {subjectId > 0 && (
              <button
                type="button"
                onClick={() => setAddingTopic((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                {addingTopic ? 'Đóng' : 'Thêm chủ đề'}
              </button>
            )}
          </div>
          <SelectField
            value={topicId ? String(topicId) : ''}
            disabled={!subjectId}
            placeholder={subjectId ? 'Không chọn chủ đề' : 'Chọn môn học trước'}
            onValueChange={(val) => onTopicChange(val ? Number(val) : null)}
            options={[
              { value: '', label: 'Không chọn chủ đề' },
              ...topics.map((t) => ({ value: String(t.id), label: t.name })),
            ]}
          />
          {addingTopic && subjectId > 0 && (
            <div className="mt-2 flex gap-2">
              <Input
                placeholder="Tên chủ đề mới..."
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
              />
              <Button size="sm" loading={savingTopic} onClick={() => void handleCreateTopic()}>
                Lưu
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className={scoreInput ? 'grid grid-cols-1 gap-3 sm:grid-cols-3' : 'grid grid-cols-1 gap-3 sm:grid-cols-2'}>
        <FieldLabel label="Loại câu hỏi" required>
          <SelectField
            value={type}
            onValueChange={(nextType) => {
              onTypeChange(nextType)
              if (nextType === 'SINGLE' || nextType === 'TRUE_FALSE') {
                onAnswersChange((prev) => {
                  const firstCorrectIdx = Math.max(
                    0,
                    prev.findIndex((a) => a.correct),
                  )
                  return prev.map((item, idx) => ({ ...item, correct: idx === firstCorrectIdx }))
                })
              }
            }}
            options={QUESTION_TYPES.map((t) => ({ value: t, label: QUESTION_TYPE_LABELS[t] }))}
          />
        </FieldLabel>
        <FieldLabel label="Độ khó" required>
          <SelectField
            value={difficulty}
            onValueChange={onDifficultyChange}
            options={DIFFICULTY_LEVELS.map((d) => ({ value: d, label: DIFFICULTY_META[d].label }))}
          />
        </FieldLabel>
        {scoreInput && (
          <FieldLabel label="Điểm câu này" required>
            <Input
              type="number"
              min={0.1}
              step={0.05}
              value={scoreInput.value}
              onChange={(e) => scoreInput.onChange(e.target.value)}
            />
          </FieldLabel>
        )}
      </div>

      <FieldLabel label="Nội dung câu hỏi" required>
        <Textarea
          placeholder="Nhập nội dung câu hỏi..."
          value={content}
          onChange={(e) => onContentChange(e.target.value)}
        />
      </FieldLabel>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">Hình ảnh minh họa (tùy chọn)</span>
          <div>
            <input
              ref={imageFileRef}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              onChange={(e) => void handleImageUpload(e.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={uploadingImage}
              onClick={() => imageFileRef.current?.click()}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Tải ảnh JPEG/PNG
            </Button>
          </div>
        </div>
        <Input
          placeholder="Dán URL hình ảnh hoặc bấm Tải ảnh JPEG/PNG..."
          value={imageUrl}
          onChange={(e) => onImageUrlChange(e.target.value)}
        />
        {resolvedPreviewUrl && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            <ProtectedImage
              src={imageUrl}
              alt="Ảnh minh họa câu hỏi"
              className="h-20 w-28 rounded-lg border border-slate-200 bg-white object-contain"
              placeholderClassName="h-20 w-28"
            />
            <button
              type="button"
              onClick={() => onImageUrlChange('')}
              className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
            >
              Xóa ảnh
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Phương án trả lời</span>
          {answers.length < 6 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onAnswersChange((prev) => [...prev, { content: '', correct: false, explanation: '' }])}
            >
              + Thêm phương án
            </Button>
          )}
        </div>

        {answers.map((ans, idx) => (
          <div key={idx} className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <input
              type={type === 'MULTI' ? 'checkbox' : 'radio'}
              name={radioGroupName}
              checked={ans.correct}
              onChange={() =>
                onAnswersChange((prev) =>
                  prev.map((item, i) =>
                    type === 'MULTI'
                      ? i === idx
                        ? { ...item, correct: !item.correct }
                        : item
                      : { ...item, correct: i === idx },
                  ),
                )
              }
              className="mt-2.5 cursor-pointer"
              title="Đánh dấu đáp án đúng"
            />
            <div className="flex-1 space-y-1.5">
              <Input
                placeholder={`Đáp án ${String.fromCharCode(65 + idx)}`}
                value={ans.content}
                onChange={(e) =>
                  onAnswersChange((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, content: e.target.value } : it)),
                  )
                }
              />
              <Input
                placeholder="Giải thích (tùy chọn)"
                className="text-xs"
                value={ans.explanation}
                onChange={(e) =>
                  onAnswersChange((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, explanation: e.target.value } : it)),
                  )
                }
              />
            </div>
            {answers.length > 2 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="mt-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                onClick={() =>
                  onAnswersChange((prev) => {
                    const next = prev.filter((_, i) => i !== idx)
                    if (!next.some((a) => a.correct) && next.length > 0) {
                      next[0] = { ...next[0], correct: true }
                    }
                    return next
                  })
                }
                title="Xóa đáp án"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
