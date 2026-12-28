import { httpClient, unwrapApi } from '../httpClient'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { Question, QuestionCreateRequest, QuestionImportResponse } from '@/types/question'

export const questionApi = {
  getQuestions: () => unwrapApi<Question[]>(httpClient.get('/api/questions')),

  getQuestionsPaged: (params: {
    search?: string
    subjectId?: string
    topicId?: string
    difficulty?: string
    type?: string
    page: number
    size: number
  }) => {
    const clean: Record<string, string | number> = {
      page: params.page,
      size: params.size,
    }
    if (params.search?.trim()) clean.search = params.search.trim()
    if (params.subjectId?.trim() && !Number.isNaN(Number(params.subjectId))) {
      clean.subjectId = Number(params.subjectId)
    }
    if (params.topicId?.trim() && !Number.isNaN(Number(params.topicId))) {
      clean.topicId = Number(params.topicId)
    }
    if (params.difficulty?.trim()) clean.difficulty = params.difficulty.trim()
    if (params.type?.trim()) clean.type = params.type.trim()
    return unwrapApi<PageResponse<Question>>(httpClient.get('/api/questions/paged', { params: clean }))
  },

  createQuestion: (payload: QuestionCreateRequest) => unwrapApi<Question>(httpClient.post('/api/questions', payload)),

  updateQuestion: (questionId: number, payload: QuestionCreateRequest) =>
    unwrapApi<Question>(httpClient.put(`/api/questions/${questionId}`, payload)),

  deleteQuestion: (questionId: number) => unwrapApi<string>(httpClient.delete(`/api/questions/${questionId}`)),

  importQuestionsExcel: async (file: File): Promise<QuestionImportResponse> => {
    const formData = new FormData()
    formData.append('file', file)
    const response = await httpClient.post<ApiResponse<QuestionImportResponse>>('/api/questions/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data.data
  },

  uploadQuestionImage: async (file: File): Promise<{ fileName: string; url: string }> => {
    const formData = new FormData()
    formData.append('file', file)
    const response = await httpClient.post<ApiResponse<{ fileName: string; url: string }>>(
      '/api/files/upload',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    )
    return response.data.data
  },
}
