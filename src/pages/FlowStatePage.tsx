import { useState, useEffect } from 'react'
import { Settings, Play, Pause, Square, Music, Bell, Clock } from 'lucide-react'
import { useFlowStateStore, playEndMusicClip } from '@/stores/flowStateStore'
import { cn } from '@/lib/utils'

/** 玻璃碎裂/气泡破裂音效 - 使用 Web Audio API 合成 */
function playGlassShatterSound(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()

    // 高频"叮"声 - 模拟玻璃碎裂
    const osc1 = ctx.createOscillator()
    const gain1 = ctx.createGain()
    osc1.type = 'triangle'
    osc1.frequency.setValueAtTime(2400, ctx.currentTime)
    osc1.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.15)
    gain1.gain.setValueAtTime(0.18, ctx.currentTime)
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2)
    osc1.connect(gain1)
    gain1.connect(ctx.destination)
    osc1.start(ctx.currentTime)
    osc1.stop(ctx.currentTime + 0.2)

    // 低频"嘭"声 - 模拟气泡破裂
    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(150, ctx.currentTime + 0.05)
    osc2.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.3)
    gain2.gain.setValueAtTime(0.12, ctx.currentTime + 0.05)
    gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc2.connect(gain2)
    gain2.connect(ctx.destination)
    osc2.start(ctx.currentTime + 0.05)
    osc2.stop(ctx.currentTime + 0.35)
  } catch {
    // 静默降级
  }
}

