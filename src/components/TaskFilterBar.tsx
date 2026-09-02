import { Search, ArrowUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TaskStatus } from '@/types/task'

export type StatusFilter = 'all' | TaskStatus
export type SortOption = 'priority' | 'due_date' | 'created_at'

interface TaskFilterBarProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  statusFilter: StatusFilter
  onStatusChange: (status: StatusFilter) => void
  sortBy: SortOption
  onSortChange: (sort: SortOption) => void
}

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待处理' },
  { value: 'in_progress', label: '进行中' },
  { value: 'completed', label: '已完成' },
]

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'priority', label: '按优先级' },
  { value: 'due_date', label: '按截止日期' },
  { value: 'created_at', label: '按创建时间' },
]

export function TaskFilterBar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  sortBy,
  onSortChange,
}: TaskFilterBarProps) {
  return (
    <div className="space-y-3">
      {/* Search Input */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-jarvis-text-muted pointer-events-none z-10" />
        <input
          type="text"
          placeholder="搜索日程..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className={cn(
            'liquid-glass-input w-full h-9 pl-9 pr-3 rounded-lg',
            'text-sm text-jarvis-text placeholder:text-jarvis-text-muted',
            'transition-colors'
          )}
        />
      </div>

      {/* Status Filter + Sort */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => onStatusChange(option.value)}
              className={cn(
                'flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all',
                statusFilter === option.value
                  ? 'bg-jarvis-primary/20 text-jarvis-primary-light border border-jarvis-primary/30 shadow-[0_0_8px_rgba(59,130,246,0.15)]'
                  : 'liquid-glass-btn text-jarvis-text-tertiary hover:text-jarvis-text-secondary'
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="relative flex-shrink-0">
          <ArrowUpDown size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-jarvis-text-muted pointer-events-none z-10" />
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className={cn(
              'liquid-glass-input h-8 pl-8 pr-6 rounded-lg appearance-none',
              'text-xs text-jarvis-text-secondary',
              'cursor-pointer'
            )}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
            <svg width="10" height="6" viewBox="0 0 10 6" fill="none" className="text-jarvis-text-muted">
              <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  )
}
