import type { InputHTMLAttributes, ReactNode, Ref, TextareaHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

const BASE_CONTROL_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 disabled:bg-slate-50 disabled:text-slate-500'

const ERROR_CONTROL_CLASS =
  'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'

export function FieldLabel({
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  label: string
  required?: boolean
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="block text-xs font-semibold text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {children}
      {error ? (
        <span className="block text-xs font-medium text-rose-600">{error}</span>
      ) : (
        hint && <span className="block text-[11px] text-slate-500">{hint}</span>
      )}
    </label>
  )
}

export function Input({
  className,
  hasError,
  ref,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean; ref?: Ref<HTMLInputElement> }) {
  return (
    <input
      ref={ref}
      className={cn(BASE_CONTROL_CLASS, hasError && ERROR_CONTROL_CLASS, className)}
      {...props}
    />
  )
}

export function Textarea({
  className,
  hasError,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }) {
  return (
    <textarea
      className={cn(BASE_CONTROL_CLASS, 'min-h-[84px]', hasError && ERROR_CONTROL_CLASS, className)}
      {...props}
    />
  )
}
