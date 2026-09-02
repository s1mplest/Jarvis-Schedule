import { useState, useMemo, useEffect } from 'react'
import { Plus, CheckSquare, Loader2, X, CalendarDays } from 'lucide-react'
import { useTaskStore } from '@/stores/taskStore'
import { TaskFilterBar, type StatusFilter, type SortOption } from '@/components/TaskFilterBar'
import { TaskListItem } from '@/components/TaskListItem'
import { cn } from '@/lib/utils'
import type { Task, CreateTaskInput } from '@/types/task'

interface TaskFormData {
  title: string
  description: string
  due_date: string
  due_time: string
  estimated_hours: string
  importance: string
}

function emptyForm(): TaskFormData {
  return {
    title: '',
    description: '',
    due_date: '',
    due_time: '',
    estimated_hours: '',
    importance: '3',
  }
}

function formToInput(form: TaskFormData, existingTask?: Task | null): CreateTaskInput {
  // 组合日期和时间
  let dueDate: string | undefined
  if (form.due_date) {
    const time = form.due_time || '23:59'
    dueDate = `${form.due_date}T${time}:59`
  }

  return {
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    // 编辑时保留原有 status，新建时默认 pending
    status: existingTask?.status ?? 'pending',
    due_date: dueDate,
    estimated_hours: form.estimated_hours ? Number(form.estimated_hours) : undefined,
    importance: Number(form.importance) as 1 | 2 | 3 | 4 | 5,
    // 编辑时保留原有 urgency，新建时默认 3
    urgency: existingTask?.urgency ?? 3,
    tags: existingTask?.tags ?? [],
  }
}

