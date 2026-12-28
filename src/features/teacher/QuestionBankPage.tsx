import { useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { catalogApi } from '@/api/endpoints/catalogApi'
import { questionApi } from '@/api/endpoints/questionApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/Card'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { EmptyState, LoadingPanel, PageHeader, StatusPill } from '@/components/ui/Feedback'
import { FieldLabel, Input, Textarea } from '@/components/ui/FormControls'
import { Modal } from '@/components/ui/Modal'
import { PaginationBar } from '@/components/ui/PaginationBar'
import { ProtectedImage } from '@/components/ui/ProtectedImage'
import { SelectField } from '@/components/ui/SelectField'
import { useToast } from '@/components/ui/Toast'
import {
  DIFFICULTY_LEVELS,
  DIFFICULTY_META,
  PERMISSIONS,
  QUERY_KEYS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
} from '@/config/constants'
import { useAuth } from '@/features/auth/AuthContext'
import type { AnswerDraft, Question, QuestionCreateRequest, Topic } from '@/types/question'
import { createDefaultAnswers } from '@/types/question'
import { cn } from '@/utils/cn'
import { QuestionBankImportModal } from './components/QuestionBankImportModal'
import { QuestionFormFields } from './components/QuestionFormFields'

export function QuestionBankPage() {
  const queryClient = useQueryClient()
  const { toastSuccess, toastError } = useToast()
  const confirm = useConfirm()
  const { user, roles, hasPermission } = useAuth()
  const isAdmin = roles.some((r) => r === 'ADMIN' || r === 'ROLE_ADMIN')
  const canCreateQuestion = hasPermission(PERMISSIONS.QUESTION_CREATE)
  const canImportQuestion = hasPermission(PERMISSIONS.QUESTION_IMPORT)
  const canUpdateQuestion = hasPermission(PERMISSIONS.QUESTION_UPDATE)
  const canDeleteQuestion = hasPermission(PERMISSIONS.QUESTION_DELETE)
  const canModifyQuestion = (item: Question) =>
    isAdmin || (user != null && item.createdById != null && item.createdById === user.id)

  const { data: subjects = [] } = useQuery({
    queryKey: QUERY_KEYS.SUBJECTS,
    queryFn: catalogApi.getSubjects,
  })

  const [search, setSearch] = useState('')
  const [filterSubjectId, setFilterSubjectId] = useState('')
  const [filterTopicId, setFilterTopicId] = useState('')
  const [filterDifficulty, setFilterDifficulty] = useState('')
  const [filterType, setFilterType] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const { data: pagedQuestionsData, isLoading } = useQuery({
    queryKey: QUERY_KEYS.QUESTIONS_PAGED({
      search: search.trim(),
      subjectId: filterSubjectId,
      topicId: filterTopicId,
      difficulty: filterDifficulty,
      type: filterType,
      page: currentPage - 1,
      size: pageSize,
    }),
    queryFn: () =>
      questionApi.getQuestionsPaged({
        search,
        subjectId: filterSubjectId,
        topicId: filterTopicId,
        difficulty: filterDifficulty,
        type: filterType,
        page: currentPage - 1,
        size: pageSize,
      }),
    placeholderData: keepPreviousData,
  })
  const paginatedQuestions = pagedQuestionsData?.content ?? []
  const totalQuestionItems = pagedQuestionsData?.totalElements ?? 0
  const safePage = currentPage

  const selectedFilterSubjectNum = Number(filterSubjectId) || 0
  const { data: filterTopics = [] } = useQuery({
    queryKey: QUERY_KEYS.TOPICS(selectedFilterSubjectNum),
    queryFn: () => catalogApi.getTopicsBySubject(selectedFilterSubjectNum),
    enabled: selectedFilterSubjectNum > 0,
  })

  // Question Modal State
  const [questionModalOpen, setQuestionModalOpen] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null)
  const [qSubjectId, setQSubjectId] = useState<number>(0)
  const [qTopicId, setQTopicId] = useState<number | null>(null)
  const [qContent, setQContent] = useState('')
  const [qImageUrl, setQImageUrl] = useState('')
  const [qType, setQType] = useState<string>('SINGLE')
  const [qDifficulty, setQDifficulty] = useState<string>('MEDIUM')
  const [qAnswers, setQAnswers] = useState<AnswerDraft[]>(createDefaultAnswers)
  const [savingQuestion, setSavingQuestion] = useState(false)

  // Subject Modal State
  const [subjectModalOpen, setSubjectModalOpen] = useState(false)
  const [newSubjectName, setNewSubjectName] = useState('')
  const [newSubjectDesc, setNewSubjectDesc] = useState('')
  const [subjectNameError, setSubjectNameError] = useState<string | undefined>()
  const [savingSubject, setSavingSubject] = useState(false)

  // Import Excel Modal State
  const [importModalOpen, setImportModalOpen] = useState(false)

  // Lazy-load full bank list only when opening Excel import preview for duplicate checking.
  const { data: importExistingQuestions = [] } = useQuery({
    queryKey: QUERY_KEYS.QUESTIONS,
    queryFn: questionApi.getQuestions,
    enabled: importModalOpen,
  })

  const openCreateQuestion = () => {
    setEditingQuestion(null)
    setQSubjectId(subjects[0]?.id ?? 0)
    setQTopicId(null)
    setQContent('')
    setQImageUrl('')
    setQType('SINGLE')
    setQDifficulty('MEDIUM')
    setQAnswers(createDefaultAnswers())
    setQuestionModalOpen(true)
  }

  const openEditQuestion = (question: Question) => {
    setEditingQuestion(question)
    setQSubjectId(question.subjectId)
    setQTopicId(question.topicId ?? null)
    setQContent(question.content)
    setQImageUrl(question.imageUrl ?? '')
    setQType(question.type)
    setQDifficulty(question.difficulty)
    setQAnswers(
      question.answers.length > 0
        ? question.answers.map((a) => ({
            content: a.content,
            correct: a.correct,
            explanation: a.explanation ?? '',
          }))
        : createDefaultAnswers(),
    )
    setQuestionModalOpen(true)
  }

  const handleSaveQuestion = async () => {
    const nonEmptyAnswers = qAnswers.filter((a) => a.content.trim().length > 0)
    if (!qSubjectId || !qContent.trim() || nonEmptyAnswers.length === 0) {
      toastError('Thiếu thông tin', 'Chọn môn học, nhập nội dung và ít nhất 1 đáp án.')
      return
    }
    if (!nonEmptyAnswers.some((a) => a.correct)) {
      toastError('Chưa chọn đáp án đúng', 'Đánh dấu ít nhất một đáp án đúng.')
      return
    }

    const payload: QuestionCreateRequest = {
      subjectId: qSubjectId,
      topicId: qTopicId,
      content: qContent.trim(),
      type: qType,
      difficulty: qDifficulty,
      imageUrl: qImageUrl.trim() || null,
      answers: nonEmptyAnswers.map((a) => ({
        content: a.content.trim(),
        correct: a.correct,
        explanation: a.explanation.trim() || null,
      })),
    }

    setSavingQuestion(true)
    try {
      if (editingQuestion) {
        await questionApi.updateQuestion(editingQuestion.id, payload)
        toastSuccess('Đã cập nhật câu hỏi')
      } else {
        await questionApi.createQuestion(payload)
        toastSuccess('Đã thêm câu hỏi vào ngân hàng')
      }
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.QUESTIONS })
      setQuestionModalOpen(false)
    } catch (error) {
      toastError('Không thể lưu câu hỏi', extractErrorMessage(error))
    } finally {
      setSavingQuestion(false)
    }
  }

  const handleDeleteQuestion = async (question: Question) => {
    const accepted = await confirm({
      title: 'Xóa câu hỏi khỏi ngân hàng?',
      description: `Câu hỏi #${question.id}: "${question.content.slice(0, 90)}${question.content.length > 90 ? '...' : ''}" sẽ bị xóa vĩnh viễn.`,
      confirmLabel: 'Xóa câu hỏi',
      variant: 'danger',
    })
    if (!accepted) return
    try {
      await questionApi.deleteQuestion(question.id)
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.QUESTIONS })
      toastSuccess('Đã xóa câu hỏi')
    } catch (error) {
      toastError('Không thể xóa câu hỏi', extractErrorMessage(error))
    }
  }

  const handleCreateSubject = async () => {
    if (!newSubjectName.trim()) {
      setSubjectNameError('Vui lòng nhập tên môn học.')
      return
    }
    setSavingSubject(true)
    try {
      await catalogApi.createSubject({
        name: newSubjectName.trim(),
        description: newSubjectDesc.trim() || null,
      })
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SUBJECTS })
      setNewSubjectName('')
      setNewSubjectDesc('')
      setSubjectNameError(undefined)
      setSubjectModalOpen(false)
      toastSuccess('Đã tạo môn học mới')
    } catch (error) {
      toastError('Tạo môn học thất bại', extractErrorMessage(error))
    } finally {
      setSavingSubject(false)
    }
  }

  const loadTopicsForSubjects = async (): Promise<Record<number, Topic[]>> => {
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
    return topicsBySubject
  }

  return (
    <div>
      <PageHeader
        title="Ngân hàng câu hỏi"
        description="Quản lý danh mục môn học, thêm câu hỏi đơn lẻ hoặc nhập hàng loạt từ tệp Excel."
        actions={
          <>
            {canCreateQuestion && (
              <Button variant="outline" onClick={() => setSubjectModalOpen(true)}>
                <FolderPlus className="h-4 w-4" />
                Thêm môn học
              </Button>
            )}
            {canImportQuestion && (
              <Button variant="outline" onClick={() => setImportModalOpen(true)}>
                <FileSpreadsheet className="h-4 w-4" />
                Import Excel
              </Button>
            )}
            {canCreateQuestion && (
              <Button onClick={openCreateQuestion}>
                <Plus className="h-4 w-4" />
                Thêm câu hỏi
              </Button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="mb-5 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm nội dung câu hỏi, môn học, chủ đề..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setCurrentPage(1)
              }}
            />
          </div>
          <SelectField
            value={filterSubjectId}
            onValueChange={(val) => {
              setFilterSubjectId(val)
              setFilterTopicId('')
              setCurrentPage(1)
            }}
            placeholder={`Tất cả môn học (${subjects.length})`}
            options={[
              { value: '', label: `Tất cả môn học (${subjects.length})` },
              ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
            ]}
          />
          <SelectField
            value={filterTopicId}
            disabled={!filterSubjectId}
            onValueChange={(val) => {
              setFilterTopicId(val)
              setCurrentPage(1)
            }}
            placeholder={filterSubjectId ? 'Tất cả chủ đề' : 'Chọn môn để lọc chủ đề'}
            options={[
              { value: '', label: 'Tất cả chủ đề' },
              ...filterTopics.map((t) => ({ value: String(t.id), label: t.name })),
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <SelectField
              value={filterDifficulty}
              onValueChange={(val) => {
                setFilterDifficulty(val)
                setCurrentPage(1)
              }}
              placeholder="Mức độ"
              options={[
                { value: '', label: 'Tất cả mức độ' },
                ...DIFFICULTY_LEVELS.map((d) => ({ value: d, label: DIFFICULTY_META[d].label })),
              ]}
            />
            <SelectField
              value={filterType}
              onValueChange={(val) => {
                setFilterType(val)
                setCurrentPage(1)
              }}
              placeholder="Loại"
              options={[
                { value: '', label: 'Tất cả loại' },
                ...QUESTION_TYPES.map((t) => ({ value: t, label: QUESTION_TYPE_LABELS[t] })),
              ]}
            />
          </div>
        </div>
      </Card>

      {isLoading ? (
        <LoadingPanel label="Đang tải ngân hàng câu hỏi..." />
      ) : totalQuestionItems === 0 ? (
        <EmptyState
          icon={Database}
          title="Chưa có câu hỏi phù hợp"
          description="Thử xóa bộ lọc hoặc tạo câu hỏi mới / Import Excel."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">STT</th>
                  <th className="px-4 py-3">Môn học</th>
                  <th className="px-4 py-3">Nội dung &amp; Đáp án</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3">Mức độ</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedQuestions.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <Badge className="border-slate-200 bg-slate-50 text-slate-700">{item.subjectName}</Badge>
                          {item.topicName && (
                            <Badge className="border-sky-200 bg-sky-50 text-sky-700">{item.topicName}</Badge>
                          )}
                        </div>
                      </td>
                      <td className="max-w-xl px-4 py-3.5">
                        <p className="font-medium text-slate-900">{item.content}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Tạo bởi: <span className="font-medium text-slate-600">{item.createdByUsername ?? 'Hệ thống'}</span>
                        </p>
                        <ProtectedImage
                          src={item.imageUrl}
                          alt={`Hình minh họa #${item.id}`}
                          className="mt-2 max-h-28 rounded-lg border border-slate-200 bg-white object-contain"
                          placeholderClassName="mt-2 h-24 w-32"
                        />
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {item.answers.map((ans, idx) => (
                          <span
                            key={ans.id ?? idx}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]',
                              ans.correct
                                ? 'border-emerald-200 bg-emerald-50 font-semibold text-emerald-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600',
                            )}
                          >
                            {ans.correct && <CheckCircle2 className="h-3 w-3" />}
                            {ans.content}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {QUESTION_TYPE_LABELS[item.type as keyof typeof QUESTION_TYPE_LABELS] ?? item.type}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill value={item.difficulty} metaMap={DIFFICULTY_META} />
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canUpdateQuestion && canModifyQuestion(item) && (
                          <Button variant="ghost" size="sm" onClick={() => openEditQuestion(item)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canDeleteQuestion && canModifyQuestion(item) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => void handleDeleteQuestion(item)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            totalItems={totalQuestionItems}
            currentPage={safePage}
            pageSize={pageSize}
            itemLabel="câu hỏi"
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </Card>
      )}

      {/* Create / Edit Question Modal */}
      <Modal
        open={questionModalOpen}
        onClose={() => setQuestionModalOpen(false)}
        title={editingQuestion ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi mới'}
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setQuestionModalOpen(false)}>
              Hủy
            </Button>
            <Button loading={savingQuestion} onClick={handleSaveQuestion}>
              Lưu câu hỏi
            </Button>
          </>
        }
      >
        <QuestionFormFields
          subjectId={qSubjectId}
          onSubjectChange={setQSubjectId}
          topicId={qTopicId}
          onTopicChange={setQTopicId}
          type={qType}
          onTypeChange={setQType}
          difficulty={qDifficulty}
          onDifficultyChange={setQDifficulty}
          content={qContent}
          onContentChange={setQContent}
          imageUrl={qImageUrl}
          onImageUrlChange={setQImageUrl}
          answers={qAnswers}
          onAnswersChange={setQAnswers}
          subjects={subjects}
          radioGroupName="bank-question-correct"
        />
      </Modal>

      {/* Add Subject Modal */}
      <Modal
        open={subjectModalOpen}
        onClose={() => {
          setSubjectModalOpen(false)
          setSubjectNameError(undefined)
        }}
        title="Thêm môn học mới"
        footer={
          <>
            <Button variant="outline" onClick={() => setSubjectModalOpen(false)}>
              Đóng
            </Button>
            <Button loading={savingSubject} onClick={handleCreateSubject}>
              Tạo môn học
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FieldLabel label="Tên môn học" required error={subjectNameError}>
            <Input
              hasError={Boolean(subjectNameError)}
              placeholder="VD: An toàn Ứng dụng Di động"
              value={newSubjectName}
              onChange={(e) => {
                setNewSubjectName(e.target.value)
                if (e.target.value.trim()) setSubjectNameError(undefined)
              }}
            />
          </FieldLabel>
          <FieldLabel label="Mô tả">
            <Textarea value={newSubjectDesc} onChange={(e) => setNewSubjectDesc(e.target.value)} />
          </FieldLabel>
        </div>
      </Modal>

      <QuestionBankImportModal
        key={importModalOpen ? 'import-open' : 'import-closed'}
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        subjects={subjects}
        existingQuestions={importExistingQuestions}
        loadTopicsForSubjects={loadTopicsForSubjects}
        onImported={async () => {
          await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.QUESTIONS })
        }}
      />
    </div>
  )
}
