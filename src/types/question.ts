import type { AnswerOption } from './exam'

export interface Subject {
  id: number
  name: string
  description: string | null
}

export interface Topic {
  id: number
  subjectId: number
  subjectName?: string | null
  name: string
  description: string | null
}

export interface Question {
  id: number
  subjectId: number
  subjectName: string
  topicId: number | null
  topicName: string | null
  content: string
  imageUrl: string | null
  type: string
  difficulty: string
  createdById?: number | null
  createdByUsername?: string | null
  answers: AnswerOption[]
}

export interface QuestionCreateRequest {
  subjectId: number
  topicId?: number | null
  content: string
  type: string
  difficulty: string
  imageUrl?: string | null
  answers: Array<{
    content: string
    correct: boolean
    explanation?: string | null
  }>
}

export interface QuestionImportError {
  rowNumber: number
  questionKey: string | null
  field: string
  message: string
}

export interface QuestionImportResponse {
  success: boolean
  totalGroups: number
  importedQuestions: number
  importedAnswers: number
  errors: QuestionImportError[]
}

export interface ParsedExamExcelRow {
  rowNumber: number
  orderIndex: number
  subjectName: string
  topicName: string
  subjectId: number | null
  topicId: number | null
  content: string
  type: string
  difficulty: string
  score: number | null
  answers: Array<{
    label: string
    content: string
    correct: boolean
    explanation: string
  }>
  errors: string[]
  isValid: boolean
}

export interface ParsedQuestionBankGroup {
  questionKey: string
  firstRowNumber: number
  rowCount: number
  subjectId: number | null
  subjectName: string
  topicId: number | null
  topicName: string
  content: string
  type: string
  difficulty: string
  answers: Array<{
    rowNumber: number
    content: string
    correct: boolean
    explanation: string
  }>
  errors: string[]
  isDuplicate: boolean
  isValid: boolean
}

export interface ParsedQuestionBankResult {
  fileName: string
  totalExcelRows: number
  groups: ParsedQuestionBankGroup[]
  validCount: number
  errorCount: number
  duplicateCount: number
}

export interface AnswerDraft {
  content: string
  correct: boolean
  explanation: string
}

export function createDefaultAnswers(): AnswerDraft[] {
  return [
    { content: '', correct: true, explanation: '' },
    { content: '', correct: false, explanation: '' },
    { content: '', correct: false, explanation: '' },
    { content: '', correct: false, explanation: '' },
  ]
}
