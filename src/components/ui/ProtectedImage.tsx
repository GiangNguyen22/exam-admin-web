import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { httpClient } from '@/api/httpClient'
import { ENV } from '@/config/env'
import { cn } from '@/utils/cn'
import { resolveMediaUrl } from '@/utils/formatters'

interface ProtectedImageProps {
  src?: string | null
  alt: string
  className?: string
  placeholderClassName?: string
}

function isProtectedUploadUrl(resolvedUrl: string): boolean {
  if (resolvedUrl.startsWith('/uploads/')) return true
  if (ENV.API_BASE_URL && resolvedUrl.startsWith(`${ENV.API_BASE_URL}/uploads/`)) return true
  return false
}

export function ProtectedImage({ src, alt, className, placeholderClassName }: ProtectedImageProps) {
  const resolvedUrl = resolveMediaUrl(src)
  const requiresAuth = resolvedUrl ? isProtectedUploadUrl(resolvedUrl) : false

  const [blobState, setBlobState] = useState<{
    source: string | null
    objectUrl: string | null
    error: boolean
  }>({
    source: null,
    objectUrl: null,
    error: false,
  })
  const [externalErrorSource, setExternalErrorSource] = useState<string | null>(null)

  useEffect(() => {
    if (!resolvedUrl || !requiresAuth) {
      return
    }

    let cancelled = false
    let createdObjectUrl: string | null = null

    httpClient
      .get<Blob>(resolvedUrl, { responseType: 'blob' })
      .then((response) => {
        if (cancelled) return
        createdObjectUrl = URL.createObjectURL(response.data)
        setBlobState({
          source: resolvedUrl,
          objectUrl: createdObjectUrl,
          error: false,
        })
      })
      .catch(() => {
        if (cancelled) return
        setBlobState({
          source: resolvedUrl,
          objectUrl: null,
          error: true,
        })
      })

    return () => {
      cancelled = true
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl)
      }
    }
  }, [resolvedUrl, requiresAuth])

  if (!resolvedUrl) return null

  if (!requiresAuth) {
    if (externalErrorSource === resolvedUrl) {
      return (
        <div
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700',
            placeholderClassName,
          )}
        >
          <ImageOff className="h-3.5 w-3.5 shrink-0" />
          <span>Không thể tải ảnh minh họa</span>
        </div>
      )
    }

    return (
      <img
        src={resolvedUrl}
        alt={alt}
        className={className}
        onError={() => setExternalErrorSource(resolvedUrl)}
      />
    )
  }

  const isLoading = blobState.source !== resolvedUrl
  if (isLoading) {
    return (
      <div
        aria-label={alt}
        className={cn(
          'animate-pulse rounded-lg border border-slate-200 bg-slate-100',
          placeholderClassName ?? 'h-20 w-28',
        )}
      />
    )
  }

  if (blobState.error || !blobState.objectUrl) {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700',
          placeholderClassName,
        )}
      >
        <ImageOff className="h-3.5 w-3.5 shrink-0" />
        <span>Không thể tải ảnh minh họa</span>
      </div>
    )
  }

  return <img src={blobState.objectUrl} alt={alt} className={className} />
}
