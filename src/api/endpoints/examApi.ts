import { httpClient, unwrapApi } from '../httpClient'
import type { PageResponse } from '@/types/api'
import type {
  Exam,
  ExamCreateRequest,
  ExamGenerateRequest,
  ExamIntegrityVerify,
  ExamQuestion,
  ExamQuestionCreateRequest,
  ExamRelease,
  ExamReleaseRequest,
  ExamUpdateRequest,
  ExamVersion,
} from '@/types/exam'

export const examApi = {
  getExams: () => unwrapApi<Exam[]>(httpClient.get('/api/exams')),

  getExamsPaged: (params: {
    search?: string
    status?: string
    schedule?: 'ALL' | 'ACTIVE' | 'ENDED'
    page: number
    size: number
  }) => {
    const clean: Record<string, string | number> = {
      page: params.page,
      size: params.size,
      schedule: params.schedule ?? 'ALL',
    }
    if (params.search?.trim()) clean.search = params.search.trim()
    if (params.status?.trim()) clean.status = params.status.trim()
    return unwrapApi<PageResponse<Exam>>(httpClient.get('/api/exams/paged', { params: clean }))
  },

  getExamQuestions: (examId: number) => unwrapApi<ExamQuestion[]>(httpClient.get(`/api/exams/${examId}/questions`)),

  createExam: (payload: ExamCreateRequest) => unwrapApi<Exam>(httpClient.post('/api/exams', payload)),

  updateExam: (examId: number, payload: ExamUpdateRequest) => unwrapApi<Exam>(httpClient.put(`/api/exams/${examId}`, payload)),

  deleteExam: (examId: number) => unwrapApi<string>(httpClient.delete(`/api/exams/${examId}`)),

  cloneExam: (examId: number) => unwrapApi<Exam>(httpClient.post(`/api/exams/${examId}/clone`)),

  generateExam: (payload: ExamGenerateRequest) => unwrapApi<Exam>(httpClient.post('/api/exams/generate', payload)),

  createExamQuestion: (examId: number, payload: ExamQuestionCreateRequest) =>
    unwrapApi<ExamQuestion>(httpClient.post(`/api/exams/${examId}/questions`, payload)),

  updateExamQuestion: (examId: number, questionId: number, payload: ExamQuestionCreateRequest) =>
    unwrapApi<ExamQuestion>(httpClient.put(`/api/exams/${examId}/questions/${questionId}`, payload)),

  createExamQuestionsBatch: (examId: number, questions: ExamQuestionCreateRequest[]) =>
    unwrapApi<ExamQuestion[]>(httpClient.post(`/api/exams/${examId}/questions/batch`, { questions })),

  submitForReview: (examId: number) => unwrapApi<Exam>(httpClient.post(`/api/exams/${examId}/submit-review`)),

  verifyIntegrity: (examId: number) => unwrapApi<ExamIntegrityVerify>(httpClient.post(`/api/exams/${examId}/verify-integrity`)),

  getVersions: (examId: number) => unwrapApi<ExamVersion[]>(httpClient.get(`/api/exams/${examId}/versions`)),

  getReleasesByExam: (examId: number) => unwrapApi<ExamRelease[]>(httpClient.get(`/api/releases/exams/${examId}`)),

  releaseExam: (examId: number, payload: ExamReleaseRequest) =>
    unwrapApi<ExamRelease[]>(httpClient.post(`/api/releases/exams/${examId}`, payload)),

  revokeRelease: (releaseId: number, reason: string) =>
    unwrapApi<ExamRelease>(httpClient.post(`/api/releases/${releaseId}/revoke`, { reason })),

  revokeAllReleases: (examId: number, reason: string) =>
    unwrapApi<ExamRelease[]>(httpClient.post(`/api/releases/exams/${examId}/revoke`, { reason })),
}
