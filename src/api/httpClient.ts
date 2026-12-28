import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { STORAGE_KEYS } from '@/config/constants'
import { ENV } from '@/config/env'
import type { ApiResponse } from '@/types/api'
import type { TokenRefreshResponse } from '@/types/auth'

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

let unauthorizedHandler: (() => void) | null = null
let activeRefreshPromise: Promise<string | null> | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

export function getStoredAccessToken(): string | null {
  return sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)
}

export function getStoredRefreshToken(): string | null {
  return sessionStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
}

export function persistAuthTokens(accessToken: string | null, refreshToken: string | null, roles?: string[]): void {
  if (accessToken) {
    sessionStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken)
  } else {
    sessionStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN)
  }
  if (refreshToken) {
    sessionStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken)
  } else {
    sessionStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN)
  }
  if (roles) {
    sessionStorage.setItem(STORAGE_KEYS.USER_ROLES, JSON.stringify(roles))
  }
}

export function clearAuthStorage(): void {
  sessionStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN)
  sessionStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN)
  sessionStorage.removeItem(STORAGE_KEYS.USER_ROLES)
}

export const httpClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 30_000,
  headers: {
    'Content-Type': 'application/json',
  },
})

httpClient.interceptors.request.use((config) => {
  const token = getStoredAccessToken()
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (activeRefreshPromise) {
    return activeRefreshPromise
  }

  const refreshToken = getStoredRefreshToken()
  if (!refreshToken) {
    return null
  }

  activeRefreshPromise = axios
    .post<ApiResponse<TokenRefreshResponse>>(
      `${ENV.API_BASE_URL}/api/auth/refresh`,
      { refreshToken },
      { headers: { 'Content-Type': 'application/json' }, timeout: 15_000 },
    )
    .then((response) => {
      const payload = response.data?.data
      if (payload?.accessToken) {
        persistAuthTokens(payload.accessToken, payload.refreshToken ?? refreshToken)
        return payload.accessToken
      }
      return null
    })
    .catch(() => null)
    .finally(() => {
      activeRefreshPromise = null
    })

  return activeRefreshPromise
}

httpClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalConfig = error.config as RetriableRequestConfig | undefined
    const status = error.response?.status
    const requestUrl = originalConfig?.url ?? ''

    const isAuthEndpoint =
      requestUrl.includes('/api/auth/login') ||
      requestUrl.includes('/api/auth/refresh') ||
      requestUrl.includes('/api/auth/mfa/verify-login')

    if (status === 401 && originalConfig && !originalConfig._retry && !isAuthEndpoint) {
      originalConfig._retry = true
      const nextToken = await refreshAccessTokenSingleFlight()
      if (nextToken) {
        originalConfig.headers.Authorization = `Bearer ${nextToken}`
        return httpClient.request(originalConfig)
      }
      clearAuthStorage()
      unauthorizedHandler?.()
    }

    return Promise.reject(error)
  },
)

export async function unwrapApi<T>(request: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  const response = await request
  if (!response.data?.success) {
    throw new Error(response.data?.message || 'Yêu cầu thất bại.')
  }
  return response.data.data
}

export function extractErrorMessage(error: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string; errors?: Record<string, string> } | undefined
    if (data?.message) return data.message
    if (error.response?.status === 409) {
      return 'Không thể thực hiện thao tác vì dữ liệu đang được liên kết hoặc đã phát sinh kết quả.'
    }
    if (data?.error) return data.error
    if (error.message === 'Network Error') {
      return 'Không thể kết nối đến máy chủ Backend. Kiểm tra kết nối mạng hoặc CORS.'
    }
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}

export function extractFieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error)) return {}
  const data = (error.response?.data as { data?: unknown } | undefined)?.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
  const result: Record<string, string> = {}
  for (const [key, val] of Object.entries(data)) {
    if (typeof val === 'string' && val.trim()) {
      result[key] = val
    }
  }
  return result
}

function parseFilenameFromContentDisposition(headerValue: string | undefined, fallback: string): string {
  if (!headerValue) return fallback
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(headerValue)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, ''))
    } catch {
      return utf8Match[1]
    }
  }
  const asciiMatch = /filename="?([^";]+)"?/i.exec(headerValue)
  return asciiMatch?.[1]?.trim() || fallback
}

export async function downloadAttachment(
  url: string,
  fallbackFilename: string,
  config?: AxiosRequestConfig,
): Promise<string> {
  const response = await httpClient.get<Blob>(url, {
    ...config,
    responseType: 'blob',
  })

  const disposition = response.headers['content-disposition'] as string | undefined
  const filename = parseFilenameFromContentDisposition(disposition, fallbackFilename)
  const blobUrl = URL.createObjectURL(response.data)

  try {
    const anchor = document.createElement('a')
    anchor.href = blobUrl
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  } finally {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
  }

  return filename
}
