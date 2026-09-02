import {
  Rocket, Calendar, Map, CalendarDays,
  CheckCircle, Zap, Trophy, Sunrise,
  Flame, Crown, Tag,
  AlertTriangle, Clock, Timer,
  Lock, type LucideIcon,
} from 'lucide-react'
import type { Achievement } from '@/types/achievement'
import { cn } from '@/lib/utils'

const ICON_MAP: Record<string, LucideIcon> = {
  Rocket,
  Calendar,
  Map,
  CalendarDays,
  CheckCircle,
  Zap,
  Trophy,
  Sunrise,
  Flame,
  Crown,
  Tag,
  AlertTriangle,
  Clock,
  Timer,
}

const RARITY_STYLES = {
  common: {
    border: 'border-jarvis-primary/40',
    glow: 'shadow-[0_0_12px_rgba(59,130,246,0.25)]',
    text: 'text-jarvis-primary-light',
    bg: 'bg-jarvis-primary/10',
    label: '普通',
    labelColor: 'text-jarvis-primary-light bg-jarvis-primary/15',
  },
  rare: {
    border: 'border-purple-500/40',
    glow: 'shadow-[0_0_12px_rgba(168,85,247,0.25)]',
    text: 'text-purple-400',
    bg: 'bg-purple-500/10',
    label: '稀有',
    labelColor: 'text-purple-400 bg-purple-500/15',
  },
  epic: {
    border: 'border-amber-500/40',
    glow: 'shadow-[0_0_12px_rgba(245,158,11,0.25)]',
    text: 'text-amber-400',
    bg: 'bg-amber-500/10',
    label: '史诗',
    labelColor: 'text-amber-400 bg-amber-500/15',
  },
  legendary: {
    border: 'border-transparent',
    glow: 'shadow-[0_0_16px_rgba(236,72,153,0.3)]',
    text: 'text-pink-400',
    bg: 'bg-pink-500/10',
    label: '传说',
    labelColor: 'text-pink-400 bg-pink-500/15',
  },
}

interface AchievementCardProps {
  achievement: Achievement
}

export function AchievementCard({ achievement }: AchievementCardProps) {
  const Icon = ICON_MAP[achievement.icon] || Rocket
  const rarity = RARITY_STYLES[achievement.rarity]
  const progressPercent = Math.min(100, (achievement.progress / achievement.condition) * 100)

  if (!achievement.unlocked) {
    return (
      <div className="liquid-glass-card p-3 opacity-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-jarvis-bg-tertiary flex items-center justify-center shrink-0">
            <Lock size={18} className="text-jarvis-text-muted" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-jarvis-text-secondary truncate">
                {achievement.title}
              </h3>
              <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full whitespace-nowrap', rarity.labelColor)}>
                {rarity.label}
              </span>
            </div>
            <p className="text-[11px] text-jarvis-text-muted mt-0.5 truncate">{achievement.description}</p>
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] text-jarvis-text-muted mb-0.5">
                <span>进度</span>
                <span>{achievement.progress} / {achievement.condition}</span>
              </div>
              <div className="w-full h-1.5 bg-jarvis-bg-tertiary rounded-full overflow-hidden">
                <div
                  className="h-full bg-jarvis-text-muted rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'liquid-glass-card p-3 border relative z-10',
        rarity.border,
        rarity.glow,
        achievement.rarity === 'legendary' && 'bg-gradient-to-br from-pink-500/5 via-purple-500/5 to-blue-500/5'
      )}
    >
      <div className="flex items-center gap-3">
        <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', rarity.bg)}>
          <Icon size={18} className={rarity.text} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-jarvis-text truncate">{achievement.title}</h3>
            <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full whitespace-nowrap', rarity.labelColor)}>
              {rarity.label}
            </span>
          </div>
          <p className="text-[11px] text-jarvis-text-secondary mt-0.5 truncate">{achievement.description}</p>
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px] text-jarvis-text-secondary mb-0.5">
              <span>已完成</span>
              <span className={rarity.text}>{achievement.progress} / {achievement.condition}</span>
            </div>
            <div className="w-full h-1.5 bg-jarvis-bg-tertiary rounded-full overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all duration-500', rarity.text.replace('text-', 'bg-'))}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
          {achievement.unlockedAt && (
            <p className="text-[10px] text-jarvis-text-muted mt-1.5">
              解锁于 {new Date(achievement.unlockedAt).toLocaleDateString('zh-CN')}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
