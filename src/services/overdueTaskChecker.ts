/**
 * 逾期任务检测服务
 *
 * 功能：
 * 1. 检测逾期未完成的任务
 * 2. 自动提升逾期任务的重要度（最多提升到5）
 * 3. 发送系统通知提醒用户
 *
 * 调用时机：应用启动时 + 每日首次打开时
 */
import { useTaskStore } from '@/stores/taskStore'
import { showNotification } from './notification'
import { getNetworkTime } from './timeSync'

const OVERDUE_CHECK_KEY = 'jarvis-overdue-check-date'

/**
 * 检测逾期任务并自动提升优先级 + 发送通知
 * 每日仅执行一次（避免频繁打扰）
 */
export async function checkOverdueTasks(): Promise<void> {
  const today = getNetworkTime().toISOString().split('T')[0]
  const lastCheck = localStorage.getItem(OVERDUE_CHECK_KEY)

  // 今天已经检查过，跳过
  if (lastCheck === today) return

  const { tasks, updateTask } = useTaskStore.getState()
  const now = getNetworkTime()

  // 找出所有逾期且未完成的任务
  const overdueTasks = tasks.filter((t) => {
    if (t.status === 'completed' || t.status === 'cancelled') return false
    if (!t.due_date) return false
    return new Date(t.due_date) < now
  })

  if (overdueTasks.length === 0) {
    localStorage.setItem(OVERDUE_CHECK_KEY, today)
    return
  }

  // 通知标题和内容
  const taskNames = overdueTasks.slice(0, 3).map((t) => t.title).join('、')
  const extraCount = overdueTasks.length > 3 ? `等${overdueTasks.length}个` : ''
  const notifBody = `你有${overdueTasks.length}个逾期日程：${taskNames}${extraCount}。已自动提升优先级。`

  // 发送系统通知
  showNotification('贾维斯 · 逾期提醒', notifBody, 'reminder')

  // 自动提升逾期任务的重要度（+1，最多到5）
  for (const task of overdueTasks) {
    if (task.importance < 5) {
      try {
        const newImportance = Math.min(5, task.importance + 1) as 1 | 2 | 3 | 4 | 5
        await updateTask(task.id, {
          importance: newImportance,
        })
      } catch {
        // 更新失败不影响后续任务
      }
    }
  }

  localStorage.setItem(OVERDUE_CHECK_KEY, today)
}
