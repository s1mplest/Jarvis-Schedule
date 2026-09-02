import { useEffect, lazy, Suspense, useState } from 'react'
import { HashRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { MessageSquare, CheckSquare, Music, Minus, Square, X, ArrowUpCircle, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AchievementToastContainer } from '@/components/AchievementToast'
import { MusicPlayer } from '@/components/MusicPlayer'
import { TimeSyncBar } from '@/components/TimeSyncBar'
import { DailyBriefing, useDailyBriefing } from '@/components/DailyBriefing'
import { LoginPrompt, useLoginPrompt } from '@/components/LoginPrompt'
import { TimeStopOverlay } from '@/components/TimeStopOverlay'
import { startAutoSync, getNetworkDateString } from '@/services/timeSync'
import { checkOverdueTasks } from '@/services/overdueTaskChecker'
import { getChangelogText } from '@/services/changelog'
import { useSettingsStore } from '@/stores/settingsStore'
import { useChatStore } from '@/stores/chatStore'
import { checkSession } from '@/services/auth'
import ChatPage from './pages/ChatPage'

// 路由级懒加载：非首屏页面按需加载，减小首屏 bundle
const TaskListPage = lazy(() => import('./pages/TaskListPage'))
const MusicPage = lazy(() => import('./pages/MusicPage'))
const FlowStatePage = lazy(() => import('./pages/FlowStatePage'))
const AchievementPage = lazy(() => import('./pages/AchievementPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

// 精简后的 4 个核心导航（心流状态放在日程和音乐中间）
const NAV_ITEMS = [
  { path: '/', icon: MessageSquare, label: '对话' },
  { path: '/tasks', icon: CheckSquare, label: '日程' },
  { path: '/flow', icon: Clock, label: '心流' },
  { path: '/music', icon: Music, label: '音乐' },
]

/** 无边框窗口自定义标题栏 */
function TitleBar() {
  const electronAPI = window.electronAPI

  return (
    <div className="titlebar-drag flex items-center justify-between h-8 px-2 liquid-glass glass-edge-bottom flex-shrink-0 z-50">
      {/* 左侧：应用名 */}
      <div className="flex items-center gap-1.5 pl-1">
        <img src="./logo-j.jpg" alt="贾维斯" className="w-4 h-4 rounded" />
        <span className="text-[10px] font-medium text-jarvis-text-secondary select-none">贾维斯</span>
      </div>

      {/* 右侧：窗口控制按钮 */}
      <div className="titlebar-no-drag flex items-center gap-0.5">
        <button
          onClick={() => electronAPI?.windowMinimize()}
          className="w-7 h-6 flex items-center justify-center text-jarvis-text-muted hover:text-jarvis-text hover:bg-jarvis-bg-tertiary/50 rounded transition-colors"
        >
          <Minus size={12} />
        </button>
        <button
          onClick={() => electronAPI?.windowMaximize()}
          className="w-7 h-6 flex items-center justify-center text-jarvis-text-muted hover:text-jarvis-text hover:bg-jarvis-bg-tertiary/50 rounded transition-colors"
        >
          <Square size={9} />
        </button>
        <button
          onClick={() => electronAPI?.windowClose()}
          className="w-7 h-6 flex items-center justify-center text-jarvis-text-muted hover:text-white hover:bg-red-500/80 rounded transition-colors"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  )
}

/** 懒加载页面 fallback */
function PageFallback() {
  return (
    <div className="h-full flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-jarvis-primary/30 border-t-jarvis-primary rounded-full animate-spin" />
    </div>
  )
}

/** 每日清除聊天记录（仅 chatbox，保留任务/偏好/成就数据） */
const CHAT_CLEAR_DATE_KEY = 'jarvis-chat-last-clear-date'
const CHAT_MAX_MESSAGES = 80

function useDailyChatClear() {
  useEffect(() => {
    const today = getNetworkDateString()
    const lastClearDate = localStorage.getItem(CHAT_CLEAR_DATE_KEY)
    const { messages, clearMessages, setMessages } = useChatStore.getState()

    // 条件1：每天首次启动时清除昨天的聊天记录
    if (lastClearDate !== today && messages.length > 1) {
      clearMessages()
      localStorage.setItem(CHAT_CLEAR_DATE_KEY, today)
      return
    }

    // 条件2：消息数量超过阈值时，保留最近的消息
    if (messages.length > CHAT_MAX_MESSAGES) {
      const recent = messages.slice(-CHAT_MAX_MESSAGES + 1)
      setMessages(recent)
    }

    if (lastClearDate !== today) {
      localStorage.setItem(CHAT_CLEAR_DATE_KEY, today)
    }
  }, [])
}

function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const theme = useSettingsStore((state) => state.theme)
  const { showBriefing, closeBriefing } = useDailyBriefing()

  // 登录状态（null=检测中，false=未登录，true=已登录）
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null)
  const { showPrompt: showLoginPrompt, closePrompt: closeLoginPrompt } = useLoginPrompt(isLoggedIn)

  // 更新弹窗状态
  const [updateDialog, setUpdateDialog] = useState<{
    show: boolean
    version: string
    releaseNotes: string | null
  }>({ show: false, version: '', releaseNotes: null })

  // 应用主题到 document.documentElement
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  // 初始化认证状态 + 同步显示名
  useEffect(() => {
    checkSession().then((session) => {
      setIsLoggedIn(!!session)
      if (session) {
        useSettingsStore.getState().setCurrentUser(
          session.userId,
          session.email || null
        )
        if (session.displayName) {
          useSettingsStore.getState().updateField('displayName', session.displayName)
        }
      }
    })
  }, [])

  // 监听更新弹窗通知
  useEffect(() => {
    if (!window.electronAPI?.onShowUpdateDialog) return
    const unsubscribe = window.electronAPI.onShowUpdateDialog((data: any) => {
      setUpdateDialog({
        show: true,
        version: data.version || '',
        releaseNotes: data.releaseNotes || null,
      })
    })
    return unsubscribe
  }, [])

  // 启动每日首次打开自动同步（仅每天第一次打开时同步）
  useEffect(() => {
    const stopAutoSync = startAutoSync()
    return stopAutoSync
  }, [])

  // 每日清除聊天记录
  useDailyChatClear()

  // 启动时检测逾期任务（延迟2秒，等每日简报和登录提示先显示）
  useEffect(() => {
    const timer = setTimeout(() => {
      checkOverdueTasks()
    }, 2000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="h-screen flex flex-col bg-jarvis-bg text-jarvis-text overflow-hidden">
      {/* 无边框窗口标题栏 */}
      <TitleBar />

      {/* 时间同步状态提示条 */}
      <TimeSyncBar />

      {/* 页面内容区 - 固定高度，页面内部自行滚动 */}
      <div className="flex-1 overflow-hidden min-h-0">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<ChatPage />} />
            <Route path="/tasks" element={<TaskListPage />} />
            <Route path="/flow" element={<FlowStatePage />} />
            <Route path="/music" element={<MusicPage />} />
            <Route path="/achievements" element={<AchievementPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </Suspense>
      </div>

      {/* 每日简报弹窗 */}
      {showBriefing && <DailyBriefing onClose={closeBriefing} />}

      {/* 未登录引导弹窗（每日首次启动） */}
      {showLoginPrompt && <LoginPrompt onClose={closeLoginPrompt} />}

      {/* 更新提示弹窗 */}
      {updateDialog.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setUpdateDialog((d) => ({ ...d, show: false }))} />
          <div className="relative w-full max-w-sm liquid-glass-modal p-5" style={{ animation: 'fadeIn 0.2s ease-out' }}>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-full bg-jarvis-gradient flex items-center justify-center shadow-jarvis-glow">
                <ArrowUpCircle size={18} className="text-white" />
              </div>
              <h3 className="text-base font-semibold text-jarvis-text">发现新版本</h3>
            </div>
            <p className="text-sm text-jarvis-text-secondary leading-relaxed mb-1">
              新版本 v{updateDialog.version} 已发布，是否立即下载更新？
            </p>
            {(() => {
              // 优先使用静态更新日志，避免 GitHub releaseNotes 乱码
              const changelog = getChangelogText(updateDialog.version) || updateDialog.releaseNotes
              if (!changelog) return null
              return (
                <div className="text-[11px] text-jarvis-text-tertiary leading-relaxed mb-4 max-h-32 overflow-y-auto whitespace-pre-line">
                  {changelog}
                </div>
              )
            })()}
            <div className="flex gap-3 relative z-10">
              <button
                onClick={() => setUpdateDialog((d) => ({ ...d, show: false }))}
                className={cn(
                  'flex-1 py-2.5 px-4 rounded-lg text-sm font-medium',
                  'liquid-glass-btn text-jarvis-text-secondary',
                  'hover:text-jarvis-text transition-colors'
                )}
              >
                稍后提醒
              </button>
              <button
                onClick={() => {
                  setUpdateDialog((d) => ({ ...d, show: false }))
                  window.electronAPI?.downloadUpdate?.()
                }}
                className={cn(
                  'flex-1 py-2.5 px-4 rounded-lg text-sm font-medium',
                  'bg-jarvis-gradient text-white shadow-[0_2px_12px_rgba(59,130,246,0.3)]',
                  'hover:shadow-[0_4px_16px_rgba(59,130,246,0.4)] active:scale-[0.98] transition-all'
                )}
              >
                立即下载
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 成就提示 */}
      <AchievementToastContainer />

      {/* 心流状态时停特效遮罩 */}
      <TimeStopOverlay />

      {/* 音乐播放器（悬浮球形式，不影响布局） */}
      <MusicPlayer />

      {/* 底部导航 - 液态玻璃风格 */}
      <nav className="liquid-glass glass-edge-top flex justify-around items-center py-2 px-1 z-20 flex-shrink-0">
        {NAV_ITEMS.map((item) => {
          const isActive = location.pathname === item.path
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                'flex flex-col items-center gap-0.5 py-1.5 px-3 rounded-xl transition-all relative',
                isActive
                  ? 'liquid-glass-btn text-jarvis-primary-light border-jarvis-primary/30 shadow-[0_0_12px_rgba(59,130,246,0.15)]'
                  : 'text-jarvis-text-tertiary hover:text-jarvis-text-secondary hover:bg-white/5'
              )}
            >
              {isActive && (
                <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-jarvis-primary-light shadow-[0_0_6px_rgba(96,165,250,0.6)]" />
              )}
              <item.icon size={18} />
              <span className="text-[9px]">{item.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

function App() {
  return (
    <HashRouter>
      <AppLayout />
    </HashRouter>
  )
}

export default App
