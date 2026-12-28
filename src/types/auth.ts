export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  accessToken: string | null
  refreshToken: string | null
  tokenType: string
  roles: string[]
  mfaRequired: boolean
  mfaChallengeToken: string | null
}

export interface MfaVerifyRequest {
  mfaChallengeToken: string
  code: string
}

export interface MfaCodeRequest {
  code: string
}

export interface MfaSetupResponse {
  secret: string | null
  otpAuthUri: string | null
  mfaEnabled: boolean
}

export interface TokenRefreshResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
}

export interface UserProfile {
  id: number
  username: string
  fullName: string
  email: string | null
  phone: string | null
  studentId: string | null
  employeeCode: string | null
  status: string
  mfaEnabled: boolean
  roles: string[]
  permissions?: string[] | null
}
