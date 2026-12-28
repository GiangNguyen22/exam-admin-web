const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '')

const rawApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? ''
const rawWsBase = (import.meta.env.VITE_WS_BASE_URL as string | undefined)?.trim() ?? ''

export const ENV = {
  APP_NAME: (import.meta.env.VITE_APP_NAME as string | undefined)?.trim() || 'Internal Exam Portal',
  API_BASE_URL: rawApiBase ? trimTrailingSlash(rawApiBase) : '',
  IS_DEV: import.meta.env.DEV,
} as const

export function resolveWsEndpointUrl(ticket: string): string {
  const encodedTicket = encodeURIComponent(ticket)
  if (rawWsBase) {
    return `${trimTrailingSlash(rawWsBase)}/ws-proctoring?ticket=${encodedTicket}`
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws-proctoring?ticket=${encodedTicket}`
}
