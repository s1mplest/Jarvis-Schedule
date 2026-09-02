import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { createScopedStorage } from '@/services/userStorage'
import type { Achievement, AchievementEvent } from '@/types/achievement'

// 预定义成就列表
const DEFAULT_ACHIEVEMENTS: Achievement[] = [
  // 规划习惯类
  { id: 'first_task', title: '初出茅庐', description: '创建第一个日程', category: 'planning', icon: 'Rocket', condition: 1, progress: 0, unlocked: false, rarity: 'common' },
  { id: 'planner_10', title: '规划者', description: '累计创建10个日程', category: 'planning', icon: 'Calendar', condition: 10, progress: 0, unlocked: false, rarity: 'common' },
  { id: 'planner_50', title: '蓝图大师', description: '累计创建50个日程', category: 'planning', icon: 'Map', condition: 50, progress: 0, unlocked: false, rarity: 'rare' },
  { id: 'week_planner', title: '周计划达人', description: '连续7天每天创建至少1个日程', category: 'planning', icon: 'CalendarDays', condition: 7, progress: 0, unlocked: false, rarity: 'epic' },

  // 效率表现类
  { id: 'first_complete', title: '首战告捷', description: '完成第一个日程', category: 'efficiency', icon: 'CheckCircle', condition: 1, progress: 0, unlocked: false, rarity: 'common' },
  { id: 'efficiency_10', title: '效率先锋', description: '累计完成10个日程', category: 'efficiency', icon: 'Zap', condition: 10, progress: 0, unlocked: false, rarity: 'common' },
  { id: 'efficiency_50', title: '执行达人', description: '累计完成50个日程', category: 'efficiency', icon: 'Trophy', condition: 50, progress: 0, unlocked: false, rarity: 'rare' },
  { id: 'early_bird', title: '早鸟先锋', description: '在截止日期前完成日程5次', category: 'efficiency', icon: 'Sunrise', condition: 5, progress: 0, unlocked: false, rarity: 'rare' },

  // 日程管理类
  { id: 'streak_3', title: '三连击', description: '连续3天完成日程', category: 'management', icon: 'Flame', condition: 3, progress: 0, unlocked: false, rarity: 'common' },
  { id: 'streak_7', title: '一周全勤', description: '连续7天完成日程', category: 'management', icon: 'Flame', condition: 7, progress: 0, unlocked: false, rarity: 'rare' },
  { id: 'streak_30', title: '月度精英', description: '连续30天完成日程', category: 'management', icon: 'Crown', condition: 30, progress: 0, unlocked: false, rarity: 'legendary' },
  { id: 'organizer', title: '整理大师', description: '使用分类标签管理日程10次', category: 'management', icon: 'Tag', condition: 10, progress: 0, unlocked: false, rarity: 'rare' },

  // 优先级处理类
  { id: 'priority_master', title: '轻重缓急', description: '设置日程优先级5次', category: 'priority', icon: 'AlertTriangle', condition: 5, progress: 0, unlocked: false, rarity: 'common' },
  { id: 'deadline_hero', title: '截止日英雄', description: '在截止日当天完成3个高优先级日程', category: 'priority', icon: 'Clock', condition: 3, progress: 0, unlocked: false, rarity: 'epic' },
  { id: 'time_manager', title: '时间魔术师', description: '为日程设置预计工时10次', category: 'priority', icon: 'Timer', condition: 10, progress: 0, unlocked: false, rarity: 'rare' },
]

interface AchievementState {
  achievements: Achievement[]
  totalUnlocked: number
  lastUnlocked: Achievement | null
  recordEvent: (event: AchievementEvent) => void
  checkUnlocks: () => void
  dismissLastUnlocked: () => void
  resetAchievements: () => void
}

// 成就事件 -> 成就 ID 映射
const EVENT_ACHIEVEMENT_MAP: Record<AchievementEvent['type'], string[]> = {
  task_created: ['first_task', 'planner_10', 'planner_50'],
  task_completed: ['first_complete', 'efficiency_10', 'efficiency_50'],
  task_scheduled: ['time_manager'],
  streak_day: ['streak_3', 'streak_7', 'streak_30'],
  priority_used: ['priority_master'],
  early_complete: ['early_bird'],
}

export const useAchievementStore = create<AchievementState>()(
  persist(
    (set, get) => ({
      achievements: DEFAULT_ACHIEVEMENTS,
      totalUnlocked: 0,
      lastUnlocked: null,

      recordEvent: (event) => {
        set((state) => {
          const targetIds = EVENT_ACHIEVEMENT_MAP[event.type]
          if (!targetIds || targetIds.length === 0) return state

          const updated = state.achievements.map((ach) => {
            if (!targetIds.includes(ach.id)) return ach
            if (ach.unlocked) return ach

            let newProgress = ach.progress

            if (event.type === 'streak_day' && event.value !== undefined) {
              newProgress = event.value
            } else {
              newProgress = ach.progress + 1
            }

            return { ...ach, progress: newProgress }
          })

          return { achievements: updated }
        })
        get().checkUnlocks()
      },

      checkUnlocks: () => {
        set((state) => {
          let newlyUnlocked: Achievement | null = null
          const updated = state.achievements.map((ach) => {
            if (!ach.unlocked && ach.progress >= ach.condition) {
              const unlockedAch = { ...ach, unlocked: true, unlockedAt: new Date().toISOString() }
              newlyUnlocked = unlockedAch
              return unlockedAch
            }
            return ach
          })
          const totalUnlocked = updated.filter((a) => a.unlocked).length
          return {
            achievements: updated,
            totalUnlocked,
            lastUnlocked: newlyUnlocked ?? state.lastUnlocked,
          }
        })
      },

      dismissLastUnlocked: () => set({ lastUnlocked: null }),

      resetAchievements: () => set({
        achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a, progress: 0, unlocked: false, unlockedAt: undefined })),
        totalUnlocked: 0,
        lastUnlocked: null,
      }),
    }),
    {
      name: 'jarvis-achievements',
      storage: createJSONStorage(() => createScopedStorage('jarvis-achievements')),
      partialize: (state) => ({
        achievements: state.achievements,
        totalUnlocked: state.totalUnlocked,
      }),
    }
  )
)
