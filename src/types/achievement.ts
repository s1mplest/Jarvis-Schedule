export type AchievementCategory = 'planning' | 'efficiency' | 'management' | 'priority'

export interface Achievement {
  id: string
  title: string
  description: string
  category: AchievementCategory
  icon: string          // lucide icon name
  condition: number     // 触发条件数值
  progress: number      // 当前进度
  unlocked: boolean
  unlockedAt?: string
  rarity: 'common' | 'rare' | 'epic' | 'legendary'
}

export interface AchievementEvent {
  type: 'task_created' | 'task_completed' | 'task_scheduled' | 'streak_day' | 'priority_used' | 'early_complete'
  value?: number
}
