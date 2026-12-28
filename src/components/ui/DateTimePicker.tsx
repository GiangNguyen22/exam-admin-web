import { useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { format, isValid, parse, setHours, setMinutes } from 'date-fns'
import { vi } from 'date-fns/locale'
import { Calendar as CalendarIcon, Clock, X } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import { cn } from '@/utils/cn'
import { Button } from './Button'

const LOCAL_ISO_FORMAT = "yyyy-MM-dd'T'HH:mm"
const DISPLAY_FORMAT = 'dd/MM/yyyy · HH:mm'

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => i)
const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, i) => i * 5)

function parseLocalDateTime(raw: string): Date | null {
  if (!raw?.trim()) return null
  const trimmed = raw.trim().slice(0, 16)
  const parsed = parse(trimmed, LOCAL_ISO_FORMAT, new Date())
  return isValid(parsed) ? parsed : null
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = 'Chọn ngày & giờ...',
  disabled = false,
  className,
}: {
  value: string
  onChange: (nextValue: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const parsedDate = useMemo(() => parseLocalDateTime(value), [value])

  const selectedHour = parsedDate ? parsedDate.getHours() : 8
  const selectedMinute = parsedDate ? parsedDate.getMinutes() : 0

  const commitDate = (nextDate: Date) => {
    onChange(format(nextDate, LOCAL_ISO_FORMAT))
  }

  const handleDaySelect = (day: Date | undefined) => {
    if (!day) return
    const next = setMinutes(setHours(day, selectedHour), selectedMinute)
    commitDate(next)
  }

  const handleHourClick = (hour: number) => {
    const base = parsedDate ?? new Date()
    commitDate(setMinutes(setHours(base, hour), selectedMinute))
  }

  const handleMinuteClick = (minute: number) => {
    const base = parsedDate ?? new Date()
    commitDate(setMinutes(setHours(base, selectedHour), minute))
  }

  const handleNow = () => {
    const now = new Date()
    const roundedMin = Math.floor(now.getMinutes() / 5) * 5
    commitDate(setMinutes(now, roundedMin))
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className={cn('relative flex items-center', className)}>
        <Popover.Trigger asChild>
          <button
            type="button"
            disabled={disabled}
            className={cn(
              'flex h-9.5 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm transition-colors cursor-pointer',
              'hover:border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15',
              'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
              parsedDate ? 'font-medium text-slate-900' : 'text-slate-400',
              parsedDate && 'pr-8',
            )}
          >
            <span className="flex items-center gap-2 truncate">
              <CalendarIcon className="h-4 w-4 shrink-0 text-indigo-600" />
              <span className="truncate font-mono text-[13px]">
                {parsedDate ? format(parsedDate, DISPLAY_FORMAT) : placeholder}
              </span>
            </span>
          </button>
        </Popover.Trigger>

        {parsedDate && !disabled && (
          <button
            type="button"
            aria-label="Xóa thời gian"
            onClick={(e) => {
              e.stopPropagation()
              onChange('')
            }}
            className="absolute right-2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-[80] w-auto overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <div className="flex flex-col sm:flex-row">
            {/* Vietnamese Calendar */}
            <div className="rdp-exam-calendar border-b border-slate-100 p-3.5 sm:border-r sm:border-b-0">
              <DayPicker
                mode="single"
                locale={vi}
                selected={parsedDate ?? undefined}
                onSelect={handleDaySelect}
                defaultMonth={parsedDate ?? undefined}
                weekStartsOn={1}
              />
            </div>

            {/* 24h Hour & Minute Columns */}
            <div className="flex flex-col justify-between p-3 sm:w-44">
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Giờ (24h) &amp; Phút</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="max-h-52 space-y-0.5 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50/70 p-1">
                    {HOUR_OPTIONS.map((hour) => {
                      const active = parsedDate !== null && selectedHour === hour
                      return (
                        <button
                          key={hour}
                          type="button"
                          onClick={() => handleHourClick(hour)}
                          className={cn(
                            'w-full rounded-md py-1 font-mono text-xs transition-colors cursor-pointer',
                            active
                              ? 'bg-indigo-600 font-semibold text-white'
                              : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700',
                          )}
                        >
                          {String(hour).padStart(2, '0')}h
                        </button>
                      )
                    })}
                  </div>

                  <div className="max-h-52 space-y-0.5 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50/70 p-1">
                    {MINUTE_OPTIONS.map((minute) => {
                      const active = parsedDate !== null && selectedMinute === minute
                      return (
                        <button
                          key={minute}
                          type="button"
                          onClick={() => handleMinuteClick(minute)}
                          className={cn(
                            'w-full rounded-md py-1 font-mono text-xs transition-colors cursor-pointer',
                            active
                              ? 'bg-indigo-600 font-semibold text-white'
                              : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700',
                          )}
                        >
                          :{String(minute).padStart(2, '0')}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2.5">
                <Button size="sm" variant="ghost" onClick={handleNow}>
                  Hiện tại
                </Button>
                <Button size="sm" onClick={() => setOpen(false)}>
                  Xong
                </Button>
              </div>
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
