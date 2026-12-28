import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ShieldAlert, ShieldCheck } from 'lucide-react'
import { authApi } from '@/api/endpoints/authApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Card'
import { FieldLabel, Input } from '@/components/ui/FormControls'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { VALIDATION_LIMITS } from '@/config/constants'
import type { MfaSetupResponse } from '@/types/auth'
import { useAuth } from './AuthContext'

export function MfaSettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, refreshProfile } = useAuth()
  const { toastSuccess, toastError } = useToast()

  const [setupData, setSetupData] = useState<MfaSetupResponse | null>(null)
  const [otpCode, setOtpCode] = useState('')
  const [loading, setLoading] = useState(false)

  const handleInitSetup = async () => {
    setLoading(true)
    try {
      const res = await authApi.setupMfa()
      setSetupData(res)
      setOtpCode('')
    } catch (error) {
      toastError('Không thể khởi tạo MFA', extractErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmEnable = async () => {
    setLoading(true)
    try {
      await authApi.confirmMfa(otpCode.trim())
      await refreshProfile()
      setSetupData(null)
      setOtpCode('')
      toastSuccess('Đã kích hoạt 2FA (TOTP)')
      onClose()
    } catch (error) {
      toastError('Xác nhận OTP thất bại', extractErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  const handleDisable = async () => {
    setLoading(true)
    try {
      await authApi.disableMfa(otpCode.trim())
      await refreshProfile()
      setOtpCode('')
      toastSuccess('Đã tắt xác thực 2FA')
      onClose()
    } catch (error) {
      toastError('Không thể tắt 2FA', extractErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  const mfaEnabled = Boolean(user?.mfaEnabled)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bảo mật tài khoản & Xác thực 2FA (TOTP)"
      subtitle="Dùng ứng dụng Google Authenticator hoặc Microsoft Authenticator."
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2.5">
            {mfaEnabled ? (
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-amber-600" />
            )}
            <div>
              <p className="text-sm font-bold text-slate-900">{user?.fullName || user?.username}</p>
              <p className="text-xs text-slate-500">Trạng thái TOTP hiện tại</p>
            </div>
          </div>
          <Badge
            className={
              mfaEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }
          >
            {mfaEnabled ? 'Đã bật 2FA' : 'Chưa bật 2FA'}
          </Badge>
        </div>

        {!mfaEnabled && !setupData && (
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              Tài khoản đặc quyền nên bật xác thực hai lớp (TOTP) để bảo vệ thao tác phê duyệt đề thi và quản trị hệ
              thống.
            </p>
            <Button onClick={handleInitSetup} loading={loading} className="w-full">
              Tạo mã bí mật &amp; QR Code mới
            </Button>
          </div>
        )}

        {!mfaEnabled && setupData && (
          <div className="space-y-4">
            {setupData.otpAuthUri && (
              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4">
                <QRCodeSVG value={setupData.otpAuthUri} size={164} />
                {setupData.secret && (
                  <p className="mt-3 rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs text-slate-800 select-all">
                    Secret: {setupData.secret}
                  </p>
                )}
              </div>
            )}

            <FieldLabel label="Nhập mã OTP 6 số để xác nhận bật 2FA" required>
              <Input
                inputMode="numeric"
                maxLength={VALIDATION_LIMITS.TOTP_CODE_LENGTH}
                className="font-mono text-center tracking-widest"
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
              />
            </FieldLabel>

            <Button
              variant="success"
              className="w-full"
              loading={loading}
              disabled={otpCode.length !== VALIDATION_LIMITS.TOTP_CODE_LENGTH}
              onClick={handleConfirmEnable}
            >
              Xác nhận kích hoạt 2FA
            </Button>
          </div>
        )}

        {mfaEnabled && (
          <div className="space-y-4">
            <FieldLabel label="Nhập mã OTP hiện tại nếu muốn tắt 2FA" required>
              <Input
                inputMode="numeric"
                maxLength={VALIDATION_LIMITS.TOTP_CODE_LENGTH}
                className="font-mono text-center tracking-widest"
                placeholder="000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
              />
            </FieldLabel>
            <Button
              variant="danger"
              className="w-full"
              loading={loading}
              disabled={otpCode.length !== VALIDATION_LIMITS.TOTP_CODE_LENGTH}
              onClick={handleDisable}
            >
              Tắt xác thực hai lớp
            </Button>
          </div>
        )}
      </div>
    </Modal>
  )
}
