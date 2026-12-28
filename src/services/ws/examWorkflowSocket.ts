import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs'
import { authApi } from '@/api/endpoints/authApi'
import { getStoredAccessToken } from '@/api/httpClient'
import { resolveWsEndpointUrl } from '@/config/env'

export interface ExamWorkflowEventPayload {
  eventType: 'SUBMITTED' | 'IN_REVIEW' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED' | string
  examId: number
  examCode: string
  title: string
  versionNo: number
  status: string
  ownerId: number | null
  actorUsername: string | null
  comment: string | null
  occurredAt: string
}

interface SubscribeOptions {
  subscribeApprovals: boolean
  teacherUserId: number | null
  onApprovalEvent?: (event: ExamWorkflowEventPayload) => void
  onTeacherEvent?: (event: ExamWorkflowEventPayload) => void
}

function parseWorkflowPayload(message: IMessage): ExamWorkflowEventPayload | null {
  try {
    return JSON.parse(message.body) as ExamWorkflowEventPayload
  } catch {
    return null
  }
}

export class ExamWorkflowStompClient {
  private client: Client | null = null
  private subscriptions: StompSubscription[] = []
  private options: SubscribeOptions | null = null

  async connect(options: SubscribeOptions): Promise<void> {
    this.disconnect()
    this.options = options

    if (!options.subscribeApprovals && options.teacherUserId === null) {
      return
    }

    try {
      const { ticket } = await authApi.issueWsTicket()
      const wsUrl = resolveWsEndpointUrl(ticket)
      const accessToken = getStoredAccessToken()

      const client = new Client({
        brokerURL: wsUrl,
        connectHeaders: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        reconnectDelay: 5000,
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,
        beforeConnect: async () => {
          try {
            const fresh = await authApi.issueWsTicket()
            client.brokerURL = resolveWsEndpointUrl(fresh.ticket)
            const freshToken = getStoredAccessToken()
            if (freshToken) {
              client.connectHeaders = { Authorization: `Bearer ${freshToken}` }
            }
          } catch {
            // Keep existing config if refresh fails; reconnect will retry
          }
        },
        onConnect: () => {
          this.subscribeAll()
        },
        onStompError: () => {
          // Non-fatal background notification channel; silent retry via reconnectDelay
        },
      })

      this.client = client
      client.activate()
    } catch {
      // Non-fatal: REST queries still work cleanly if WS handshake fails
    }
  }

  private subscribeAll(): void {
    this.clearSubscriptions()
    if (!this.client?.connected || !this.options) return

    if (this.options.subscribeApprovals) {
      const sub = this.client.subscribe('/topic/approvals', (message) => {
        const parsed = parseWorkflowPayload(message)
        if (parsed) this.options?.onApprovalEvent?.(parsed)
      })
      this.subscriptions.push(sub)
    }

    if (this.options.teacherUserId !== null) {
      const sub = this.client.subscribe(`/queue/teacher/${this.options.teacherUserId}/exams`, (message) => {
        const parsed = parseWorkflowPayload(message)
        if (parsed) this.options?.onTeacherEvent?.(parsed)
      })
      this.subscriptions.push(sub)
    }
  }

  private clearSubscriptions(): void {
    for (const sub of this.subscriptions) {
      sub.unsubscribe()
    }
    this.subscriptions = []
  }

  disconnect(): void {
    this.clearSubscriptions()
    this.options = null
    if (this.client) {
      void this.client.deactivate()
      this.client = null
    }
  }
}
