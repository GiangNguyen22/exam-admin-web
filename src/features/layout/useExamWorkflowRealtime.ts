import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { approvalApi } from '@/api/endpoints/approvalApi'
import { useToast } from '@/components/ui/Toast'
import { PERMISSIONS, QUERY_KEYS } from '@/config/constants'
import { useAuth } from '@/features/auth/AuthContext'
import {
  ExamWorkflowStompClient,
  type ExamWorkflowEventPayload,
} from '@/services/ws/examWorkflowSocket'

export function useExamWorkflowRealtime(): { pendingApprovalCount: number } {
  const queryClient = useQueryClient()
  const { user, hasAnyPermission } = useAuth()
  const { toastInfo, toastSuccess, toastWarning, toastError } = useToast()

  const toastRef = useRef({ toastInfo, toastSuccess, toastWarning, toastError })
  useEffect(() => {
    toastRef.current = { toastInfo, toastSuccess, toastWarning, toastError }
  }, [toastInfo, toastSuccess, toastWarning, toastError])

  const canReceiveApprovals = hasAnyPermission([
    PERMISSIONS.EXAM_REVIEW,
    PERMISSIONS.EXAM_APPROVE,
    PERMISSIONS.EXAM_REJECT,
  ])

  const canReceiveTeacherUpdates =
    Boolean(user?.id) &&
    hasAnyPermission([
      PERMISSIONS.EXAM_CREATE,
      PERMISSIONS.EXAM_GENERATE,
      PERMISSIONS.EXAM_SUBMIT_REVIEW,
      PERMISSIONS.EXAM_RELEASE,
      PERMISSIONS.EXAM_REVOKE,
      PERMISSIONS.EXAM_DELETE,
    ])

  const teacherUserId = canReceiveTeacherUpdates ? (user?.id ?? null) : null
  const canQueryPendingQueue = hasAnyPermission([PERMISSIONS.EXAM_REVIEW])

  const { data: pendingExams = [] } = useQuery({
    queryKey: QUERY_KEYS.APPROVAL_PENDING,
    queryFn: approvalApi.getPendingExams,
    enabled: canQueryPendingQueue,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })

  useEffect(() => {
    if (!canReceiveApprovals && teacherUserId === null) {
      return
    }

    const client = new ExamWorkflowStompClient()

    const handleApprovalEvent = (event: ExamWorkflowEventPayload) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.APPROVAL_PENDING })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.APPROVAL_REVIEWED })
      if (event.examId) {
        void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.APPROVAL_DETAIL(event.examId) })
      }
      if (event.eventType === 'SUBMITTED') {
        toastRef.current.toastInfo(
          'Có đề thi mới chờ duyệt',
          `${event.title} (${event.examCode} · v${event.versionNo})`,
        )
      }
    }

    const handleTeacherEvent = (event: ExamWorkflowEventPayload) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAMS })
      if (event.examId) {
        void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAM_VERSIONS(event.examId) })
        void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.EXAM_RELEASES(event.examId) })
      }

      const subtitle = `${event.title} (${event.examCode} · v${event.versionNo})`
      if (event.eventType === 'APPROVED') {
        toastRef.current.toastSuccess('Đề thi đã được phê duyệt & ký HMAC', subtitle)
      } else if (event.eventType === 'CHANGES_REQUESTED') {
        toastRef.current.toastWarning('Đề thi cần chỉnh sửa', event.comment || subtitle)
      } else if (event.eventType === 'REJECTED') {
        toastRef.current.toastError('Đề thi đã bị từ chối', event.comment || subtitle)
      } else if (event.eventType === 'IN_REVIEW') {
        toastRef.current.toastInfo('Đề thi đang được thẩm định', subtitle)
      }
    }

    void client.connect({
      subscribeApprovals: canReceiveApprovals,
      teacherUserId,
      onApprovalEvent: handleApprovalEvent,
      onTeacherEvent: handleTeacherEvent,
    })

    return () => {
      client.disconnect()
    }
  }, [canReceiveApprovals, teacherUserId, queryClient])

  return {
    pendingApprovalCount: canQueryPendingQueue ? pendingExams.length : 0,
  }
}
