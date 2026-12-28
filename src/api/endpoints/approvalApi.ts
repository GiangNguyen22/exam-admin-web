import { httpClient, unwrapApi } from '../httpClient'
import type { Exam, ExamApproval, ExamIntegrityVerify, ExamReviewDetail } from '@/types/exam'

export const approvalApi = {
  getPendingExams: () => unwrapApi<Exam[]>(httpClient.get('/api/approvals/pending')),

  getReviewedExams: () => unwrapApi<Exam[]>(httpClient.get('/api/approvals/reviewed')),

  getExamForReview: (examId: number) => unwrapApi<ExamReviewDetail>(httpClient.get(`/api/approvals/exams/${examId}`)),

  getApprovalHistory: (examId: number) => unwrapApi<ExamApproval[]>(httpClient.get(`/api/approvals/exams/${examId}/history`)),

  startReview: (examId: number, comment?: string) =>
    unwrapApi<ExamApproval>(httpClient.post(`/api/approvals/exams/${examId}/start-review`, comment ? { comment } : undefined)),

  approveExam: (examId: number, payload: { comment?: string; otpCode?: string }) =>
    unwrapApi<ExamApproval>(httpClient.post(`/api/approvals/exams/${examId}/approve`, payload)),

  rejectExam: (examId: number, comment: string) =>
    unwrapApi<ExamApproval>(httpClient.post(`/api/approvals/exams/${examId}/reject`, { comment })),

  requestChanges: (examId: number, comment: string) =>
    unwrapApi<ExamApproval>(httpClient.post(`/api/approvals/exams/${examId}/request-changes`, { comment })),

  verifyIntegrity: (examId: number) => unwrapApi<ExamIntegrityVerify>(httpClient.post(`/api/approvals/exams/${examId}/verify-integrity`)),
}
