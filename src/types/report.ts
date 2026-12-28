export interface StudentResultItem {
  resultId: number
  studentId: number
  studentCode: string | null
  studentName: string | null
  username: string
  score: number | null
  status: string
  startedAt: string | null
  submittedAt: string | null
}

export interface ExamReport {
  examId: number
  examCode: string
  examTitle: string
  totalResults: number
  submittedCount: number
  doingCount: number
  averageScore: number | null
  highestScore: number | null
  lowestScore: number | null
  results: StudentResultItem[]
}

export interface ProctoringEvent {
  id: number
  examId: number
  studentId: number
  studentName: string | null
  username: string
  eventType: string
  details: string | null
  createdAt: string
  cheatRiskScore: number | null
  riskLevel: string | null
}

export interface StudentProctoringStatus {
  studentId: number
  studentName: string | null
  username: string
  latestEventType: string | null
  latestDetails: string | null
  latestEventAt: string | null
  hasAlert: boolean
  alertLabel: string | null
  cheatRiskScore: number
  violationCount: number
  riskLevel: string
  examStatus?: string | null
  canAlert?: boolean
}

export interface ProctoringSummary {
  students: StudentProctoringStatus[]
}
