import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs'
import { authApi } from '@/api/endpoints/authApi'
import { getStoredAccessToken } from '@/api/httpClient'
import { resolveWsEndpointUrl } from '@/config/env'

export type WsConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error'

export class ProctoringStompClient {
  private client: Client | null = null
  private activeSubscription: StompSubscription | null = null
  private currentExamId: number | null = null
  private onMessageHandler: ((payload: unknown) => void) | null = null
  private onStateChange: (state: WsConnectionState) => void

  constructor(onStateChange: (state: WsConnectionState) => void) {
    this.onStateChange = onStateChange
  }

  async subscribeExam(examId: number, onEvent: (payload: unknown) => void): Promise<void> {
    this.currentExamId = examId
    this.onMessageHandler = onEvent

    if (this.client?.connected) {
      this.resubscribe(examId)
      return
    }

    await this.connect(examId)
  }

  private async connect(examId: number): Promise<void> {
    this.disconnect()
    this.currentExamId = examId
    this.onStateChange('connecting')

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
          // Always mint a fresh single-use handshake ticket on automatic reconnect
          try {
            const fresh = await authApi.issueWsTicket()
            client.brokerURL = resolveWsEndpointUrl(fresh.ticket)
            const freshToken = getStoredAccessToken()
            if (freshToken) {
              client.connectHeaders = { Authorization: `Bearer ${freshToken}` }
            }
          } catch {
            // Keep existing config if refresh fails; error handler updates state
          }
        },
        onConnect: () => {
          this.onStateChange('connected')
          if (this.currentExamId !== null) {
            this.resubscribe(this.currentExamId)
          }
        },
        onStompError: () => {
          this.onStateChange('error')
        },
        onWebSocketError: () => {
          this.onStateChange('error')
        },
        onDisconnect: () => {
          this.onStateChange('disconnected')
        },
      })

      this.client = client
      client.activate()
    } catch {
      this.onStateChange('error')
    }
  }

  private resubscribe(examId: number): void {
    this.activeSubscription?.unsubscribe()
    if (!this.client?.connected) return

    this.activeSubscription = this.client.subscribe(`/topic/exam/${examId}/monitor`, (message: IMessage) => {
      try {
        const parsed: unknown = JSON.parse(message.body)
        this.onMessageHandler?.(parsed)
      } catch {
        // Ignore malformed payloads
      }
    })
  }

  disconnect(): void {
    this.activeSubscription?.unsubscribe()
    this.activeSubscription = null
    if (this.client) {
      void this.client.deactivate()
      this.client = null
    }
    this.onStateChange('disconnected')
  }
}
