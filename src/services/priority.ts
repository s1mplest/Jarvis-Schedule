import { getNetworkTime } from './timeSync'
import type { Task } from '@/types/task'

/**
 * 时间权重规则：
 * - 3天以上到期：1.0
 * - 1-3天到期：1.5
 * - 当天到期：2.5
 * - 已逾期：3.0 + 每天增加0.5
 */
export function calculateTimeWeight(dueDate?: string): number {
  if (!dueDate) return 1.0

  const now = getNetworkTime()
  const due = new Date(dueDate)
  const diffMs = due.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays >= 3) {
    return 1.0
  } else if (diffDays >= 1) {
    return 1.5
  } else if (diffDays === 0) {
    return 2.5
  } else {
    // 已逾期：3.0 + 每天增加0.5
    const overdueDays = Math.abs(diffDays)
    return 3.0 + (overdueDays - 1) * 0.5
  }
}

/**
 * 优先级分数 = 重要性 × 紧急度 × 时间权重
 * 范围：1 × 1 × 1.0 = 1 到 5 × 5 × ~∞
 * 归一化到 0-100 区间便于显示
 */
export interface PriorityScorable {
  importance?: number
  urgency?: number
  due_date?: string
}

export function calculatePriorityScore(task: PriorityScorable): number {
  const importance = task.importance ?? 3
  const urgency = task.urgency ?? 3
  const timeWeight = calculateTimeWeight(task.due_date)

  const rawScore = importance * urgency * timeWeight

  // 归一化到 0-100（假设最大原始分数为 5*5*5=125）
  const normalizedScore = Math.min(100, Math.round((rawScore / 125) * 100))

  return normalizedScore
}

/**
 * 获取优先级标签和颜色
 */
export function getPriorityLabel(score: number): {
  label: string
  color: string
  level: 'low' | 'medium' | 'high' | 'urgent'
} {
  if (score >= 80) {
    return { label: '紧急', color: '#ef4444', level: 'urgent' }
  } else if (score >= 60) {
    return { label: '高优', color: '#f97316', level: 'high' }
  } else if (score >= 40) {
    return { label: '中等', color: '#eab308', level: 'medium' }
  } else {
    return { label: '低优', color: '#22c55e', level: 'low' }
  }
}

/**
 * 根据截止时间获取紧急度建议
 */
export function suggestUrgency(dueDate?: string): 1 | 2 | 3 | 4 | 5 {
  if (!dueDate) return 3

  const now = getNetworkTime()
  const due = new Date(dueDate)
  const diffMs = due.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays < 0) return 5
  if (diffDays === 0) return 5
  if (diffDays <= 1) return 4
  if (diffDays <= 3) return 3
  if (diffDays <= 7) return 2
  return 1
}

/**
 * 排序任务列表（按优先级分数降序）
 */
export function sortTasksByPriority(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    // 已完成任务排到最后
    if (a.status === 'completed' && b.status !== 'completed') return 1
    if (b.status === 'completed' && a.status !== 'completed') return -1

    // 按优先级分数降序
    return b.priority_score - a.priority_score
  })
}
