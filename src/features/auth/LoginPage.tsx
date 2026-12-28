import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AlertTriangle, Eye, EyeOff, FileSpreadsheet, KeyRound, Lock, ShieldCheck } from 'lucide-react'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { FieldLabel, Input } from '@/components/ui/FormControls'
import { VALIDATION_LIMITS } from '@/config/constants'
import { ENV } from '@/config/env'
import { getDefaultRouteForRoles } from '@/config/navigation'
import { useAuth } from './AuthContext'

export function LoginPage() {
  const { isAuthenticated, roles, permissions, loginWithCredentials, completeMfaLogin } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null)
  const [otpCode, setOtpCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  if (isAuthenticated) {
    return <Navigate to={getDefaultRouteForRoles(roles, permissions)} replace />
  }

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.')
      return
    }
    setSubmitting(true)
    setErrorMsg(null)
    try {
      const result = await loginWithCredentials(username, password)
      if (result.mfaRequired && result.challengeToken) {
        setMfaChallengeToken(result.challengeToken)
        setOtpCode('')
        return
      }
      navigate('/', { replace: true })
    } catch (error) {
      setErrorMsg(extractErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const handleMfaSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!mfaChallengeToken || otpCode.trim().length !== VALIDATION_LIMITS.TOTP_CODE_LENGTH) {
      setErrorMsg(`Vui lòng nhập đúng mã OTP ${VALIDATION_LIMITS.TOTP_CODE_LENGTH} chữ số.`)
      return
    }
    setSubmitting(true)
    setErrorMsg(null)
    try {
      await completeMfaLogin(mfaChallengeToken, otpCode)
      navigate('/', { replace: true })
    } catch (error) {
      setErrorMsg(extractErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Left Hero Panel — Light Academic Indigo-Slate */}
      <div className="login-blueprint-bg relative flex flex-col justify-between border-b border-indigo-100 px-8 py-10 lg:col-span-6 lg:border-r lg:border-b-0 lg:px-14 lg:py-14">
        <div className="mx-auto my-auto w-full max-w-lg">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            <span>{ENV.APP_NAME}</span>
          </div>

          <h1 className="mt-6 text-3xl leading-tight font-extrabold text-[#1E3A5F] lg:text-4xl">
            Quản lý, Phê duyệt &amp; Phát hành Đề thi
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 lg:text-base">
            Nhập đề nhanh từ Excel, kiểm duyệt chặt chẽ, giám sát phòng thi và xuất báo cáo kết quả.
          </p>

          <div className="mt-8 grid gap-3.5">
            <div className="flex items-start gap-3.5 rounded-xl border border-indigo-100/90 bg-white/90 p-4 shadow-xs">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <FileSpreadsheet className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Soạn đề &amp; Thống kê trên Excel</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Xem trước câu hỏi ngay khi chọn file và xuất bảng điểm, nhật ký hệ thống ra PDF / Excel.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-xl border border-emerald-100 bg-white/90 p-4 shadow-xs">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <KeyRound className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Phê duyệt độc lập &amp; Bảo mật 2 lớp</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Tách riêng quyền soạn và quyền duyệt đề, hỗ trợ xác thực OTP khi đăng nhập và ký duyệt.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="mx-auto mt-8 w-full max-w-lg text-xs text-slate-500">
          Thí sinh vui lòng đăng nhập trên ứng dụng Android để làm bài thi.
        </p>
      </div>

      {/* Right Login Card Panel */}
      <div className="flex items-center justify-center bg-white px-6 py-12 lg:col-span-6 lg:px-14">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              {mfaChallengeToken ? <KeyRound className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <h2 className="mt-4 text-2xl font-bold text-slate-900">
              {mfaChallengeToken ? 'Xác thực hai lớp (2FA)' : 'Đăng nhập Cổng Quản trị'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mfaChallengeToken
                ? `Nhập mã OTP 6 chữ số từ ứng dụng xác thực cho ${username}.`
                : 'Dành cho Giảng viên, Người duyệt đề và Quản trị viên.'}
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!mfaChallengeToken ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <FieldLabel label="Tên đăng nhập" required>
                <Input
                  autoFocus
                  autoComplete="username"
                  placeholder="vd: teacher1, approver1, admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </FieldLabel>

              <FieldLabel label="Mật khẩu" required>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="pr-10"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </FieldLabel>

              <Button type="submit" size="lg" loading={submitting} className="mt-2 w-full">
                Đăng nhập hệ thống
              </Button>
            </form>
          ) : (
            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <FieldLabel label="Mã xác thực TOTP (6 chữ số)" required>
                <Input
                  autoFocus
                  inputMode="numeric"
                  maxLength={VALIDATION_LIMITS.TOTP_CODE_LENGTH}
                  className="font-mono text-center text-lg tracking-[0.35em]"
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                />
              </FieldLabel>

              <div className="flex gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setMfaChallengeToken(null)
                    setErrorMsg(null)
                  }}
                >
                  Quay lại
                </Button>
                <Button type="submit" loading={submitting} className="flex-1">
                  Xác nhận OTP
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
