export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed)
}

export function formatShortTime(value?: string | null): string {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(parsed)
}

export function formatScore(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toFixed(2)
}

export function toLocalIsoInput(value?: string | null): string {
  if (!value) return ''
  // Backend sends LocalDateTime like 2026-12-16T14:30:00 -> HTML datetime-local expects YYYY-MM-DDTHH:mm
  return value.slice(0, 16)
}

export function fromLocalIsoInput(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.length === 16 ? `${trimmed}:00` : trimmed
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function getInitials(name?: string | null): string {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

export function resolveMediaUrl(url?: string | null): string | null {
  const trimmed = url?.trim()
  if (!trimmed) return null
  if (/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(\/uploads\/.+)$/i.test(trimmed)) {
    const match = trimmed.match(/(\/uploads\/.+)$/i)
    return match ? match[1] : trimmed
  }
  if (trimmed.startsWith('/')) return trimmed
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `/uploads/${trimmed.replace(/^\/+/, '')}`
}

export function isExamExpired(endTime?: string | null): boolean {
  if (!endTime) return false
  const parsed = new Date(endTime)
  if (Number.isNaN(parsed.getTime())) return false
  return Date.now() > parsed.getTime()
}
