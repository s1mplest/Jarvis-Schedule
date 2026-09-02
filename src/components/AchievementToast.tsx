import { useEffect } from 'react'
import { Award, X, Crown, Trophy, Zap, Rocket, Calendar, Map, CheckCircle, Sunrise, Flame, Tag, AlertTriangle, Clock, Timer } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAchievementStore } from '@/stores/achievementStore'
import type { Achievement } from '@/types/achievement'

const ICON_MAP: Record<string, React.ElementType> = {
  Award,
  Crown,
  Trophy,
  Zap,
  Rocket,
  Calendar,
  Map,
  CheckCircle,
  Sunrise,
  Flame,
  Tag,
  AlertTriangle,
  Clock,
  Timer,
}

const RARITY_STYLES = {
  common: {
    border: 'border-jarvis-text-muted/30',
    bg: 'bg-jarvis-bg-secondary',
    iconBg: 'bg-jarvis-text-muted/10',
    iconColor: 'text-jarvis-text-secondary',
    glow: '',
  },
  rare: {
    border: 'border-jarvis-primary/40',
    bg: 'bg-jarvis-bg-secondary',
    iconBg: 'bg-jarvis-primary/10',
    iconColor: 'text-jarvis-primary-light',
    glow: 'shadow-lg shadow-jarvis-primary/10',
  },
  epic: {
    border: 'border-jarvis-accent/40',
    bg: 'bg-jarvis-bg-secondary',
    iconBg: 'bg-jarvis-accent/10',
    iconColor: 'text-jarvis-accent-light',
    glow: 'shadow-lg shadow-jarvis-accent/15',
  },
  legendary: {
    border: 'border-yellow-500/40',
    bg: 'bg-jarvis-bg-secondary',
    iconBg: 'bg-yellow-500/10',
    iconColor: 'text-yellow-400',
    glow: 'shadow-lg shadow-yellow-500/20',
  },
}

function AchievementCard({ achievement, onDismiss }: { achievement: Achievement; onDismiss: () => void }) {
  const styles = RARITY_STYLES[achievement.rarity]
  const Icon = ICON_MAP[achievement.icon] || Award

  useEffect(() => {
    const timer = setTimeout(onDismiss, 5000)
    return () => clearTimeout(timer)
  }, [onDismiss])

  return (
    <div
      className={cn(
        'relative flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-md',
        'animate-in slide-in-from-right fade-in duration-300 relative z-10',
        styles.border,
        'liquid-glass-card',
        styles.glow
      )}
    >
      <div className={cn('flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center', styles.iconBg)}>
        <Icon size={20} className={styles.iconColor} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-jarvis-bg-tertiary text-jarvis-text-tertiary border border-jarvis-border">
            成就解锁
          </span>
          <span
            className={cn(
              'text-[10px] font-medium capitalize',
              achievement.rarity === 'legendary' && 'text-yellow-400',
              achievement.rarity === 'epic' && 'text-jarvis-accent-light',
              achievement.rarity === 'rare' && 'text-jarvis-primary-light',
              achievement.rarity === 'common' && 'text-jarvis-text-tertiary'
            )}
          >
            {achievement.rarity === 'common' && '普通'}
            {achievement.rarity === 'rare' && '稀有'}
            {achievement.rarity === 'epic' && '史诗'}
            {achievement.rarity === 'legendary' && '传说'}
          </span>
        </div>
        <h4 className="text-sm font-semibold text-jarvis-text mt-0.5">{achievement.title}</h4>
        <p className="text-xs text-jarvis-text-secondary">{achievement.description}</p>
      </div>

      <button
        onClick={onDismiss}
        className="flex-shrink-0 p-1 rounded-md text-jarvis-text-muted hover:text-jarvis-text-secondary hover:bg-jarvis-bg-tertiary transition-colors"
      >
        <X size={14} />
      </button>
    </div>
  )
}

export function AchievementToastContainer() {
  const { lastUnlocked, dismissLastUnlocked } = useAchievementStore()

  if (!lastUnlocked) return null

  return (
    <div className="fixed top-4 right-4 z-[100] w-80 space-y-2 pointer-events-none">
      <div className="pointer-events-auto">
        <AchievementCard achievement={lastUnlocked} onDismiss={dismissLastUnlocked} />
      </div>
    </div>
  )
}
