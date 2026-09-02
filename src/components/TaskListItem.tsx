import { useState } from 'react'
import { Calendar, Clock, Pencil, Trash2, ChevronDown, Tag, CheckCircle2, Flag } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getPriorityLabel } from '@/services/priority'
import type { Task, TaskStatus } from '@/types/task'

interface TaskListItemProps {
  task: Task
  onToggleComplete: (id: string, completed: boolean) => void
  onEdit: (task: Task) => void
  onDelete: (id: string) => void
}

const STATUS_MAP: Record<TaskStatus, { label: string; color: string; bg: string }> = {
  pending: { label: '待处理', color: 'text-jarvis-text-tertiary', bg: 'bg-jarvis-bg-tertiary' },
  scheduled: { label: '已排期', color: 'text-jarvis-primary-light', bg: 'bg-jarvis-primary/10' },
  in_progress: { label: '进行中', color: 'text-jarvis-accent-light', bg: 'bg-jarvis-accent/10' },
  completed: { label: '已完成', color: 'text-jarvis-success', bg: 'bg-jarvis-success/10' },
  cancelled: { label: '已取消', color: 'text-jarvis-text-muted', bg: 'bg-jarvis-bg-tertiary' },
  postponed: { label: '已推迟', color: 'text-jarvis-warning', bg: 'bg-jarvis-warning/10' },
}

/** 重要度配置：直接基于 importance 值显示，不依赖 priority_score */
const IMPORTANCE_CONFIG: Record<number, { label: string; color: string; icon: string }> = {
  1: { label: '很低', color: '#64748b', icon: 'text-jarvis-text-muted' },
  2: { label: '低', color: '#3b82f6', icon: 'text-blue-400' },
  3: { label: '中', color: '#eab308', icon: 'text-jarvis-warning' },
  4: { label: '高', color: '#f97316', icon: 'text-orange-400' },
  5: { label: '紧急', color: '#ef4444', icon: 'text-jarvis-danger' },
}

/**
 * 重要度标签：直接基于 importance 值，确保修改后立即变化
 */
function ImportanceBadge({ importance }: { importance: number }) {
  const config = IMPORTANCE_CONFIG[importance] || IMPORTANCE_CONFIG[3]
  return (
    <span
      key={importance}
      className="flex-shrink-0 flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full font-medium"
      style={{
        color: config.color,
        backgroundColor: `${config.color}15`,
        border: `1px solid ${config.color}30`,
      }}
      title={`重要度: ${importance}/5`}
    >
      <Flag size={9} style={{ color: config.color }} />
      {config.label}
    </span>
  )
}

/**
 * 优先级标签：基于 priority_score（综合分数）
 */
function PriorityBadge({ score }: { score: number }) {
  const { label, color } = getPriorityLabel(score)
  return (
    <span
      key={score}
      className="flex-shrink-0 flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full font-medium opacity-70"
      style={{
        color,
        backgroundColor: `${color}10`,
        border: `1px solid ${color}25`,
      }}
      title={`优先级分数: ${score}`}
    >
      {label}
    </span>
  )
}

/**
 * 提取任务的时间信息
 * 优先使用 scheduled_start，其次 due_date
 * 如果时间是 23:59:59（默认截止时间），则不显示
 */
function getTaskTime(task: Task): { timeStr: string | null; isOverdue: boolean } {
  const now = new Date()

  // 优先使用 scheduled_start
  if (task.scheduled_start) {
    const d = new Date(task.scheduled_start)
    const hours = d.getHours()
    const minutes = d.getMinutes()
    // 只要有有效时间就显示
    const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
    return { timeStr, isOverdue: d < now && task.status !== 'completed' }
  }

  // 其次使用 due_date
  if (task.due_date) {
    const d = new Date(task.due_date)
    const hours = d.getHours()
    const minutes = d.getMinutes()
    // 如果是 23:59（默认截止时间），不显示具体时间
    if (hours === 23 && minutes === 59) {
      return { timeStr: null, isOverdue: d < now && task.status !== 'completed' }
    }
    const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
    return { timeStr, isOverdue: d < now && task.status !== 'completed' }
  }

  return { timeStr: null, isOverdue: false }
}

