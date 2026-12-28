import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '@/utils/cn'

type ToastKind = 'success' | 'error' | 'warning' | 'info'

interface ToastItem {
  id: number
  kind: ToastKind
  title: string
  message?: string
}

interface ToastContextValue {
  showToast: (kind: ToastKind, title: string, message?: string) => void
  toastSuccess: (title: string, message?: string) => void
  toastError: (title: string, message?: string) => void
  toastWarning: (title: string, message?: string) => void
  toastInfo: (title: string, message?: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (kind: ToastKind, title: string, message?: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000)
      setItems((prev) => [...prev.slice(-3), { id, kind, title, message }])
      setTimeout(() => dismiss(id), 4500)
    },
    [dismiss],
  )

  const toastSuccess = useCallback((t: string, m?: string) => showToast('success', t, m), [showToast])
  const toastError = useCallback((t: string, m?: string) => showToast('error', t, m), [showToast])
  const toastWarning = useCallback((t: string, m?: string) => showToast('warning', t, m), [showToast])
  const toastInfo = useCallback((t: string, m?: string) => showToast('info', t, m), [showToast])

  return (
    <ToastContext.Provider value={{ showToast, toastSuccess, toastError, toastWarning, toastInfo }}>
      {children}
      <div className="pointer-events-none fixed top-16 right-4 z-[90] flex w-full max-w-sm flex-col gap-2.5">
        {items.map((item) => {
          const Icon =
            item.kind === 'success'
              ? CheckCircle2
              : item.kind === 'error'
                ? AlertCircle
                : item.kind === 'warning'
                  ? AlertTriangle
                  : Info
          const toneClass =
            item.kind === 'success'
              ? 'border-emerald-200 bg-white text-emerald-900'
              : item.kind === 'error'
                ? 'border-rose-200 bg-white text-rose-900'
                : item.kind === 'warning'
                  ? 'border-amber-200 bg-white text-amber-900'
                  : 'border-indigo-200 bg-white text-slate-900'
          const iconClass =
            item.kind === 'success'
              ? 'text-emerald-600'
              : item.kind === 'error'
                ? 'text-rose-600'
                : item.kind === 'warning'
                  ? 'text-amber-600'
                  : 'text-indigo-600'

          return (
            <div
              key={item.id}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg',
                toneClass,
              )}
            >
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconClass)} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{item.title}</p>
                {item.message && <p className="mt-0.5 text-xs text-slate-600">{item.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider')
  }
  return ctx
}
