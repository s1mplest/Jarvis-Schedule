import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { playSuccessSound } from '@/services/sound'
import { showNotification } from '@/services/notification'

/** 心流状态提示音类型 */
export type FlowEndSound = 'default' | 'music'

/** 心流状态运行模式 */
export type FlowPhase = 'idle' | 'running' | 'paused' | 'finished'

interface FlowStateData {
  // 设置
  duration: number // 时长（分钟）
  breakDuration: number // 休息时长（分钟）
  endSound: FlowEndSound // 结束提示音类型
  endMusicQuery: string // 结束提示音乐搜索关键词
  autoStartBreak: boolean // 结束后自动开始休息

  // 运行时状态
  phase: FlowPhase
  remainingSeconds: number
  totalSeconds: number
  startTime: number | null // 开始时间戳
  completedSessions: number // 已完成的心流次数

  // Actions
  setDuration: (minutes: number) => void
  setBreakDuration: (minutes: number) => void
  setEndSound: (sound: FlowEndSound) => void
  setEndMusicQuery: (query: string) => void
  setAutoStartBreak: (auto: boolean) => void

  startFlow: () => void
  pauseFlow: () => void
  resumeFlow: () => void
  stopFlow: () => void
  tick: () => void
  resetFlow: () => void
  /** 心流结束后重置到 idle（由 UI 在结束动画完成后调用） */
  finishReset: () => void
}

/** 播放自定义音乐片段作为结束提示音（约15秒） */
export async function playEndMusicClip(query: string): Promise<void> {
  if (!query.trim()) {
    playSuccessSound()
    return
  }
  try {
    // 动态导入避免循环依赖
    const { searchSongs, findFirstPlayableSong } = await import('@/services/neteaseMusic')
    const results = await searchSongs(query, 5)
    if (results.length === 0) {
      playSuccessSound()
      return
    }
    const playable = await findFirstPlayableSong(results)
    if (!playable) {
      playSuccessSound()
      return
    }
    const audio = new Audio(playable.url)
    audio.volume = 0.5
    audio.crossOrigin = 'anonymous'
    await audio.play()
    // 15秒后停止播放
    setTimeout(() => {
      try {
        audio.pause()
        audio.src = ''
      } catch { /* ignore */ }
    }, 15000)
  } catch {
    // 音乐播放失败，回退到默认提示音
    playSuccessSound()
  }
}

export const useFlowStateStore = create<FlowStateData>()(
  persist(
    (set, get) => ({
      // 默认设置
      duration: 25,
      breakDuration: 5,
      endSound: 'default',
      endMusicQuery: '',
      autoStartBreak: false,

      // 运行时状态
      phase: 'idle',
      remainingSeconds: 25 * 60,
      totalSeconds: 25 * 60,
      startTime: null,
      completedSessions: 0,

      setDuration: (minutes) => {
        const clamped = Math.max(1, Math.min(120, minutes))
        set((state) => ({
          duration: clamped,
          ...(state.phase === 'idle' ? {
            remainingSeconds: clamped * 60,
            totalSeconds: clamped * 60,
          } : {}),
        }))
      },

      setBreakDuration: (minutes) => {
        set({ breakDuration: Math.max(1, Math.min(60, minutes)) })
      },

      setEndSound: (sound) => set({ endSound: sound }),
      setEndMusicQuery: (query) => set({ endMusicQuery: query }),
      setAutoStartBreak: (auto) => set({ autoStartBreak: auto }),

      startFlow: () => {
        const state = get()
        const totalSeconds = state.duration * 60
        set({
          phase: 'running',
          remainingSeconds: totalSeconds,
          totalSeconds,
          startTime: Date.now(),
        })
      },

      pauseFlow: () => {
        if (get().phase === 'running') {
          set({ phase: 'paused' })
        }
      },

      resumeFlow: () => {
        if (get().phase === 'paused') {
          set({ phase: 'running' })
        }
      },

      stopFlow: () => {
        set({
          phase: 'idle',
          remainingSeconds: get().duration * 60,
          totalSeconds: get().duration * 60,
          startTime: null,
        })
      },

      tick: () => {
        const state = get()
        if (state.phase !== 'running') return

        const newRemaining = state.remainingSeconds - 1

        if (newRemaining <= 0) {
          // 心流结束 - 保持 finished 状态，由 UI 组件在结束动画完成后调用 finishReset
          set({
            phase: 'finished',
            remainingSeconds: 0,
            completedSessions: state.completedSessions + 1,
          })

          // 播放默认结束提示音（音乐片段由 UI 组件异步播放）
          if (state.endSound === 'default') {
            playSuccessSound()
          }

          // 系统通知
          showNotification(
            '贾维斯 · 心流完成',
            `太棒了！你完成了 ${state.duration} 分钟的专注时间。该休息一下了。`,
            'success'
          )
        } else {
          set({ remainingSeconds: newRemaining })
        }
      },

      resetFlow: () => {
        const duration = get().duration
        set({
          phase: 'idle',
          remainingSeconds: duration * 60,
          totalSeconds: duration * 60,
          startTime: null,
        })
      },

      finishReset: () => {
        const duration = get().duration
        set({
          phase: 'idle',
          remainingSeconds: duration * 60,
          totalSeconds: duration * 60,
          startTime: null,
        })
      },
    }),
    {
      name: 'jarvis-flow-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        duration: state.duration,
        breakDuration: state.breakDuration,
        endSound: state.endSound,
        endMusicQuery: state.endMusicQuery,
        autoStartBreak: state.autoStartBreak,
      }),
    }
  )
)
