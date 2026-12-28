import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'

const EMPTY_SENTINEL = '__EMPTY_VALUE__'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export function SelectField({
  value,
  onValueChange,
  options,
  placeholder = 'Chọn...',
  disabled = false,
  className,
}: {
  value: string
  onValueChange: (nextValue: string) => void
  options: readonly SelectOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
}) {
  const normalizedValue = value === '' ? EMPTY_SENTINEL : value

  const handleValueChange = (next: string) => {
    onValueChange(next === EMPTY_SENTINEL ? '' : next)
  }

  return (
    <SelectPrimitive.Root value={normalizedValue} onValueChange={handleValueChange} disabled={disabled}>
      <SelectPrimitive.Trigger
        className={cn(
          'flex h-9.5 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm text-slate-900 shadow-2xs transition-colors',
          'hover:border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15',
          'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 cursor-pointer',
          className,
        )}
      >
        <span className="truncate">
          <SelectPrimitive.Value placeholder={placeholder} />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className={cn(
            'z-[80] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl',
            'data-[state=open]:animate-in data-[state=open]:fade-in-0',
          )}
        >
          <SelectPrimitive.Viewport className="max-h-64 overflow-y-auto">
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-400">Không có lựa chọn nào</div>
            ) : (
              options.map((opt) => {
                const itemValue = opt.value === '' ? EMPTY_SENTINEL : opt.value
                return (
                  <SelectPrimitive.Item
                    key={itemValue}
                    value={itemValue}
                    disabled={opt.disabled}
                    className={cn(
                      'relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-lg py-2 pr-3 pl-3 text-sm text-slate-700 outline-none transition-colors',
                      'data-[highlighted]:bg-indigo-50 data-[highlighted]:text-indigo-700',
                      'data-[state=checked]:bg-indigo-50/70 data-[state=checked]:font-semibold data-[state=checked]:text-indigo-700',
                      'data-[disabled]:pointer-events-none data-[disabled]:opacity-45',
                    )}
                  >
                    <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator>
                      <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                    </SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                )
              })
            )}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
