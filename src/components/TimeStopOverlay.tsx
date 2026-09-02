import { useEffect, useState } from 'react'
import { useFlowStateStore } from '@/stores/flowStateStore'

/**
 * 时停特效遮罩层 - 覆盖整个应用
 *
 * 状态机：
 * - 'off':   不渲染
 * - 'on':    心流运行中 - 显示暗色滤镜
 * - 'ending': 心流结束 - 播放滤镜色彩回流 + 裂纹动画
 *
 * 关键修复：
 * 1. 手动点击结束（phase: running/paused → idle）也会触发 ending 动画
 * 2. ending 动画由独立的 useEffect 管理，确保 1.8s 后卸载
 */
export function TimeStopOverlay() {
  const phase = useFlowStateStore((s) => s.phase)
  const [animState, setAnimState] = useState<'off' | 'on' | 'ending'>('off')

  // 监听 phase 变化，驱动动画状态
  useEffect(() => {
    if (phase === 'running' || phase === 'paused') {
      setAnimState('on')
    } else if (phase === 'finished') {
      // 自然结束（倒计时归零）
      setAnimState('ending')
    } else if (phase === 'idle') {
      // 手动点击结束：从 on 直接到 idle，也要播放 ending
      setAnimState((prev) => (prev === 'on' ? 'ending' : 'off'))
    }
  }, [phase])

  // ending 动画播放完成后卸载（1.8s，覆盖 CSS 动画 1.5s）
  useEffect(() => {
    if (animState !== 'ending') return
    const timer = setTimeout(() => {
      setAnimState('off')
    }, 1800)
    return () => clearTimeout(timer)
  }, [animState])

  if (animState === 'off') return null

  return (
    <div className="timestop-overlay">
      {/*
        暗色滤镜层 - 使用 key 强制重新创建 DOM 元素
        关键修复：当 animState 从 'on' → 'ending' 切换时，如果不重新创建元素，
        浏览器可能无法重新触发 CSS animation。通过 key 变化强制 React 销毁并重建
        div，确保 timestop-restore 动画每次都正确播放。
      */}
      <div
        key={`filter-${animState}`}
        className={`timestop-filter ${animState === 'on' ? 'is-on' : ''} ${animState === 'ending' ? 'is-ending' : ''}`}
      />

      {/* 玻璃碎裂裂纹 - 仅在 ending 时显示 */}
      {animState === 'ending' && (
        <svg className="timestop-cracks active" viewBox="0 0 400 760" preserveAspectRatio="xMidYMid slice" fill="none">
          <g stroke="rgba(150, 180, 255, 0.5)" strokeWidth="0.8" fill="none">
            <path d="M200 380 L100 150 L80 80" />
            <path d="M200 380 L320 120 L380 60" />
            <path d="M200 380 L50 380 L0 350" />
            <path d="M200 380 L380 400 L400 380" />
            <path d="M200 380 L120 620 L80 700" />
            <path d="M200 380 L340 650 L390 720" />
            <path d="M200 380 L200 100 L210 0" />
            <path d="M200 380 L200 680 L210 760" />
            <path d="M100 150 L40 200 L0 180" />
            <path d="M320 120 L380 200 L400 180" />
            <path d="M120 620 L60 600 L0 620" />
            <path d="M340 650 L390 600 L400 620" />
          </g>
        </svg>
      )}
    </div>
  )
}
