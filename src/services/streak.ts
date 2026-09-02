import { getNetworkDateString, getNetworkTimestamp } from './timeSync'

const STREAK_KEY = 'jarvis-completion-streak'

interface StreakData {
  currentStreak: number
  lastCompletionDate: string | null
  totalCompletions: number
  earlyCompletions: number
  dailyCreations: Record<string, number>
}

export function getStreakData(): StreakData {
  const raw = localStorage.getItem(STREAK_KEY)
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      // fallthrough
    }
  }
  return {
    currentStreak: 0,
    lastCompletionDate: null,
    totalCompletions: 0,
    earlyCompletions: 0,
    dailyCreations: {},
  }
}

function saveStreakData(data: StreakData) {
  localStorage.setItem(STREAK_KEY, JSON.stringify(data))
}

export function recordTaskCompletion(dueDate?: string): { streak: number; isEarly: boolean } {
  const data = getStreakData()
  const today = getNetworkDateString()

  // 更新连续打卡
  if (data.lastCompletionDate) {
    const lastDate = new Date(data.lastCompletionDate)
    const todayDate = new Date(today)
    const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24))

    if (diffDays === 0) {
      // 今天已完成过，不增加 streak
    } else if (diffDays === 1) {
      data.currentStreak += 1
    } else {
      data.currentStreak = 1
    }
  } else {
    data.currentStreak = 1
  }

  data.lastCompletionDate = today
  data.totalCompletions += 1

  // 检查是否提前完成（截止日期在今天之后）
  let isEarly = false
  if (dueDate) {
    const due = new Date(dueDate).toISOString().split('T')[0]
    if (due > today) {
      isEarly = true
      data.earlyCompletions += 1
    }
  }

  saveStreakData(data)
  return { streak: data.currentStreak, isEarly }
}

export function recordTaskCreation(): void {
  const data = getStreakData()
  const today = getNetworkDateString()
  data.dailyCreations[today] = (data.dailyCreations[today] || 0) + 1
  saveStreakData(data)
}

export function getTotalCreations(): number {
  const data = getStreakData()
  return Object.values(data.dailyCreations).reduce((sum, count) => sum + count, 0)
}

export function getConsecutiveCreationDays(): number {
  const data = getStreakData()
  const dates = Object.keys(data.dailyCreations).sort()
  if (dates.length === 0) return 0

  let maxConsecutive = 1
  let currentConsecutive = 1

  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1])
    const curr = new Date(dates[i])
    const diffDays = Math.floor((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24))

    if (diffDays === 1) {
      currentConsecutive += 1
      maxConsecutive = Math.max(maxConsecutive, currentConsecutive)
    } else {
      currentConsecutive = 1
    }
  }

  // 检查今天或昨天是否在序列中，确保 streak 是活跃的
  const today = getNetworkDateString()
  const yesterday = new Date(getNetworkTimestamp() - 86400000).toISOString().split('T')[0]
  const lastDate = dates[dates.length - 1]

  if (lastDate !== today && lastDate !== yesterday) {
    return 0
  }

  return maxConsecutive
}

export function getTotalCompletions(): number {
  return getStreakData().totalCompletions
}

export function getEarlyCompletions(): number {
  return getStreakData().earlyCompletions
}
