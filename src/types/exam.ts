export interface Exam {
  id: number
  code: string
  title: string
  durationMinutes: number
  scorePerQuestion: number
  maxScore?: number | null
  startTime: string | null
  endTime: string | null
  maxAttempts: number
  shuffleQuestions: boolean
  shuffleAnswers: boolean
  showAnswersAfterSubmit: boolean
  status: string
  versionNo: number | null
  releaseId: number | null
  releaseStatus: string | null
  groupIds: number[]
  totalQuestions: number
  latestReviewAction: string | null
  latestReviewComment: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface ExamCreateRequest {
  title: string
  durationMinutes: number
  scorePerQuestion: number
  maxScore?: number | null
  startTime?: string | null
  endTime?: string | null
  maxAttempts?: number
  shuffleQuestions?: boolean
  shuffleAnswers?: boolean
  showAnswersAfterSubmit?: boolean
  groupIds?: number[]
}

export type ExamUpdateRequest = ExamCreateRequest

export interface ExamGenerateRequest {
  title: string
  durationMinutes: number
  scorePerQuestion: number
  maxScore?: number | null
  subjectId?: number | null
  topicId?: number | null
  easyCount: number
  mediumCount: number
  hardCount: number
  startTime?: string | null
  endTime?: string | null
  maxAttempts?: number
  groupIds?: number[]
}

export interface AnswerOption {
  id: number
  content: string
  correct: boolean
  explanation: string | null
}

export interface ExamQuestion {
  examQuestionId: number
  questionId: number
  orderIndex: number
  score: number
  subjectId: number
  topicId: number | null
  content: string
  imageUrl: string | null
  type: string
  difficulty: string
  answers: AnswerOption[]
}

export interface ExamQuestionCreateRequest {
  subjectId: number
  topicId?: number | null
  content: string
  type: string
  difficulty: string
  orderIndex?: number | null
  score?: number | null
  imageUrl?: string | null
  answers: Array<{
    content: string
    correct: boolean
    explanation?: string | null
  }>
}

export interface ExamApproval {
  id: number
  examId: number
  examVersionId: number
  versionNo: number
  approverId: number | null
  approverUsername: string | null
  approverFullName: string | null
  creatorId: number | null
  decision: string
  comment: string | null
  decidedAt: string
  integrityTag: string | null
  examStatus: string
}

export interface ExamVersion {
  id: number
  examId: number
  versionNo: number
  status: string
  notes?: string | null
  createdAt: string
  updatedAt?: string | null
  integrityTag?: string | null
}

export interface ExamReviewDetail {
  exam: Exam
  questions: ExamQuestion[]
  versions: ExamVersion[]
  approvals: ExamApproval[]
  integritySigned: boolean
}

export interface ExamIntegrityVerify {
  examId: number
  examVersionId: number
  versionNo: number
  status: string
  integrityTag: string | null
  valid: boolean
  verifiedAt: string
}

export interface ExamRelease {
  id: number
  examId: number
  examCode: string
  examTitle: string
  examVersionId: number
  versionNo: number
  groupId: number
  groupName: string
  startTime: string | null
  endTime: string | null
  status: string
  releasedByUsername: string
  releasedByFullName: string | null
  releasedAt: string
  revokedByUsername: string | null
  revokedAt: string | null
  revokeReason: string | null
  cancelledAttemptsCount: number | null
}

export interface ExamReleaseRequest {
  groupIds: number[]
  startTime?: string | null
  endTime?: string | null
}
