import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Bell, Eye, Radio, RefreshCw } from 'lucide-react'
import { examApi } from '@/api/endpoints/examApi'
import { proctoringApi } from '@/api/endpoints/operationsApi'
import { extractErrorMessage } from '@/api/httpClient'
import { Button } from '@/components/ui/Button'
import { Badge, Card, CardHeader } from '@/components/ui/Card'
import { EmptyState, LoadingPanel, PageHeader, StatusPill } from '@/components/ui/Feedback'
import { FieldLabel, Textarea } from '@/components/ui/FormControls'
import { Modal } from '@/components/ui/Modal'
import { SelectField } from '@/components/ui/SelectField'
import { useToast } from '@/components/ui/Toast'
import { PROCTORING_ATTEMPT_STATUS_META, QUERY_KEYS, RISK_LEVEL_META } from '@/config/constants'
import { ProctoringStompClient, type WsConnectionState } from '@/services/ws/proctoringSocket'
import type { ProctoringEvent, StudentProctoringStatus } from '@/types/report'
import { cn } from '@/utils/cn'
import { formatShortTime } from '@/utils/formatters'

const WS_STATE_UI: Record<WsConnectionState, { label: string; dotClass: string; badgeClass: string }> = {
  connected: {
    label: 'STOMP Realtime Connected',
    dotClass: 'bg-emerald-500 animate-pulse',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  connecting: {
    label: 'Đang kết nối WS...',
    dotClass: 'bg-amber-500 animate-pulse',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  error: {
    label: 'Lỗi kết nối WS',
    dotClass: 'bg-rose-500',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  disconnected: {
    label: 'Chưa kết nối WS',
    dotClass: 'bg-slate-400',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600',
  },
}

export function ProctoringMonitorPage() {
  const queryClient = useQueryClient()
  const { toastSuccess, toastError, toastInfo } = useToast()

  const { data: exams = [] } = useQuery({
    queryKey: QUERY_KEYS.EXAMS,
    queryFn: examApi.getExams,
  })

  const [selectedExamId, setSelectedExamId] = useState<number>(0)
  const [wsState, setWsState] = useState<WsConnectionState>('disconnected')
  const [wsEventsByExam, setWsEventsByExam] = useState<Record<number, ProctoringEvent[]>>({})
  const stompRef = useRef<ProctoringStompClient | null>(null)

  const [alertTarget, setAlertTarget] = useState<StudentProctoringStatus | null>(null)
  const [alertMessage, setAlertMessage] = useState('')
  const [alertMessageError, setAlertMessageError] = useState<string | undefined>()
  const [alertSeverity, setAlertSeverity] = useState<'WARNING' | 'CRITICAL'>('WARNING')
  const [sendingAlert, setSendingAlert] = useState(false)

  const activeExamId = selectedExamId || exams[0]?.id || 0

  const { data: summary, isLoading: loadingSummary, refetch: refetchSummary } = useQuery({
    queryKey: QUERY_KEYS.PROCTORING_SUMMARY(activeExamId),
    queryFn: () => proctoringApi.getSummary(activeExamId),
    enabled: activeExamId > 0,
  })

  const { data: initialEvents = [], isLoading: loadingEvents } = useQuery({
    queryKey: QUERY_KEYS.PROCTORING_EVENTS(activeExamId),
    queryFn: () => proctoringApi.getEvents(activeExamId),
    enabled: activeExamId > 0,
  })

  const liveEvents = useMemo(() => {
    const realtime = wsEventsByExam[activeExamId] ?? []
    const seen = new Set(realtime.map((e) => e.id))
    return [...realtime, ...initialEvents.filter((e) => !seen.has(e.id))].slice(0, 100)
  }, [wsEventsByExam, activeExamId, initialEvents])

  useEffect(() => {
    if (!activeExamId) return
    const client = new ProctoringStompClient(setWsState)
    stompRef.current = client

    void client.subscribeExam(activeExamId, (payload) => {
      const event = payload as ProctoringEvent
      if (!event?.id) return
      setWsEventsByExam((prev) => {
        const current = prev[activeExamId] ?? []
        return {
          ...prev,
          [activeExamId]: [event, ...current.filter((item) => item.id !== event.id)].slice(0, 100),
        }
      })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROCTORING_SUMMARY(activeExamId) })
      if (event.riskLevel === 'HIGH' || event.riskLevel === 'CRITICAL') {
        toastInfo(
          `Cảnh báo ${event.riskLevel}: ${event.studentName || event.username}`,
          `${event.eventType} — Risk ${event.cheatRiskScore ?? 0}`,
        )
      }
    })

    return () => {
      client.disconnect()
      stompRef.current = null
    }
  }, [activeExamId, queryClient, toastInfo])

  const handleSendAlert = async () => {
    if (!activeExamId || !alertTarget) return
    if (!alertMessage.trim()) {
      setAlertMessageError('Vui lòng nhập nội dung cảnh báo.')
      return
    }
    setSendingAlert(true)
    try {
      await proctoringApi.sendAlertToStudent(activeExamId, alertTarget.studentId, {
        message: alertMessage.trim(),
        severity: alertSeverity,
      })
      setAlertTarget(null)
      setAlertMessage('')
      toastSuccess(`Đã gửi cảnh báo tới ${alertTarget.studentName || alertTarget.username}`)
    } catch (error) {
      toastError('Gửi cảnh báo thất bại', extractErrorMessage(error))
    } finally {
      setSendingAlert(false)
    }
  }

  const wsBadge = WS_STATE_UI[wsState]
  const students = summary?.students ?? []

  return (
    <div>
      <PageHeader
        title="Giám sát Phòng thi Trực tuyến (Realtime STOMP)"
        description="Theo dõi điểm rủi ro gian lận theo thời gian thực và gửi cảnh báo trực tiếp về màn hình thí sinh."
        actions={
          <div className="flex items-center gap-2">
            <Badge className={wsBadge.badgeClass}>
              <span className={cn('h-2 w-2 rounded-full', wsBadge.dotClass)} />
              {wsBadge.label}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => void refetchSummary()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Làm mới
            </Button>
          </div>
        }
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-700">Phòng thi đang giám sát:</span>
          <div className="min-w-[280px] flex-1 max-w-lg">
            <SelectField
              value={String(activeExamId || '')}
              placeholder="Chọn phòng thi..."
              onValueChange={(val) => setSelectedExamId(Number(val))}
              options={exams.map((e) => ({
                value: String(e.id),
                label: `[${e.code}] ${e.title}`,
              }))}
            />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Student Risk Summary Table */}
        <Card className="overflow-hidden xl:col-span-7">
          <CardHeader
            title={`Tổng hợp thí sinh (${students.length})`}
            description="Sắp xếp theo mức độ rủi ro gian lận và số lần vi phạm."
          />
          {loadingSummary ? (
            <LoadingPanel />
          ) : students.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={Eye} title="Chưa có dữ liệu giám sát cho kỳ thi này" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Thí sinh</th>
                    <th className="px-4 py-3">Risk Score</th>
                    <th className="px-4 py-3">Mức độ</th>
                    <th className="px-4 py-3">Sự kiện gần nhất</th>
                    <th className="px-4 py-3 text-right">Cảnh báo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {students.map((st) => {
                    const canSendAlert =
                      st.canAlert !== false && (!st.examStatus || st.examStatus === 'DOING')
                    return (
                      <tr key={st.studentId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">{st.studentName || st.username}</span>
                            {st.examStatus && (
                              <StatusPill value={st.examStatus} metaMap={PROCTORING_ATTEMPT_STATUS_META} />
                            )}
                          </div>
                          <div className="font-mono text-xs text-slate-500">
                            {st.username} · {st.violationCount} sự kiện
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">{st.cheatRiskScore}</td>
                        <td className="px-4 py-3">
                          <StatusPill value={st.riskLevel} metaMap={RISK_LEVEL_META} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div className="font-semibold">{st.latestEventType || '—'}</div>
                          <div className="line-clamp-1 text-slate-400">{st.latestDetails}</div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canSendAlert ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setAlertTarget(st)
                                setAlertSeverity('WARNING')
                                setAlertMessage(
                                  'Vui lòng giữ màn hình làm bài tập trung, không thoát khỏi ứng dụng.',
                                )
                              }}
                            >
                              <Bell className="h-3.5 w-3.5 text-amber-600" />
                              Nhắc nhở
                            </Button>
                          ) : (
                            <span
                              title="Thí sinh đã nộp bài hoặc kết thúc phiên thi"
                              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-400"
                            >
                              Đã kết thúc
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Live WebSocket Event Stream */}
        <Card className="flex flex-col xl:col-span-5">
          <CardHeader
            title="Luồng sự kiện thời gian thực"
            description="Tự động cập nhật khi thí sinh rời app, chia màn hình, hoặc chụp ảnh."
            actions={<Radio className="h-4 w-4 text-indigo-600" />}
          />
          <div className="max-h-[560px] flex-1 space-y-2.5 overflow-y-auto p-4">
            {loadingEvents ? (
              <LoadingPanel />
            ) : liveEvents.length === 0 ? (
              <EmptyState icon={AlertTriangle} title="Chưa ghi nhận vi phạm nào" />
            ) : (
              liveEvents.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{ev.studentName || ev.username}</span>
                    <div className="flex items-center gap-1.5">
                      {ev.riskLevel && <StatusPill value={ev.riskLevel} metaMap={RISK_LEVEL_META} />}
                      <span className="font-mono text-[11px] text-slate-400">{formatShortTime(ev.createdAt)}</span>
                    </div>
                  </div>
                  <p className="mt-1 font-mono font-semibold text-indigo-700">{ev.eventType}</p>
                  {ev.details && <p className="mt-0.5 text-slate-600">{ev.details}</p>}
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Send Alert Modal */}
      <Modal
        open={Boolean(alertTarget)}
        onClose={() => {
          setAlertTarget(null)
          setAlertMessageError(undefined)
        }}
        title={alertTarget ? `Gửi cảnh báo tới: ${alertTarget.studentName || alertTarget.username}` : 'Gửi cảnh báo'}
        footer={
          <>
            <Button variant="outline" onClick={() => setAlertTarget(null)}>
              Hủy
            </Button>
            <Button
              variant={alertSeverity === 'CRITICAL' ? 'danger' : 'primary'}
              loading={sendingAlert}
              onClick={handleSendAlert}
            >
              Gửi cảnh báo qua STOMP
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FieldLabel label="Mức độ cảnh báo">
            <SelectField
              value={alertSeverity}
              onValueChange={(val) => setAlertSeverity(val as 'WARNING' | 'CRITICAL')}
              options={[
                { value: 'WARNING', label: 'WARNING — Cảnh báo nhắc nhở' },
                { value: 'CRITICAL', label: 'CRITICAL — Cảnh báo nghiêm trọng' },
              ]}
            />
          </FieldLabel>
          <FieldLabel label="Nội dung thông báo hiển thị trên Android" required error={alertMessageError}>
            <Textarea
              hasError={Boolean(alertMessageError)}
              value={alertMessage}
              onChange={(e) => {
                setAlertMessage(e.target.value)
                if (e.target.value.trim()) setAlertMessageError(undefined)
              }}
            />
          </FieldLabel>
        </div>
      </Modal>
    </div>
  )
}