export default function TaskListPage() {
  const { tasks, isLoading, createTask, createLocalTask, updateTask, deleteTask, completeTask } = useTaskStore()

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sortBy, setSortBy] = useState<SortOption>('priority')
  const [todayOnly, setTodayOnly] = useState(false)

  const [showModal, setShowModal] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [form, setForm] = useState<TaskFormData>(emptyForm())
  const [submitting, setSubmitting] = useState(false)

  // Initialize with some demo tasks if empty (optional UX enhancement)
  useEffect(() => {
    if (tasks.length === 0 && !isLoading) {
      // No auto-fetch to avoid Supabase errors; user can pull or add tasks manually
    }
  }, [tasks.length, isLoading])

  const filteredTasks = useMemo(() => {
    let result = [...tasks]

    // 今日筛选
    if (todayOnly) {
      const todayStr = new Date().toISOString().split('T')[0]
      result = result.filter((t) => t.due_date && t.due_date.startsWith(todayStr))
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      result = result.filter((t) => t.title.toLowerCase().includes(q))
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter((t) => t.status === statusFilter)
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case 'priority':
          return (b.priority_score || 0) - (a.priority_score || 0) || b.importance - a.importance
        case 'due_date': {
          const da = a.due_date ? new Date(a.due_date).getTime() : Infinity
          const db = b.due_date ? new Date(b.due_date).getTime() : Infinity
          return da - db
        }
        case 'created_at':
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        default:
          return 0
      }
    })

    return result
  }, [tasks, searchQuery, statusFilter, sortBy, todayOnly])

  const handleToggleComplete = async (id: string, completed: boolean) => {
    if (completed) {
      try {
        await completeTask(id)
      } catch {
        // 离线或本地任务：store 内部已处理本地更新，这里静默
      }
    } else {
      try {
        await updateTask(id, { status: 'pending', completed_at: undefined })
      } catch {
        // 同上，store 内部已处理
      }
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个日程吗？')) return
    try {
      await deleteTask(id)
    } catch {
      // 离线或本地任务：store 内部已处理本地删除
    }
  }

  const openCreateModal = () => {
    setEditingTask(null)
    setForm(emptyForm())
    setShowModal(true)
  }

  const openEditModal = (task: Task) => {
    setEditingTask(task)
    // 从 due_date 中提取时间
    let dueTime = ''
    if (task.due_date) {
      const d = new Date(task.due_date)
      const hours = d.getHours()
      const minutes = d.getMinutes()
      // 如果不是默认的 23:59，则显示具体时间
      if (!(hours === 23 && minutes === 59)) {
        dueTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
      }
    }
    setForm({
      title: task.title,
      description: task.description ?? '',
      due_date: task.due_date ? task.due_date.slice(0, 10) : '',
      due_time: dueTime,
      estimated_hours: task.estimated_hours?.toString() ?? '',
      importance: task.importance.toString(),
    })
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingTask(null)
    setForm(emptyForm())
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return

    setSubmitting(true)
    try {
      if (editingTask) {
        await updateTask(editingTask.id, formToInput(form, editingTask))
      } else {
        try {
          await createTask(formToInput(form))
        } catch {
          createLocalTask(formToInput(form))
        }
      }
      closeModal()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-jarvis-bg">
      {/* Header */}
      <header className="liquid-glass glass-edge-bottom flex items-center justify-between px-4 py-3 z-10">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold text-jarvis-text">日程</h1>
          <button
            onClick={() => setTodayOnly(!todayOnly)}
            className={cn(
              'flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium transition-all',
              todayOnly
                ? 'bg-jarvis-primary/20 text-jarvis-primary-light border border-jarvis-primary/40'
                : 'liquid-glass-btn text-jarvis-text-tertiary hover:text-jarvis-text-secondary'
            )}
          >
            <CalendarDays size={10} />
            今日
          </button>
        </div>
        <button
          onClick={openCreateModal}
          className={cn(
            'liquid-glass-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium',
            'text-jarvis-primary-light hover:text-jarvis-primary-light'
          )}
        >
          <Plus size={14} />
          新建
        </button>
      </header>

      {/* Filter Bar */}
      <div className="px-4 py-3">
        <TaskFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          sortBy={sortBy}
          onSortChange={setSortBy}
        />
      </div>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto px-4 space-y-2.5 py-3 pb-4">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 size={24} className="text-jarvis-primary-light animate-spin" />
            <p className="text-xs text-jarvis-text-tertiary">加载日程中...</p>
          </div>
        ) : filteredTasks.length > 0 ? (
          filteredTasks.map((task) => (
            <TaskListItem
              key={task.id}
              task={task}
              onToggleComplete={handleToggleComplete}
              onEdit={openEditModal}
              onDelete={handleDelete}
            />
          ))
        ) : (
          <div className="text-center py-16 liquid-glass-card rounded-2xl mx-2">
            <CheckSquare size={36} className="mx-auto text-jarvis-text-muted mb-3" />
            <p className="text-sm text-jarvis-text-tertiary">
              {todayOnly ? '今天没有日程安排' : searchQuery || statusFilter !== 'all' ? '没有符合条件的日程' : '暂无日程'}
            </p>
            <p className="text-xs text-jarvis-text-muted mt-1">
              {todayOnly
                ? '告诉贾维斯你今天要做什么'
                : searchQuery || statusFilter !== 'all'
                ? '尝试调整筛选条件'
                : '点击右上角新建按钮创建第一个日程'}
            </p>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4">
          <div className="liquid-glass-modal w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto" style={{ animation: 'slideUp 0.25s ease-out' }}>
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 py-3 sticky top-0 liquid-glass z-10">
              <h2 className="text-sm font-semibold text-jarvis-text">
                {editingTask ? '编辑日程' : '新建日程'}
              </h2>
              <button
                onClick={closeModal}
                className="p-1.5 rounded-lg text-jarvis-text-muted hover:text-jarvis-text-secondary hover:bg-jarvis-bg-tertiary transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div>
                <label className="block text-xs text-jarvis-text-secondary mb-1.5">日程标题</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="输入日程标题"
                  required
                  className={cn(
                    'liquid-glass-input w-full h-10 px-3 rounded-lg',
                    'text-sm text-jarvis-text placeholder:text-jarvis-text-muted',
                    'transition-colors'
                  )}
                />
              </div>

              <div>
                <label className="block text-xs text-jarvis-text-secondary mb-1.5">描述</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="添加日程描述（可选）"
                  rows={3}
                  className={cn(
                    'liquid-glass-input w-full px-3 py-2 rounded-lg resize-none',
                    'text-sm text-jarvis-text placeholder:text-jarvis-text-muted',
                    'transition-colors'
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-jarvis-text-secondary mb-1.5">截止日期</label>
                  <input
                    type="date"
                    value={form.due_date}
                    onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
                    className={cn(
                      'liquid-glass-input w-full h-10 px-3 rounded-lg',
                      'text-sm text-jarvis-text',
                      'transition-colors'
                    )}
                  />
                </div>
                <div>
                  <label className="block text-xs text-jarvis-text-secondary mb-1.5">具体时间</label>
                  <input
                    type="time"
                    value={form.due_time}
                    onChange={(e) => setForm((f) => ({ ...f, due_time: e.target.value }))}
                    className={cn(
                      'liquid-glass-input w-full h-10 px-3 rounded-lg',
                      'text-sm text-jarvis-text',
                      'transition-colors'
                    )}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-jarvis-text-secondary mb-1.5">预计工时（小时）</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={form.estimated_hours}
                  onChange={(e) => setForm((f) => ({ ...f, estimated_hours: e.target.value }))}
                  placeholder="0"
                  className={cn(
                    'liquid-glass-input w-full h-10 px-3 rounded-lg',
                    'text-sm text-jarvis-text placeholder:text-jarvis-text-muted',
                    'transition-colors'
                  )}
                />
              </div>

              <div>
                <label className="block text-xs text-jarvis-text-secondary mb-1.5">重要度</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, importance: level.toString() }))}
                      className={cn(
                        'flex-1 h-9 rounded-lg text-xs font-medium transition-all',
                        form.importance === level.toString()
                          ? 'bg-jarvis-primary/20 text-jarvis-primary-light border border-jarvis-primary/40 shadow-[0_0_8px_rgba(59,130,246,0.15)]'
                          : 'liquid-glass-btn text-jarvis-text-tertiary hover:text-jarvis-text-secondary'
                      )}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className={cn(
                    'liquid-glass-btn flex-1 h-10 rounded-lg text-sm font-medium',
                    'text-jarvis-text-secondary hover:text-jarvis-text'
                  )}
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.title.trim()}
                  className={cn(
                    'flex-1 h-10 rounded-lg text-sm font-medium',
                    'bg-jarvis-gradient text-white',
                    'hover:shadow-[0_4px_16px_rgba(59,130,246,0.4)] active:scale-[0.98] transition-all',
                    'disabled:opacity-50 disabled:cursor-not-allowed',
                    'flex items-center justify-center gap-1.5'
                  )}
                >
                  {submitting && <Loader2 size={14} className="animate-spin" />}
                  {editingTask ? '保存' : '创建'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
