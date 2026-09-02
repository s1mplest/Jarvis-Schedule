import { Calendar, Clock, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Task } from '@/types/task'

interface ScheduleCardProps {
  task: Task
  compact?: boolean
}

export function ScheduleCard({ task, compact = false }: ScheduleCardProps) {
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'completed'
  const isToday = task.due_date && new Date(task.due_date).toDateString() === new Date().toDateString()

  const priorityColor = isOverdue ? 'border-jarvis-danger' : isToday ? 'border-jarvis-warning' : 'border-jarvis-border'

  return (
    <div className={cn(
      'liquid-glass-card p-3 border-l-[3px]',
      priorityColor,
      compact ? 'py-2' : 'py-3'
    )}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h3 className={cn(
            'text-jarvis-text font-medium truncate',
            compact ? 'text-xs' : 'text-sm'
          )}>
            {task.title}
          </h3>
          {task.description && !compact && (
            <p className="text-xs text-jarvis-text-tertiary mt-1 line-clamp-2">{task.description}</p>
          )}
        </div>
        {isOverdue && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(239,68,68,0.15)] text-jarvis-danger border border-[rgba(239,68,68,0.2)] whitespace-nowrap flex items-center gap-1">
            <AlertCircle size={10} />
            已逾期
          </span>
        )}
        {isToday && !isOverdue && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(245,158,11,0.15)] text-jarvis-warning border border-[rgba(245,158,11,0.2)] whitespace-nowrap">
            今天截止
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 mt-2 text-[11px] text-jarvis-text-tertiary">
        {task.due_date && (
          <span className="flex items-center gap-1">
            <Calendar size={11} />
            {new Date(task.due_date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
          </span>
        )}
        {task.estimated_hours && (
          <span className="flex items-center gap-1">
            <Clock size={11} />
            预计{task.estimated_hours}小时
          </span>
        )}
        <span className={cn(
          'text-[10px] px-1.5 py-0.5 rounded',
          task.importance >= 4 ? 'text-jarvis-warning bg-[rgba(245,158,11,0.1)]' : 'text-jarvis-text-tertiary'
        )}>
          重要度 {task.importance}/5
        </span>
      </div>
    </div>
  )
}