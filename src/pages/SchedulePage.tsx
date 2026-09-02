import { ChevronLeft, ChevronRight, CalendarDays, List, Plus } from 'lucide-react'
import { useScheduleStore } from '@/stores/scheduleStore'
import { ScheduleCard } from '@/components/ScheduleCard'
import { useTaskStore } from '@/stores/taskStore'
import { cn } from '@/lib/utils'

export default function SchedulePage() {
  const { currentDate, viewType, setViewType, goToToday, goNext, goPrev } = useScheduleStore()
  const { tasks } = useTaskStore()

  const todayTasks = tasks.filter((t) => {
    if (!t.due_date) return false
    return t.due_date.startsWith(currentDate.toISOString().split('T')[0])
  })

  const dateStr = currentDate.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  return (
    <div className="flex flex-col h-full bg-jarvis-bg">
      <header className="liquid-glass glass-edge-bottom flex items-center justify-between px-4 py-3 z-10">
        <h1 className="text-sm font-semibold text-jarvis-text">日程</h1>
        <button className="liquid-glass-btn w-8 h-8 rounded-lg flex items-center justify-center text-jarvis-text-secondary hover:text-jarvis-primary-light transition-colors">
          <Plus size={16} />
        </button>
      </header>

      <div className="flex items-center justify-between px-4 py-3 border-b border-jarvis-border">
        <div className="flex items-center gap-2">
          <button onClick={goPrev} className="p-1 text-jarvis-text-secondary hover:text-jarvis-text transition-colors">
            <ChevronLeft size={18} />
          </button>
          <button onClick={goToToday} className="text-xs text-jarvis-primary-light hover:underline">
            今天
          </button>
          <button onClick={goNext} className="p-1 text-jarvis-text-secondary hover:text-jarvis-text transition-colors">
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="flex items-center gap-1 bg-jarvis-bg-tertiary/50 rounded-lg p-0.5 liquid-glass-input">
          <button
            onClick={() => setViewType('day')}
            className={cn('p-1.5 rounded', viewType === 'day' ? 'bg-jarvis-primary/20 text-jarvis-primary-light' : 'text-jarvis-text-tertiary')}
          >
            <CalendarDays size={14} />
          </button>
          <button
            onClick={() => setViewType('list')}
            className={cn('p-1.5 rounded', viewType === 'list' ? 'bg-jarvis-primary/20 text-jarvis-primary-light' : 'text-jarvis-text-tertiary')}
          >
            <List size={14} />
          </button>
        </div>
      </div>

      <div className="px-4 py-3">
        <p className="text-xs text-jarvis-text-secondary">{dateStr}</p>
        <p className="text-xs text-jarvis-text-tertiary mt-0.5">
          {todayTasks.length > 0
            ? `有 ${todayTasks.length} 项日程待处理`
            : '今天没有日程安排'}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 space-y-2.5 pb-4">
        {todayTasks.length > 0 ? (
          todayTasks
            .sort((a, b) => (b.priority_score || 0) - (a.priority_score || 0))
            .map((task) => <ScheduleCard key={task.id} task={task} />)
        ) : (
          <div className="text-center py-12">
            <CalendarDays size={36} className="mx-auto text-jarvis-text-muted mb-3" />
            <p className="text-sm text-jarvis-text-tertiary">今天没有待办日程</p>
            <p className="text-xs text-jarvis-text-muted mt-1">告诉贾维斯你今天要做什么</p>
          </div>
        )}
      </div>
    </div>
  )
}