export default function FlowStatePage() {
  const {
    phase, remainingSeconds, totalSeconds, completedSessions,
    duration, breakDuration, endSound, endMusicQuery, autoStartBreak,
    setDuration, setBreakDuration, setEndSound, setEndMusicQuery, setAutoStartBreak,
    startFlow, pauseFlow, resumeFlow, stopFlow, tick, finishReset,
  } = useFlowStateStore()

  const [showSettings, setShowSettings] = useState(false)
  const [showExpand, setShowExpand] = useState(false)

  // 倒计时定时器
  useEffect(() => {
    if (phase !== 'running') return
    const interval = setInterval(() => {
      tick()
    }, 1000)
    return () => clearInterval(interval)
  }, [phase, tick])

  // 心流结束处理：播放结束音效 + 玻璃碎裂声，动画后重置
  useEffect(() => {
    if (phase !== 'finished') return

    // 播放自定义音乐片段
    if (endSound === 'music' && endMusicQuery.trim()) {
      playEndMusicClip(endMusicQuery)
    }

    // 延迟播放玻璃碎裂音效（配合色彩回流动画峰值）
    const shatterTimer = setTimeout(() => {
      playGlassShatterSound()
    }, 800)

    // 动画完成后重置（确保 overlay 的 ending 动画 1.5s 先播完）
    const resetTimer = setTimeout(() => {
      finishReset()
    }, 2000)

    return () => {
      clearTimeout(shatterTimer)
      clearTimeout(resetTimer)
    }
  }, [phase, endSound, endMusicQuery, finishReset])

  // 开始心流
  const handleStart = () => {
    setShowExpand(true)
    setTimeout(() => setShowExpand(false), 800)
    startFlow()
  }

  // 计算进度
  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0
  const radius = 100
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - progress)

  // 格式化时间
  const minutes = Math.floor(remainingSeconds / 60)
  const seconds = remainingSeconds % 60
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div className="flex flex-col h-full bg-jarvis-bg">
      {/* 顶部标题栏 */}
      <header className="liquid-glass glass-edge-bottom flex items-center justify-between px-4 py-3 z-10 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-jarvis-gradient flex items-center justify-center">
            <Clock size={14} className="text-white" />
          </div>
          <h1 className="text-sm font-semibold text-jarvis-text tracking-wide">心流状态</h1>
        </div>
        <div className="flex items-center gap-2">
          {completedSessions > 0 && (
            <span className="liquid-glass-badge px-2 py-0.5 rounded-full text-[10px] text-jarvis-text-secondary">
              今日完成 {completedSessions} 次
            </span>
          )}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={cn(
              'liquid-glass-btn w-8 h-8 rounded-lg flex items-center justify-center transition-all',
              showSettings
                ? 'text-jarvis-primary-light'
                : 'text-jarvis-text-secondary hover:text-jarvis-text'
            )}
          >
            <Settings size={15} className={cn('transition-transform', showSettings && 'rotate-90')} />
          </button>
        </div>
      </header>

      {/* 展开式设置菜单 */}
      <div className={cn('flow-settings-panel', showSettings && 'expanded')}>
        <div className="px-4 py-3 space-y-3 liquid-glass-card mx-3 mt-2 rounded-2xl">
          {/* 时长设置 */}
          <div>
            <label className="text-[11px] text-jarvis-text-secondary flex items-center gap-1.5 mb-1.5">
              <Clock size={12} /> 专注时长
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="5"
                max="90"
                step="5"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                disabled={phase !== 'idle'}
                className="flex-1 accent-jarvis-primary h-1"
              />
              <span className="text-xs text-jarvis-text font-medium w-12 text-right">{duration} 分钟</span>
            </div>
          </div>

          {/* 休息时长 */}
          <div>
            <label className="text-[11px] text-jarvis-text-secondary flex items-center gap-1.5 mb-1.5">
              <Clock size={12} /> 休息时长
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="1"
                max="30"
                step="1"
                value={breakDuration}
                onChange={(e) => setBreakDuration(Number(e.target.value))}
                disabled={phase !== 'idle'}
                className="flex-1 accent-jarvis-primary h-1"
              />
              <span className="text-xs text-jarvis-text font-medium w-12 text-right">{breakDuration} 分钟</span>
            </div>
          </div>

          {/* 结束提示音类型 */}
          <div>
            <label className="text-[11px] text-jarvis-text-secondary flex items-center gap-1.5 mb-1.5">
              <Bell size={12} /> 结束提示音
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setEndSound('default')}
                disabled={phase !== 'idle'}
                className={cn(
                  'flex-1 py-1.5 px-2 rounded-lg text-[11px] font-medium transition-all',
                  endSound === 'default'
                    ? 'bg-jarvis-gradient text-white shadow-[0_2px_8px_rgba(59,130,246,0.25)]'
                    : 'liquid-glass-btn text-jarvis-text-secondary'
                )}
              >
                默认提示音
              </button>
              <button
                onClick={() => setEndSound('music')}
                disabled={phase !== 'idle'}
                className={cn(
                  'flex-1 py-1.5 px-2 rounded-lg text-[11px] font-medium transition-all',
                  endSound === 'music'
                    ? 'bg-jarvis-gradient text-white shadow-[0_2px_8px_rgba(59,130,246,0.25)]'
                    : 'liquid-glass-btn text-jarvis-text-secondary'
                )}
              >
                自定义音乐
              </button>
            </div>
          </div>

          {/* 自定义音乐搜索关键词 */}
          {endSound === 'music' && (
            <div className="animate-[fadeIn_0.2s_ease-out]">
              <label className="text-[11px] text-jarvis-text-secondary flex items-center gap-1.5 mb-1.5">
                <Music size={12} /> 音乐关键词（播放开头片段）
              </label>
              <input
                type="text"
                value={endMusicQuery}
                onChange={(e) => setEndMusicQuery(e.target.value)}
                disabled={phase !== 'idle'}
                placeholder="如：周杰伦 晴天"
                className="liquid-glass-input w-full px-3 py-1.5 rounded-lg text-xs text-jarvis-text placeholder:text-jarvis-text-tertiary outline-none"
              />
              <p className="text-[10px] text-jarvis-text-tertiary mt-1">
                心流结束时将播放该歌曲开头约15秒片段
              </p>
            </div>
          )}

          {/* 自动开始休息 */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-jarvis-text-secondary">结束后自动开始休息</span>
            <button
              onClick={() => setAutoStartBreak(!autoStartBreak)}
              disabled={phase !== 'idle'}
              className={cn(
                'w-9 h-5 rounded-full transition-all relative',
                autoStartBreak ? 'bg-jarvis-primary' : 'bg-jarvis-bg-tertiary'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all',
                  autoStartBreak ? 'left-4' : 'left-0.5'
                )}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 主内容区 - 圆形倒计时 */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 min-h-0 overflow-y-auto">
        <div
          className={cn(
            'flow-timer-circle relative',
            (phase === 'running' || phase === 'paused') && 'running'
          )}
        >
          {/* SVG 进度环 */}
          <svg className="flow-progress-ring" viewBox="0 0 220 220" fill="none">
            <defs>
              <linearGradient id="flow-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3B82F6" />
                <stop offset="100%" stopColor="#06B6D4" />
              </linearGradient>
            </defs>
            {/* 背景轨道 */}
            <circle
              cx="110" cy="110" r={radius}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="3"
              fill="none"
            />
            {/* 进度环 */}
            <circle
              cx="110" cy="110" r={radius}
              stroke="url(#flow-gradient)"
              strokeWidth="3"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
            />
          </svg>

          {/* 中心内容 */}
          {phase === 'idle' && (
            <button
              onClick={handleStart}
              className="flex flex-col items-center gap-1 group"
            >
              <span className="w-16 h-16 rounded-full bg-jarvis-gradient flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.3)] group-hover:shadow-[0_0_40px_rgba(59,130,246,0.4)] group-active:scale-95 transition-all">
                <Play size={26} className="text-white ml-1" fill="white" />
              </span>
              <span className="text-xs text-jarvis-text-secondary mt-2">开始心流</span>
              <span className="text-[10px] text-jarvis-text-tertiary">{duration}:00</span>
            </button>
          )}

          {phase === 'running' && (
            <div className="flex flex-col items-center">
              <span className="text-4xl font-light text-jarvis-text tracking-wider tabular-nums">
                {timeStr}
              </span>
              <span className="text-[10px] text-jarvis-primary-light mt-1 tracking-wider">专注中</span>
              <button
                onClick={pauseFlow}
                className="mt-3 liquid-glass-btn px-4 py-1.5 rounded-full text-[11px] text-jarvis-text-secondary hover:text-jarvis-text transition-colors flex items-center gap-1"
              >
                <Pause size={11} /> 暂停
              </button>
            </div>
          )}

          {phase === 'paused' && (
            <div className="flex flex-col items-center">
              <span className="text-4xl font-light text-jarvis-text-secondary tracking-wider tabular-nums">
                {timeStr}
              </span>
              <span className="text-[10px] text-jarvis-warning mt-1 tracking-wider">已暂停</span>
              <button
                onClick={resumeFlow}
                className="mt-3 bg-jarvis-gradient px-4 py-1.5 rounded-full text-[11px] text-white flex items-center gap-1 shadow-[0_2px_12px_rgba(59,130,246,0.25)]"
              >
                <Play size={11} fill="white" /> 继续
              </button>
            </div>
          )}

          {phase === 'finished' && (
            <div className="flex flex-col items-center animate-[fadeIn_0.3s_ease-out]">
              <span className="text-2xl font-light text-jarvis-success">完成</span>
              <span className="text-[10px] text-jarvis-text-secondary mt-1">专注 {duration} 分钟</span>
            </div>
          )}
        </div>

        {/* 状态提示文字 */}
        {phase === 'idle' && (
          <p className="text-[11px] text-jarvis-text-tertiary mt-6 text-center max-w-[200px] leading-relaxed">
            专注当下，效率加倍。
            <br />
            也可以对贾维斯说「开始心流」
          </p>
        )}
      </div>

      {/* 底部结束按钮 */}
      {(phase === 'running' || phase === 'paused') && (
        <div className="flex justify-center pb-4 flex-shrink-0">
          <button
            onClick={stopFlow}
            className="liquid-glass-btn px-5 py-2 rounded-full text-[11px] text-jarvis-danger hover:bg-red-500/10 transition-all flex items-center gap-1.5"
          >
            <Square size={11} fill="currentColor" /> 结束心流
          </button>
        </div>
      )}

      {/* 圆圈扩散动画 */}
      {showExpand && <div className="flow-circle-expand" />}
    </div>
  )
}
