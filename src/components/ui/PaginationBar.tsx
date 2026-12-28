import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'
import { SelectField } from './SelectField'
import { cn } from '@/utils/cn'

interface PaginationBarProps {
  totalItems: number
  currentPage: number
  pageSize: number
  pageSizeOptions?: readonly number[]
  itemLabel?: string
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

function buildPageTokens(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1)
  }
  const tokens: Array<number | 'ellipsis'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) tokens.push('ellipsis')
  for (let p = start; p <= end; p++) tokens.push(p)
  if (end < total - 1) tokens.push('ellipsis')
  tokens.push(total)
  return tokens
}

export function PaginationBar({
  totalItems,
  currentPage,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  itemLabel = 'bản ghi',
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  if (totalItems === 0) return null

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(Math.max(1, currentPage), totalPages)
  const startIndex = (safePage - 1) * pageSize + 1
  const endIndex = Math.min(totalItems, safePage * pageSize)
  const pageTokens = buildPageTokens(safePage, totalPages)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          Hiển thị{' '}
          <strong className="font-semibold text-slate-900">
            {startIndex}–{endIndex}
          </strong>{' '}
          trong tổng số <strong className="font-semibold text-slate-900">{totalItems}</strong> {itemLabel}
        </span>

        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Mỗi trang</span>
          <div className="w-[82px]">
            <SelectField
              value={String(pageSize)}
              onValueChange={(val) => {
                onPageSizeChange(Number(val))
                onPageChange(1)
              }}
              options={pageSizeOptions.map((size) => ({ value: String(size), label: String(size) }))}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button
          size="sm"
          variant="outline"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Trang trước"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Trước
        </Button>

        {pageTokens.map((token, idx) =>
          token === 'ellipsis' ? (
            <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={token}
              type="button"
              onClick={() => onPageChange(token)}
              className={cn(
                'min-w-8 h-8 rounded-lg border px-2 text-xs font-semibold transition-colors cursor-pointer',
                token === safePage
                  ? 'border-indigo-300 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              )}
            >
              {token}
            </button>
          ),
        )}

        <Button
          size="sm"
          variant="outline"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Trang sau"
        >
          Sau
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}
