import { useState, useEffect } from 'react'
import { X, ShieldAlert, LogIn, Cloud, RefreshCw, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AuthModal } from './AuthModal'
import { getNetworkDateString } from '@/services/timeSync'

const LOGIN_PROMPT_DATE_KEY = 'jarvis-login-prompt-last-date'

/** Hook：未登录用户每天首次启动时弹窗提示 */
export function useLoginPrompt(isLoggedIn: boolean | null) {
  const [showPrompt, setShowPrompt] = useState(false)

  useEffect(() => {
    if (isLoggedIn) {
      setShowPrompt(false)
      return
    }
    // isLoggedIn 为 null 时表示还在检测中，不弹
    if (isLoggedIn === null) return

    const today = getNetworkDateString()
    const lastDate = localStorage.getItem(LOGIN_PROMPT_DATE_KEY)
    if (lastDate !== today) {
      const timer = setTimeout(() => {
        setShowPrompt(true)
        localStorage.setItem(LOGIN_PROMPT_DATE_KEY, today)
      }, 1500) // 比日报稍晚，避免同时弹出
      return () => clearTimeout(timer)
    }
  }, [isLoggedIn])

  return {
    showPrompt,
    closePrompt: () => setShowPrompt(false),
  }
}

export function LoginPrompt({ onClose }: { onClose: () => void }) {
  const [isVisible, setIsVisible] = useState(false)
  const [authModalOpen, setAuthModalOpen] = useState(false)

  useEffect(() => {
    requestAnimationFrame(() => setIsVisible(true))
  }, [])

  const handleClose = () => {
    setIsVisible(false)
    setTimeout(onClose, 200)
  }

  const handleLoginClick = () => {
    handleClose()
    setTimeout(() => setAuthModalOpen(true), 250)
  }

  return (
    <>
      <div className="fixed inset-0 z-[99] flex items-center justify-center px-4">
        <div
          className={cn(
            'absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-200',
            isVisible ? 'opacity-100' : 'opacity-0'
          )}
          onClick={handleClose}
        />
        <div
          className={cn(
            'relative w-full max-w-sm liquid-glass-modal p-5 transition-all duration-200',
            isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
          )}
        >
          <button
            onClick={handleClose}
            className="absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-lg text-jarvis-text-muted hover:text-jarvis-text hover:bg-white/5 transition-colors z-10"
          >
            <X size={16} />
          </button>

          {/* 图标 */}
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
              <ShieldAlert size={20} className="text-amber-400" />
            </div>
            <div>
              <div className="text-base font-medium text-jarvis-text">数据安全提醒</div>
              <div className="text-[11px] text-jarvis-text-tertiary">你的数据需要被保护</div>
            </div>
          </div>

          <div className="glow-divider mb-4" />

          {/* 风险说明 */}
          <div className="space-y-3 mb-4">
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Cloud size={14} className="text-amber-400" />
              </div>
              <div>
                <div className="text-sm text-jarvis-text">本地数据易丢失</div>
                <div className="text-[11px] text-jarvis-text-tertiary leading-relaxed mt-0.5">
                  未登录时，日程、设置、收藏仅保存在本地，清除缓存或更换设备将丢失
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                <RefreshCw size={14} className="text-emerald-400" />
              </div>
              <div>
                <div className="text-sm text-jarvis-text">登录后云端同步</div>
                <div className="text-[11px] text-jarvis-text-tertiary leading-relaxed mt-0.5">
                  登录账号后，数据自动同步到云端，多设备访问、安全无忧
                </div>
              </div>
            </div>
          </div>

          {/* 按钮 */}
          <button
            onClick={handleLoginClick}
            className={cn(
              'w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium',
              'bg-jarvis-gradient text-white shadow-[0_2px_12px_rgba(59,130,246,0.3)]',
              'hover:shadow-[0_4px_16px_rgba(59,130,246,0.4)] active:scale-[0.98] transition-all'
            )}
          >
            <LogIn size={14} />
            立即登录 / 注册
          </button>

          <button
            onClick={handleClose}
            className="w-full mt-2 text-[11px] text-jarvis-text-tertiary hover:text-jarvis-text-secondary transition-colors flex items-center justify-center gap-1"
          >
            暂时跳过，继续使用
            <ChevronRight size={10} />
          </button>
        </div>
      </div>

      {authModalOpen && <AuthModal isOpen={true} onClose={() => setAuthModalOpen(false)} />}
    </>
  )
}
