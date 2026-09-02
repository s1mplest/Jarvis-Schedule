import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'
import { calculatePriorityScore, sortTasksByPriority } from '@/services/priority'
import { recordTaskCompletion, recordTaskCreation, getTotalCreations, getTotalCompletions, getEarlyCompletions, getConsecutiveCreationDays } from '@/services/streak'
import { getNetworkISOString, getNetworkDateString } from '@/services/timeSync'
import { useAchievementStore } from './achievementStore'
import { createScopedStorage } from '@/services/userStorage'
import type { Task, CreateTaskInput, UpdateTaskInput } from '@/types/task'

interface TaskState {
  tasks: Task[]
  isLoading: boolean
  fetchTasks: (userId: string) => Promise<void>
  createTask: (task: CreateTaskInput) => Promise<Task>
  createLocalTask: (task: CreateTaskInput) => Task
  updateTask: (id: string, updates: UpdateTaskInput) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  completeTask: (id: string) => Promise<void>
  getTasksByDate: (date: string) => Task[]
  getTodayTasks: () => Task[]
  /** 根据关键词模糊匹配任务（返回所有匹配的任务） */
  findTasksByKeywords: (keywords: string) => Task[]
  /** 批量删除所有未完成任务 */
  deleteAllTasks: () => Promise<number>
  /** 批量完成所有未完成任务 */
  completeAllTasks: () => Promise<number>
  /** 批量修改所有未完成任务（如推迟所有任务） */
  updateAllTasks: (updates: { due_date?: string; importance?: number }) => Promise<number>
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set, get) => ({
      tasks: [],
      isLoading: false,

      fetchTasks: async (userId) => {
        set({ isLoading: true })
        const { data, error } = await supabase
          .from('tasks')
          .select('*')
          .eq('user_id', userId)
          .order('priority_score', { ascending: false })
        if (error) throw error
        set({ tasks: data as Task[], isLoading: false })
      },

      createTask: async (task) => {
        const priorityScore = calculatePriorityScore(task)
        const taskWithScore = { ...task, priority_score: priorityScore }
        const { data, error } = await supabase
          .from('tasks')
          .insert(taskWithScore)
          .select()
          .single()
        if (error) throw error
        const newTask = data as Task
        set((state) => ({ tasks: sortTasksByPriority([...state.tasks, newTask]) }))

        // 成就系统联动
        recordTaskCreation()
        const ach = useAchievementStore.getState()
        ach.recordEvent({ type: 'task_created' })
        if (task.estimated_hours) ach.recordEvent({ type: 'task_scheduled' })
        if (task.importance && task.importance !== 3) ach.recordEvent({ type: 'priority_used' })
        const totalCreated = getTotalCreations()
        if (totalCreated >= 7) ach.recordEvent({ type: 'streak_day', value: getConsecutiveCreationDays() })

        return newTask
      },

      createLocalTask: (task) => {
        const now = getNetworkISOString()
        const priorityScore = calculatePriorityScore(task)
        const newTask: Task = {
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          user_id: 'local-user',
          title: task.title,
          description: task.description,
          status: task.status ?? 'pending',
          due_date: task.due_date,
          estimated_hours: task.estimated_hours,
          scheduled_start: task.scheduled_start,
          scheduled_end: task.scheduled_end,
          importance: task.importance ?? 3,
          urgency: task.urgency ?? 3,
          priority_score: priorityScore,
          category: task.category,
          tags: task.tags ?? [],
          subtasks: [],
          parent_task_id: task.parent_task_id,
          source_message_id: task.source_message_id,
          created_at: now,
          updated_at: now,
        }
        set((state) => ({ tasks: sortTasksByPriority([...state.tasks, newTask]) }))

        // 成就系统联动
        recordTaskCreation()
        const ach = useAchievementStore.getState()
        ach.recordEvent({ type: 'task_created' })
        if (task.estimated_hours) ach.recordEvent({ type: 'task_scheduled' })
        if (task.importance && task.importance !== 3) ach.recordEvent({ type: 'priority_used' })
        const totalCreated = getTotalCreations()
        if (totalCreated >= 7) ach.recordEvent({ type: 'streak_day', value: getConsecutiveCreationDays() })

        return newTask
      },

      updateTask: async (id, updates) => {
        const state = get()
        const existingTask = state.tasks.find((t) => t.id === id)

        // 如果更新了影响优先级的字段，重新计算
        const needsRecalc =
          updates.importance !== undefined ||
          updates.urgency !== undefined ||
          updates.due_date !== undefined

        const finalUpdates: UpdateTaskInput & { priority_score?: number; updated_at?: string } = {
          ...updates,
          updated_at: getNetworkISOString(),
        }
        if (needsRecalc && existingTask) {
          const recalculatedScore = calculatePriorityScore({
            ...existingTask,
            ...updates,
          })
          finalUpdates.priority_score = recalculatedScore
        }

        // 本地任务（local- 开头）或离线模式：仅更新本地状态
        const isLocalTask = id.startsWith('local-')
        if (isLocalTask) {
          set((state) => ({
            tasks: sortTasksByPriority(
              state.tasks.map((t) => (t.id === id ? { ...t, ...finalUpdates } as Task : t))
            ),
          }))
          return
        }

        // 云端任务：尝试更新 Supabase，失败时回退到本地更新
        try {
          const { error } = await supabase
            .from('tasks')
            .update(finalUpdates)
            .eq('id', id)
          if (error) throw error
        } catch (err) {
          console.warn('[TaskStore] 云端更新失败，回退到本地更新:', err)
        }

        // 无论云端是否成功，都更新本地状态
        set((state) => ({
          tasks: sortTasksByPriority(
            state.tasks.map((t) => (t.id === id ? { ...t, ...finalUpdates } as Task : t))
          ),
        }))
      },

      deleteTask: async (id) => {
        // 本地任务（local- 开头）或离线模式：仅删除本地状态
        const isLocalTask = id.startsWith('local-')
        if (isLocalTask) {
          set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) }))
          return
        }

        // 云端任务：尝试从 Supabase 删除，失败时仍删除本地状态
        try {
          const { error } = await supabase
            .from('tasks')
            .delete()
            .eq('id', id)
          if (error) throw error
        } catch (err) {
          console.warn('[TaskStore] 云端删除失败，仅删除本地:', err)
        }

        // 无论云端是否成功，都更新本地状态
        set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) }))
      },

      completeTask: async (id) => {
        const now = getNetworkISOString()
        const task = get().tasks.find((t) => t.id === id)
        await get().updateTask(id, { status: 'completed', completed_at: now } as UpdateTaskInput)

        // 成就系统联动
        if (task) {
          const { streak, isEarly } = recordTaskCompletion(task.due_date)
          const ach = useAchievementStore.getState()
          ach.recordEvent({ type: 'task_completed' })
          if (isEarly) ach.recordEvent({ type: 'early_complete' })
          ach.recordEvent({ type: 'streak_day', value: streak })
        }
      },

      getTasksByDate: (date) => {
        return get().tasks.filter((t) => {
          if (!t.due_date) return false
          return t.due_date.startsWith(date)
        })
      },

      getTodayTasks: () => {
        const today = getNetworkDateString()
        return get().getTasksByDate(today)
      },

      findTasksByKeywords: (keywords) => {
        if (!keywords || !keywords.trim()) return []
        const kw = keywords.trim().toLowerCase()
        const allTasks = get().tasks

        // 排除已完成的任务
        const activeTasks = allTasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled')

        // 1. 精确匹配标题
        const exact = activeTasks.filter((t) => t.title.toLowerCase() === kw)
        if (exact.length > 0) return exact

        // 2. 标题包含关键词
        const contains = activeTasks.filter(
          (t) => t.title.toLowerCase().includes(kw) || kw.includes(t.title.toLowerCase())
        )
        if (contains.length > 0) return contains

        // 3. 分词匹配（标题中包含关键词的任意一个字）
        const chars = kw.split('').filter((c) => c.trim())
        const partial = activeTasks.filter((t) => {
          const title = t.title.toLowerCase()
          // 至少匹配 2 个字才算
          let matchCount = 0
          for (const c of chars) {
            if (title.includes(c)) matchCount++
          }
          return matchCount >= Math.min(2, chars.length)
        })

        return partial
      },

      /** 批量删除所有未完成任务（返回删除的数量） */
      deleteAllTasks: async () => {
        const allTasks = get().tasks
        // 只删除未完成的任务（已完成的保留作为历史记录，或者也删除？根据用户意图删除所有）
        const activeTasks = allTasks.filter(
          (t) => t.status !== 'completed' && t.status !== 'cancelled'
        )
        const activeIds = activeTasks.map((t) => t.id)

        if (activeIds.length === 0) return 0

        // 区分本地任务和云端任务
        const localIds = activeIds.filter((id) => id.startsWith('local-'))
        const cloudIds = activeIds.filter((id) => !id.startsWith('local-'))

        // 批量删除云端任务
        if (cloudIds.length > 0) {
          try {
            const { error } = await supabase.from('tasks').delete().in('id', cloudIds)
            if (error) throw error
          } catch (err) {
            console.warn('[TaskStore] 批量云端删除失败，仅删除本地:', err)
          }
        }

        // 更新本地状态：移除所有未完成任务
        set((state) => ({
          tasks: state.tasks.filter(
            (t) => t.status === 'completed' || t.status === 'cancelled'
          ),
        }))

        return activeIds.length
      },

      /** 批量完成所有未完成任务（返回完成的数量） */
      completeAllTasks: async () => {
        const allTasks = get().tasks
        const activeTasks = allTasks.filter(
          (t) => t.status !== 'completed' && t.status !== 'cancelled'
        )

        if (activeTasks.length === 0) return 0

        const now = getNetworkISOString()
        const updates = { status: 'completed' as const, completed_at: now }

        // 批量更新云端任务
        const cloudIds = activeTasks.filter((t) => !t.id.startsWith('local-')).map((t) => t.id)
        if (cloudIds.length > 0) {
          try {
            const { error } = await supabase
              .from('tasks')
              .update({ ...updates, updated_at: now })
              .in('id', cloudIds)
            if (error) throw error
          } catch (err) {
            console.warn('[TaskStore] 批量云端更新失败，仅更新本地:', err)
          }
        }

        // 更新本地状态
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.status !== 'completed' && t.status !== 'cancelled'
              ? { ...t, ...updates, updated_at: now }
              : t
          ),
        }))

        // 成就系统联动
        const ach = useAchievementStore.getState()
        for (let i = 0; i < activeTasks.length; i++) {
          ach.recordEvent({ type: 'task_completed' })
        }

        return activeTasks.length
      },

      /** 批量修改所有未完成任务（如推迟所有任务的截止日期） */
      updateAllTasks: async (updates) => {
        const allTasks = get().tasks
        const activeTasks = allTasks.filter(
          (t) => t.status !== 'completed' && t.status !== 'cancelled'
        )

        if (activeTasks.length === 0) return 0

        const now = getNetworkISOString()
        const finalUpdates: Record<string, unknown> = { ...updates, updated_at: now }

        // 为每个任务重新计算优先级分数
        const updatedTasks = activeTasks.map((t) => {
          const merged = { ...t, ...updates }
          return {
            ...t,
            ...finalUpdates,
            priority_score: calculatePriorityScore(merged as CreateTaskInput),
          }
        })

        // 批量更新云端任务
        const cloudTasks = activeTasks.filter((t) => !t.id.startsWith('local-'))
        if (cloudTasks.length > 0 && updates.due_date) {
          try {
            // Supabase 不支持批量不同值更新，这里用相同值更新所有
            const cloudIds = cloudTasks.map((t) => t.id)
            const { error } = await supabase
              .from('tasks')
              .update({ ...finalUpdates, priority_score: undefined })
              .in('id', cloudIds)
            if (error) throw error
          } catch (err) {
            console.warn('[TaskStore] 批量云端更新失败，仅更新本地:', err)
          }
        }

        // 更新本地状态
        set((state) => ({
          tasks: sortTasksByPriority(
            state.tasks.map((t) => {
              const updated = updatedTasks.find((u) => u.id === t.id)
              return updated || t
            })
          ),
        }))

        return activeTasks.length
      },
    }),
    {
      name: 'jarvis-tasks',
      storage: createJSONStorage(() => createScopedStorage('jarvis-tasks')),
      partialize: (state) => ({ tasks: state.tasks }),
    }
  )
)