export function TaskListItem({ task, onToggleComplete, onEdit, onDelete }: TaskListItemProps) {
  const [expanded, setExpanded] = useState(false)
  const [showActions, setShowActions] = useState(false)

  const isCompleted = task.status === 'completed'
  const statusInfo = STATUS_MAP[task.status] || STATUS_MAP.pending
  const { timeStr, isOverdue } = getTaskTime(task)
  const priorityLabel = getPriorityLabel(task.priority_score)

  return (
    <div
      className={cn(
        'liquid-glass-card overflow-hidden transition-all',
        expanded && 'border-jarvis-primary/20'
      )}
    >
      {/* Main Row */}
      <div
        className="flex items-center gap-2.5 px-3 py-2.5 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h3
              className={cn(
                'text-sm font-medium truncate transition-colors',
                isCompleted ? 'text-jarvis-text-muted line-through' : 'text-jarvis-text'
              )}
            >
              {task.title}
            </h3>
            <ImportanceBadge importance={task.importance} />
          </div>

          <div className="flex items-center gap-2.5 mt-1">
            {/* 状态标签 - 折叠时也可见 */}
            <span
              className={cn(
                'flex-shrink-0 text-[10px] px-1.5 py-0.5 rounded-full font-medium border border-white/8',
                statusInfo.color,
                statusInfo.bg
              )}
            >
              {statusInfo.label}
            </span>
            {/* 日期 + 时间 */}
            {task.due_date && (
              <span
                className={cn(
                  'flex items-center gap-1 text-[11px]',
                  isOverdue ? 'text-jarvis-danger' : 'text-jarvis-text-tertiary'
                )}
              >
                <Calendar size={10} />
                {isOverdue ? '已逾期 · ' : ''}
                {new Date(task.due_date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                {timeStr && (
                  <>
                    <Clock size={9} className="ml-0.5" />
                    {timeStr}
                  </>
                )}
              </span>
            )}
            {/* 如果没有 due_date 但有 scheduled_start，也显示时间 */}
            {!task.due_date && task.scheduled_start && timeStr && (
              <span className="flex items-center gap-1 text-[11px] text-jarvis-text-tertiary">
                <Clock size={10} />
                {timeStr}
              </span>
            )}
            {task.estimated_hours && (
              <span className="flex items-center gap-1 text-[11px] text-jarvis-text-tertiary">
                <Clock size={10} />
                {task.estimated_hours}h
              </span>
            )}
            {/* 优先级标签 - 仅在中等及以上时显示，避免默认任务显示"低优" */}
            {priorityLabel.level !== 'low' && (
              <PriorityBadge score={task.priority_score} />
            )}
          </div>
        </div>

        {/* 完成按钮 / 展开按钮 */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {!isCompleted && (
            <button
              className={cn(
                'flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all',
                'bg-jarvis-success/15 text-jarvis-success border border-jarvis-success/30',
                'hover:bg-jarvis-success/25 hover:shadow-[0_0_8px_rgba(16,185,129,0.2)] active:scale-95'
              )}
              onClick={(e) => {
                e.stopPropagation()
                onToggleComplete(task.id, true)
              }}
            >
              <CheckCircle2 size={12} />
              完成
            </button>
          )}
          <button
            className="p-1 rounded-md text-jarvis-text-muted hover:text-jarvis-text-secondary hover:bg-jarvis-bg-tertiary transition-colors"
            onClick={(e) => {
              e.stopPropagation()
              setShowActions(!showActions)
            }}
          >
            <ChevronDown
              size={14}
              className={cn('transition-transform', (expanded || showActions) && 'rotate-180')}
            />
          </button>
        </div>
      </div>

      {/* Expanded Details */}
      {(expanded || showActions) && (
        <div className="px-3 pb-3 pt-0 border-t border-white/5">
          {task.description && (
            <p className="text-xs text-jarvis-text-secondary mt-2 leading-relaxed">{task.description}</p>
          )}

          {/* 详细信息 */}
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <span className="text-[10px] text-jarvis-text-tertiary">
              重要度 {task.importance}/5 · 优先级 {task.priority_score}
            </span>
          </div>

          {task.tags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mt-2">
              <Tag size={10} className="text-jarvis-text-muted" />
              {task.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] px-1.5 py-0.5 rounded-full liquid-glass-chip text-blue-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-1.5 mt-2.5">
            {isCompleted && (
              <button
                className={cn(
                  'flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium',
                  'liquid-glass-btn text-jarvis-text-secondary',
                  'hover:text-jarvis-text transition-colors'
                )}
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleComplete(task.id, false)
                }}
              >
                <CheckCircle2 size={12} />
                恢复
              </button>
            )}
            <button
              onClick={() => onEdit(task)}
              className={cn(
                'flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium',
                'liquid-glass-btn text-jarvis-text-secondary',
                'hover:text-jarvis-text transition-colors'
              )}
            >
              <Pencil size={12} />
              编辑
            </button>
            <button
              onClick={() => onDelete(task.id)}
              className={cn(
                'flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium',
                'bg-red-500/10 text-jarvis-danger border border-red-500/20 backdrop-blur-md',
                'hover:bg-red-500/20 transition-colors'
              )}
            >
              <Trash2 size={12} />
              删除
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
