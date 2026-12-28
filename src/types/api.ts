export interface ApiResponse<T> {
  success: boolean
  code: number
  message: string
  data: T
}

export interface ApiErrorShape {
  message?: string
  error?: string
  code?: number
  status?: number
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}
