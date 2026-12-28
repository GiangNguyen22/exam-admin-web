import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { authApi } from '@/api/endpoints/authApi'
import {
  clearAuthStorage,
  extractErrorMessage,
  getStoredAccessToken,
  getStoredRefreshToken,
  persistAuthTokens,
  setUnauthorizedHandler,
} from '@/api/httpClient'
import { WEB_ALLOWED_ROLES, type RoleName } from '@/config/constants'
import type { LoginResponse, UserProfile } from '@/types/auth'

interface AuthContextValue {
  user: UserProfile | null
  roles: string[]
  permissions: string[]
  isAuthenticated: boolean
  isInitializing: boolean
  loginWithCredentials: (username: string, password: string) => Promise<{ mfaRequired: boolean; challengeToken: string | null }>
  completeMfaLogin: (challengeToken: string, code: string) => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  hasAnyRole: (allowed: readonly RoleName[]) => boolean
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (allowed: readonly string[]) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function hasWebPortalAccess(roles: readonly string[]): boolean {
  return roles.some((role) => (WEB_ALLOWED_ROLES as readonly string[]).includes(role))
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [isInitializing, setIsInitializing] = useState<boolean>(() => Boolean(getStoredAccessToken()))

  const resetLocalSession = useCallback(() => {
    clearAuthStorage()
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  const loadUserProfile = useCallback(async () => {
    const profile = await authApi.getProfile()
    if (!hasWebPortalAccess(profile.roles)) {
      clearAuthStorage()
      setUser(null)
      throw new Error(
        'Tài khoản Thí sinh (STUDENT) không được phép truy cập Cổng Quản trị Web. Vui lòng sử dụng ứng dụng Android ExamApplication.',
      )
    }
    persistAuthTokens(getStoredAccessToken(), getStoredRefreshToken(), profile.roles)
    setUser(profile)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      resetLocalSession()
    })
    return () => setUnauthorizedHandler(null)
  }, [resetLocalSession])

  useEffect(() => {
    let mounted = true
    if (!getStoredAccessToken()) {
      return
    }
    loadUserProfile()
      .catch(() => {
        if (mounted) resetLocalSession()
      })
      .finally(() => {
        if (mounted) setIsInitializing(false)
      })
    return () => {
      mounted = false
    }
  }, [loadUserProfile, resetLocalSession])

  const finalizeTokenLogin = useCallback(
    async (response: LoginResponse) => {
      if (!hasWebPortalAccess(response.roles ?? [])) {
        clearAuthStorage()
        throw new Error(
          'Tài khoản Thí sinh (STUDENT) chỉ được phép làm bài trên ứng dụng Android an toàn (Kiosk Mode & Device Binding).',
        )
      }
      persistAuthTokens(response.accessToken, response.refreshToken, response.roles)
      await loadUserProfile()
    },
    [loadUserProfile],
  )

  const loginWithCredentials = useCallback(
    async (username: string, password: string) => {
      const response = await authApi.login({ username: username.trim(), password })
      if (!hasWebPortalAccess(response.roles ?? [])) {
        throw new Error(
          'Tài khoản Thí sinh (STUDENT) bị chặn trên trình duyệt Web để đảm bảo chống gian lận trên ứng dụng Android.',
        )
      }
      if (response.mfaRequired && response.mfaChallengeToken) {
        return { mfaRequired: true, challengeToken: response.mfaChallengeToken }
      }
      await finalizeTokenLogin(response)
      return { mfaRequired: false, challengeToken: null }
    },
    [finalizeTokenLogin],
  )

  const completeMfaLogin = useCallback(
    async (challengeToken: string, code: string) => {
      const response = await authApi.verifyMfaLogin({
        mfaChallengeToken: challengeToken,
        code: code.trim(),
      })
      await finalizeTokenLogin(response)
    },
    [finalizeTokenLogin],
  )

  const logout = useCallback(async () => {
    const refreshToken = getStoredRefreshToken()
    try {
      await authApi.logout(refreshToken)
    } catch {
      // Clear local session regardless of server errors
    } finally {
      resetLocalSession()
    }
  }, [resetLocalSession])

  const refreshProfile = useCallback(async () => {
    try {
      await loadUserProfile()
    } catch (error) {
      throw new Error(extractErrorMessage(error))
    }
  }, [loadUserProfile])

  const hasAnyRole = useCallback(
    (allowed: readonly RoleName[]) => {
      const currentRoles = user?.roles ?? []
      return allowed.some((r) => currentRoles.includes(r))
    },
    [user],
  )

  const hasPermission = useCallback(
    (permission: string) => {
      const currentPermissions = user?.permissions ?? []
      return currentPermissions.includes(permission)
    },
    [user],
  )

  const hasAnyPermission = useCallback(
    (allowed: readonly string[]) => {
      const currentPermissions = user?.permissions ?? []
      return allowed.some((perm) => currentPermissions.includes(perm))
    },
    [user],
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        roles: user?.roles ?? [],
        permissions: user?.permissions ?? [],
        isAuthenticated: Boolean(user),
        isInitializing,
        loginWithCredentials,
        completeMfaLogin,
        logout,
        refreshProfile,
        hasAnyRole,
        hasPermission,
        hasAnyPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
