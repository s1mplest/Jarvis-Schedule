import { useState } from 'react'
import { Trophy } from 'lucide-react'
import { useAchievementStore } from '@/stores/achievementStore'
import { AchievementCard } from '@/components/AchievementCard'
import type { AchievementCategory } from '@/types/achievement'
import { cn } from '@/lib/utils'

const CATEGORY_TABS: { key: AchievementCategory | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'planning', label: '规划习惯' },
  { key: 'efficiency', label: '效率表现' },
  { key: 'management', label: '日程管理' },
  { key: 'priority', label: '优先级处理' },
]

export default function AchievementPage() {
  const { achievements, totalUnlocked } = useAchievementStore()
  const [activeCategory, setActiveCategory] = useState<AchievementCategory | 'all'>('all')

  const filteredAchievements = achievements.filter((ach) => {
    if (activeCategory === 'all') return true
    return ach.category === activeCategory
  })

  const totalCount = achievements.length

  return (
    <div className="flex flex-col h-full bg-jarvis-bg">
      {/* 顶部标题 */}
      <header className="liquid-glass glass-edge-bottom flex items-center justify-between px-4 py-3 z-10">
        <div className="flex items-center gap-2">
          <Trophy size={18} className="text-jarvis-primary-light" />
          <h1 className="text-sm font-semibold text-jarvis-text">成就</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-lg font-bold text-jarvis-primary-light">{totalUnlocked}</span>
          <span className="text-xs text-jarvis-text-tertiary">/ {totalCount}</span>
        </div>
      </header>

      {/* 分类标签 */}
      <div className="px-4 py-2.5 border-b border-white/5">
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
          {CATEGORY_TABS.map((tab) => {
            const isActive = activeCategory === tab.key
            const count =
              tab.key === 'all'
                ? achievements.filter((a) => a.unlocked).length
                : achievements.filter((a) => a.category === tab.key && a.unlocked).length
            const total =
              tab.key === 'all'
                ? achievements.length
                : achievements.filter((a) => a.category === tab.key).length

            return (
              <button
                key={tab.key}
                onClick={() => setActiveCategory(tab.key)}
                className={cn(
                  'flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all',
                  isActive
                    ? 'liquid-glass-badge text-jarvis-primary-light shadow-[0_0_12px_rgba(59,130,246,0.2)]'
                    : 'liquid-glass-btn text-jarvis-text-secondary hover:text-jarvis-text'
                )}
              >
                {tab.label}
                <span className={cn('text-[10px]', isActive ? 'text-jarvis-primary-light/70' : 'text-jarvis-text-muted')}>
                  {count}/{total}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 成就列表 */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 pb-4">
        {filteredAchievements.length > 0 ? (
          filteredAchievements.map((achievement) => (
            <AchievementCard key={achievement.id} achievement={achievement} />
          ))
        ) : (
          <div className="text-center py-12">
            <Trophy size={36} className="mx-auto text-jarvis-text-muted mb-3" />
            <p className="text-sm text-jarvis-text-tertiary">暂无成就</p>
          </div>
        )}
      </div>
    </div>
  )
}
