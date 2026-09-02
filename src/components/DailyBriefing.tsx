import { useState, useEffect, useMemo } from 'react'
import { X, CheckCircle2, Circle, Clock, Calendar, Sparkles, ChevronRight } from 'lucide-react'
import { useTaskStore } from '@/stores/taskStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { getNetworkDateString, getNetworkTime } from '@/services/timeSync'
import { cn } from '@/lib/utils'
import type { Task } from '@/types/task'

interface DailyBriefingProps {
  onClose: () => void
}

const IMPORTANCE_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: '很低', color: 'text-jarvis-text-tertiary' },
  2: { label: '低', color: 'text-blue-400' },
  3: { label: '中', color: 'text-jarvis-warning' },
  4: { label: '高', color: 'text-orange-400' },
  5: { label: '紧急', color: 'text-jarvis-danger' },
}

function getGreeting(hour: number): string {
  if (hour < 6) return '夜深了'
  if (hour < 9) return '早上好'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  if (hour < 22) return '晚上好'
  return '夜深了'
}

export function DailyBriefing({ onClose }: DailyBriefingProps) {
  const { tasks, getTodayTasks } = useTaskStore()
  const { displayName } = useSettingsStore()
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    requestAnimationFrame(() => setIsVisible(true))
  }, [])

  const todayTasks = useMemo(() => getTodayTasks(), [tasks, getTodayTasks])
  const networkTime = getNetworkTime()
  const todayStr = getNetworkDateString()
  const greeting = getGreeting(networkTime.getHours())
  const dateStr = networkTime.toLocaleDateString('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  const pendingTasks = todayTasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled')
  const completedTasks = todayTasks.filter((t) => t.status === 'completed')
  const sortedPending = [...pendingTasks].sort((a, b) => b.priority_score - a.priority_score)

  const handleClose = () => {
    setIsVisible(false)
    setTimeout(onClose, 200)
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
      <div
        className={cn(
          'absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-200',
          isVisible ? 'opacity-100' : 'opacity-0'
        )}
        onClick={handleClose}
      />
      <div
        className={cn(
          'relative w-full max-w-sm liquid-glass-modal p-5 transition-all duration-200',
          isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        )}
        style={{ maxHeight: '80vh' }}
      >
        {/* 关闭按钮 */}
        <button
          onClick={handleClose}
          className="absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-lg text-jarvis-text-muted hover:text-jarvis-text hover:bg-white/5 transition-colors z-10"
        >
          <X size={16} />
        </button>

        {/* 头部：问候 + 日期 */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-jarvis-gradient flex items-center justify-center shadow-jarvis-glow">
            <Sparkles size={20} className="text-white" />
          </div>
          <div>
            <div className="text-base font-medium text-jarvis-text">
              {greeting}，{displayName}
            </div>
            <div className="text-[11px] text-jarvis-text-tertiary flex items-center gap-1">
              <Calendar size={10} />
              {dateStr}
            </div>
          </div>
        </div>

        <div className="glow-divider mb-4" />

        {/* 任务概览 */}
        {todayTasks.length === 0 ? (
          <div className="py-8 text-center">
            <div className="w-12 h-12 rounded-full bg-jarvis-bg-tertiary mx-auto mb-3 flex items-center justify-center">
              <Circle size={24} className="text-jarvis-text-muted" />
            </div>
            <div className="text-sm text-jarvis-text-secondary">今天还没有安排日程</div>
            <div className="text-[11px] text-jarvis-text-tertiary mt-1">去对话页面告诉我你的计划吧</div>
          </div>
        ) : (
          <>
            {/* 统计条 */}
            <div className="flex items-center gap-2 mb-3">
              <div className="flex-1 liquid-glass-card px-3 py-2 flex items-center gap-2">
                <Clock size={14} className="text-jarvis-primary-light" />
                <div>
                  <div className="text-sm font-medium text-jarvis-text">{pendingTasks.length}</div>
                  <div className="text-[9px] text-jarvis-text-tertiary">待完成</div>
                </div>
              </div>
              {completedTasks.length > 0 && (
                <div className="flex-1 liquid-glass-card px-3 py-2 flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-400" />
                  <div>
                    <div className="text-sm font-medium text-jarvis-text">{completedTasks.length}</div>
                    <div className="text-[9px] text-jarvis-text-tertiary">已完成</div>
                  </div>
                </div>
              )}
            </div>

            {/* 任务列表 */}
            <div className="space-y-2 overflow-y-auto" style={{ maxHeight: '40vh' }}>
              {sortedPending.map((task: Task) => {
                const imp = IMPORTANCE_LABELS[task.importance] || IMPORTANCE_LABELS[3]
                // 提取时间，过滤默认 23:59
                let timeStr: string | null = null
                if (task.scheduled_start) {
                  const d = new Date(task.scheduled_start)
                  timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
                } else if (task.due_date) {
                  const d = new Date(task.due_date)
                  const h = d.getHours()
                  const m = d.getMinutes()
                  if (!(h === 23 && m === 59)) {
                    timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
                  }
                }
                return (
                  <div
                    key={task.id}
                    className="liquid-glass-card px-3 py-2.5 flex items-center gap-2.5"
                  >
                    <div className={cn('w-1 h-8 rounded-full flex-shrink-0', `bg-jarvis-primary`)} style={{
                      opacity: task.importance / 5,
                    }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-jarvis-text truncate">{task.title}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        {timeStr && (
                          <span className="text-[10px] text-jarvis-text-tertiary flex items-center gap-0.5">
                            <Clock size={9} />
                            {timeStr}
                          </span>
                        )}
                        <span className={cn('text-[10px]', imp.color)}>{imp.label}</span>
                        {task.estimated_hours && (
                          <span className="text-[10px] text-jarvis-text-tertiary">
                            {task.estimated_hours}h
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}

              {/* 已完成任务（折叠显示） */}
              {completedTasks.length > 0 && (
                <div className="pt-1">
                  <div className="text-[10px] text-jarvis-text-tertiary px-1 mb-1.5">
                    已完成 {completedTasks.length} 项
                  </div>
                  {completedTasks.slice(0, 3).map((task: Task) => (
                    <div key={task.id} className="px-3 py-1.5 flex items-center gap-2 opacity-50">
                      <CheckCircle2 size={12} className="text-emerald-400 flex-shrink-0" />
                      <span className="text-xs text-jarvis-text-secondary line-through truncate">
                        {task.title}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* 底部按钮 */}
        <button
          onClick={handleClose}
          className="w-full mt-4 liquid-glass-btn rounded-xl py-2.5 text-sm font-medium text-jarvis-text flex items-center justify-center gap-1.5"
        >
          开始今天
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}

/** 每日简报管理 Hook：每天首次启动时自动弹出 */
const BRIEFING_DATE_KEY = 'jarvis-briefing-last-date'

export function useDailyBriefing() {
  const [showBriefing, setShowBriefing] = useState(false)

  useEffect(() => {
    const today = getNetworkDateString()
    const lastDate = localStorage.getItem(BRIEFING_DATE_KEY)

    if (lastDate !== today) {
      // 延迟 800ms 弹出，等待页面渲染完成
      const timer = setTimeout(() => {
        setShowBriefing(true)
        localStorage.setItem(BRIEFING_DATE_KEY, today)
      }, 800)
      return () => clearTimeout(timer)
    }
  }, [])

  return {
    showBriefing,
    closeBriefing: () => setShowBriefing(false),
  }
}
