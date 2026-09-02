import { useState, useEffect } from 'react'
import { Clock, RefreshCw, X, AlertTriangle } from 'lucide-react'
import {
  onTimeSync,
  autoSyncTime,
  syncSystemTime,
  isElectronEnv,
  type TimeSyncStatus,
} from '@/services/timeSync'

/**
 * 时间同步状态指示器组件
 * - 自动监听时间同步状态变化
 * - 启动时自动校准，每 30 分钟自动重新校准
 * - 绿色 = 已同步，黄色 = 偏差过大，灰色 = 未同步/离线
 */
export function TimeSyncBar() {
  const [status, setStatus] = useState<TimeSyncStatus>('idle')
  const [driftSeconds, setDriftSeconds] = useState<number>(0)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    // 注册监听器，自动响应时间同步状态变化
    const unsubscribe = onTimeSync((newStatus, offsetSec) => {
      setStatus(newStatus)
      setDriftSeconds(offsetSec)
    })
    return unsubscribe
  }, [])

  /** 用户点击手动同步按钮 */
  const handleSync = async () => {
    const success = await syncSystemTime()
    if (success) {
      // 系统时间同步成功后，重新校准网络偏移
      setTimeout(() => autoSyncTime(), 1000)
    }
  }

  /** 用户点击重新检测 */
  const handleRecheck = () => {
    autoSyncTime()
  }

  // 不需要显示提示的情况
  if (dismissed || status === 'idle') return null

  // 已同步且偏差不大：显示小状态指示器（不遮挡内容）
  if (status === 'synced') {
    return (
      <div className="flex items-center justify-center gap-1 py-0.5 text-[9px] text-jarvis-text-muted select-none">
        <span className="w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_4px_rgba(74,222,128,0.5)]" />
        <Clock size={10} />
        <span>时间已同步</span>
      </div>
    )
  }

  // 同步中
  if (status === 'syncing') {
    return (
      <div className="flex items-center justify-center gap-1 py-0.5 text-[9px] text-jarvis-text-muted select-none">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
        <RefreshCw size={10} className="animate-spin" />
        <span>正在校准网络时间...</span>
      </div>
    )
  }

  // 偏差过大或同步失败：显示提示条
  const absDrift = Math.abs(driftSeconds).toFixed(1)
  const isElectron = isElectronEnv()

  return (
    <div className="flex items-center justify-between px-3 py-1.5 liquid-glass text-[11px] text-yellow-300 border-b border-yellow-500/20">
      <div className="flex items-center gap-1.5 min-w-0">
        <AlertTriangle size={13} className="text-yellow-400 flex-shrink-0" />
        <span className="truncate">
          {`本地时间偏差约 ${absDrift} 秒，应用已自动使用网络时间校准`}
        </span>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
        {/* 重新检测按钮 */}
        <button
          onClick={handleRecheck}
          className="flex items-center gap-1 px-2 py-0.5 rounded-md liquid-glass-btn text-jarvis-primary-light text-[10px] transition-colors"
        >
          <RefreshCw size={10} />
          <span>重检</span>
        </button>
        {/* Electron 环境下显示同步系统时间按钮 */}
        {isElectron && (
          <button
            onClick={handleSync}
            className="flex items-center gap-1 px-2 py-0.5 rounded-md liquid-glass-btn text-jarvis-primary-light text-[10px] transition-colors"
          >
            <Clock size={10} />
            <span>同步系统</span>
          </button>
        )}
        {/* 关闭提示 */}
        <button
          onClick={() => setDismissed(true)}
          className="p-0.5 text-yellow-400/60 hover:text-yellow-300 transition-colors"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  )
}
