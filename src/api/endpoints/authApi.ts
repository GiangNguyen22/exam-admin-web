import { httpClient, unwrapApi } from '../httpClient'
import type {
  LoginRequest,
  LoginResponse,
  MfaSetupResponse,
  MfaVerifyRequest,
  UserProfile,
} from '@/types/auth'

export const authApi = {
  login: (payload: LoginRequest) =>
    unwrapApi(httpClient.post<never>('/api/auth/login', payload)) as Promise<LoginResponse>,

  verifyMfaLogin: (payload: MfaVerifyRequest) =>
    unwrapApi(httpClient.post<never>('/api/auth/mfa/verify-login', payload)) as Promise<LoginResponse>,

  logout: (refreshToken: string | null) =>
    unwrapApi(httpClient.post<never>('/api/auth/logout', refreshToken ? { refreshToken } : undefined)) as Promise<void>,

  getProfile: () => unwrapApi<UserProfile>(httpClient.get('/api/users/me')),

  setupMfa: () => unwrapApi<MfaSetupResponse>(httpClient.post('/api/auth/mfa/setup')),

  confirmMfa: (code: string) => unwrapApi<MfaSetupResponse>(httpClient.post('/api/auth/mfa/confirm', { code })),

  disableMfa: (code: string) => unwrapApi<MfaSetupResponse>(httpClient.post('/api/auth/mfa/disable', { code })),

  issueWsTicket: () => unwrapApi<{ ticket: string; expiresInSeconds: number }>(httpClient.post('/api/ws-ticket')),
}
