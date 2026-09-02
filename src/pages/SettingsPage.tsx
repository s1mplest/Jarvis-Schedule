import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User, Moon, Sun, Clock, Bell, Trash2, Award, Info, ChevronRight, Database,
  Cloud, CloudOff, RefreshCw, Save, ChevronLeft, CheckCircle2, AlertCircle, Loader2,
  Download, ArrowUpCircle, LogOut, LogIn, ShieldAlert, Mail
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { APP_CONFIG } from '@/constants/config'
import { useTaskStore } from '@/stores/taskStore'
import { useChatStore } from '@/stores/chatStore'
import { useAchievementStore } from '@/stores/achievementStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { testSupabaseConnection, isOfflineMode, getSupabaseStatus, resetSupabaseStatus } from '@/lib/supabase'
import { manualSyncTime, getLastSyncTime, syncSystemTime, isElectronEnv, onTimeSync } from '@/services/timeSync'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { AuthModal } from '@/components/AuthModal'
import { signOut, checkSession, onAuthChange } from '@/services/auth'
import {
  getEmailAccount, saveEmailAccount, clearEmailAccount,
  testEmailConnection, EMAIL_PROVIDERS,
  type EmailAccount,
} from '@/services/emailService'

export default function SettingsPage() {
  const navigate = useNavigate()
  const {
    displayName, theme, briefingTime, reminderHours,
    isSaving, lastSavedAt, lastCloudSyncAt,
    currentUserId, authEmail,
    updateField, saveSettings, loadFromCloud, resetToDefault,
    setCurrentUser,
  } = useSettingsStore()

  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(!!authEmail)

  const [syncStatus, setSyncStatus] = useState<'connected' | 'offline' | 'checking'>('checking')
  const [saveResult, setSaveResult] = useState<{ message: string; type: 'success' | 'warning' | 'error' } | null>(null)
  const [cloudLoading, setCloudLoading] = useState(false)
  const [timeSyncing, setTimeSyncing] = useState(false)
  const [lastTimeSync, setLastTimeSync] = useState<number>(getLastSyncTime())

  // 自动更新状态
  const [updateInfo, setUpdateInfo] = useState<{
    currentVersion: string
    latestVersion: string | null
    checking: boolean
    downloading: boolean
    downloadProgress: number
    available: boolean
    error: string | null
  }>({
    currentVersion: APP_CONFIG.version,
    latestVersion: null,
    checking: false,
    downloading: false,
    downloadProgress: 0,
    available: false,
    error: null,
  })

  // 监听更新状态变化（仅 Electron 环境）
  useEffect(() => {
    if (!window.electronAPI?.onUpdateStatusChange) return

    const unsubscribe = window.electronAPI.onUpdateStatusChange((status: any) => {
      setUpdateInfo({
        currentVersion: status.currentVersion || APP_CONFIG.version,
        latestVersion: status.latestVersion,
        checking: status.checking,
        downloading: status.downloading,
        downloadProgress: status.downloadProgress,
        available: status.available,
        error: status.error,
      })
    })

    // 获取初始状态
    window.electronAPI.getUpdateStatus?.().then((status: any) => {
      if (status) {
        setUpdateInfo({
          currentVersion: status.currentVersion || APP_CONFIG.version,
          latestVersion: status.latestVersion,
          checking: status.checking,
          downloading: status.downloading,
          downloadProgress: status.downloadProgress,
          available: status.available,
          error: status.error,
        })
      }
    })

    return unsubscribe
  }, [])

  // 初始化认证状态
  useEffect(() => {
    checkSession().then((session) => {
      if (session) {
        setIsLoggedIn(session.isLoggedIn)
        setCurrentUser(session.userId, session.email || null)
        if (session.displayName) {
          updateField('displayName', session.displayName)
        }
      }
    })
    const unsubscribe = onAuthChange((userId, loggedIn, email, displayName) => {
      setIsLoggedIn(loggedIn)
      setCurrentUser(userId, email || null)
      if (displayName) {
        updateField('displayName', displayName)
      }
    })
    return unsubscribe
  }, [setCurrentUser, updateField])

  // 初始化：检测连接 + 尝试从云端加载
  useEffect(() => {
    const init = async () => {
      const status = getSupabaseStatus()
      if (!status.tested) {
        setSyncStatus('checking')
        const connected = await testSupabaseConnection()
        setSyncStatus(connected ? 'connected' : 'offline')
        // 连接成功时尝试从云端加载设置
        if (connected) {
          setCloudLoading(true)
          await loadFromCloud()
          setCloudLoading(false)
        }
      } else {
        setSyncStatus(status.connected ? 'connected' : 'offline')
        if (status.connected) {
          setCloudLoading(true)
          await loadFromCloud()
          setCloudLoading(false)
        }
      }
    }
    init()
  }, [loadFromCloud])

  // 监听时间同步状态变化（包括 App 启动时的自动同步）
  useEffect(() => {
    const unsubscribe = onTimeSync((status) => {
      if (status === 'synced' || status === 'error') {
        setLastTimeSync(getLastSyncTime())
      }
    })
    return unsubscribe
  }, [])

  /** 云端同步：检测连接 + 拉取云端数据 */
  const handleCloudSync = async () => {
    setSyncStatus('checking')
    resetSupabaseStatus()
    const connected = await testSupabaseConnection()
    setSyncStatus(connected ? 'connected' : 'offline')
    if (connected) {
      setCloudLoading(true)
      const success = await loadFromCloud()
      setCloudLoading(false)
      setSaveResult({
        message: success ? '已从云端同步最新设置' : '云端暂无保存的设置',
        type: success ? 'success' : 'warning',
      })
    } else {
      setSaveResult({
        message: '云端连接失败，请检查网络',
        type: 'error',
      })
    }
    setTimeout(() => setSaveResult(null), 3000)
  }

  /** 保存设置 */
  const handleSave = async () => {
    const result = await saveSettings()
    setSaveResult({
      message: result.message,
      type: result.cloudSynced ? 'success' : (result.success ? 'warning' : 'error'),
    })
    // 3秒后自动清除提示
    setTimeout(() => setSaveResult(null), 3000)
  }

  /** 手动同步网络时间 */
  const handleTimeSync = async () => {
    setTimeSyncing(true)
    const result = await manualSyncTime()
    setSaveResult({
      message: result.message,
      type: result.success ? 'success' : 'error',
    })
    setLastTimeSync(getLastSyncTime())
    setTimeout(() => setSaveResult(null), 3000)
    setTimeSyncing(false)
  }

  /** 同步系统时间（仅 Electron 环境） */
  const handleSystemTimeSync = async () => {
    setTimeSyncing(true)
    const success = await syncSystemTime()
    setSaveResult({
      message: success ? '系统时间已同步' : '系统时间同步失败（可能需要管理员权限）',
      type: success ? 'success' : 'error',
    })
    setTimeout(() => setSaveResult(null), 3000)
    setTimeSyncing(false)
  }

  /** 检查更新 */
  const handleCheckUpdate = async () => {
    if (!window.electronAPI?.checkForUpdates) {
      setSaveResult({ message: '当前环境不支持自动更新', type: 'warning' })
      setTimeout(() => setSaveResult(null), 3000)
      return
    }
    await window.electronAPI.checkForUpdates()
  }

  /** 下载更新 */
  const handleDownloadUpdate = async () => {
    if (!window.electronAPI?.downloadUpdate) return
    await window.electronAPI.downloadUpdate()
  }

  /** 安装并重启 */
  const handleInstallUpdate = async () => {
    if (!window.electronAPI?.installAndRestart) return
    await window.electronAPI.installAndRestart()
  }

  const [dataManagementOpen, setDataManagementOpen] = useState(false)

  // ====== 邮箱集成状态 ======
  const [emailProvider, setEmailProvider] = useState<string>('qq')
  const [emailAddress, setEmailAddress] = useState('')
  const [emailAuthCode, setEmailAuthCode] = useState('')
  const [emailImapHost, setEmailImapHost] = useState('')
  const [emailImapPort, setEmailImapPort] = useState(993)
  const [emailTesting, setEmailTesting] = useState(false)
  const [emailTestResult, setEmailTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [boundEmail, setBoundEmail] = useState<string | null>(null)

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    message: string
    onConfirm: () => void
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  })

  const openConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm })
  }

  const closeConfirm = () => {
    setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
  }

  // ====== 邮箱集成 ======
  useEffect(() => {
    const account = getEmailAccount()
    if (account) {
      setBoundEmail(account.email)
    }
  }, [])

  const handleEmailProviderChange = (provider: string) => {
    setEmailProvider(provider)
    const config = EMAIL_PROVIDERS[provider]
    if (config && provider !== 'custom') {
      setEmailImapHost(config.host)
      setEmailImapPort(config.port)
    }
  }

  const handleTestEmail = async () => {
    if (!emailAddress || !emailAuthCode) {
      setEmailTestResult({ success: false, message: '请填写邮箱地址和授权码' })
      return
    }
    setEmailTesting(true)
    setEmailTestResult(null)
    const account: EmailAccount = {
      email: emailAddress,
      provider: emailProvider as EmailAccount['provider'],
      imap_host: emailImapHost || EMAIL_PROVIDERS[emailProvider]?.host || '',
      imap_port: emailImapPort || EMAIL_PROVIDERS[emailProvider]?.port || 993,
      auth_code: emailAuthCode,
    }
    const result = await testEmailConnection(account)
    setEmailTestResult(result)
    setEmailTesting(false)
  }

  const handleSaveEmail = () => {
    if (!emailAddress || !emailAuthCode) {
      setEmailTestResult({ success: false, message: '请填写邮箱地址和授权码' })
      return
    }
    const account: EmailAccount = {
      email: emailAddress,
      provider: emailProvider as EmailAccount['provider'],
      imap_host: emailImapHost || EMAIL_PROVIDERS[emailProvider]?.host || '',
      imap_port: emailImapPort || EMAIL_PROVIDERS[emailProvider]?.port || 993,
      auth_code: emailAuthCode,
    }
    saveEmailAccount(account)
    setBoundEmail(emailAddress)
    setSaveResult({ message: '邮箱绑定成功', type: 'success' })
    setTimeout(() => setSaveResult(null), 3000)
  }

  const handleUnbindEmail = () => {
    openConfirm(
      '解除邮箱绑定',
      '确定要解除邮箱绑定吗？解除后将无法自动提取邮件日程。',
      () => {
        clearEmailAccount()
        setBoundEmail(null)
        setEmailAddress('')
        setEmailAuthCode('')
        setEmailTestResult(null)
        closeConfirm()
      }
    )
  }

  const handleClearTasks = () => {
    openConfirm(
      '清除所有日程',
      '确定要清除所有日程吗？此操作不可撤销。',
      () => {
        useTaskStore.setState({ tasks: [] })
        closeConfirm()
      }
    )
  }

  const handleClearChat = () => {
    openConfirm(
      '清除所有对话',
      '确定要清除所有对话记录吗？此操作不可撤销。',
      () => {
        useChatStore.getState().clearMessages()
        closeConfirm()
      }
    )
  }

  const handleResetAchievements = () => {
    openConfirm(
      '重置成就',
      '确定要重置所有成就进度吗？此操作不可撤销。',
      () => {
        useAchievementStore.getState().resetAchievements()
        closeConfirm()
      }
    )
  }

  const handleResetSettings = () => {
    openConfirm(
      '恢复默认设置',
      '确定要将所有设置恢复为默认值吗？保存后生效。',
      () => {
        resetToDefault()
        closeConfirm()
      }
    )
  }

  /** 登出 */
  const handleLogout = async () => {
    openConfirm(
      '退出登录',
      '退出登录后将切换到匿名模式，你的数据仍会保留在本地。确定要退出吗？',
      async () => {
        closeConfirm()
        const res = await signOut()
        setSaveResult({
          message: res.message,
          type: res.success ? 'success' : 'error',
        })
        setTimeout(() => setSaveResult(null), 3000)
      }
    )
  }

  /** 格式化时间戳 */
  const formatTime = (iso: string | null) => {
    if (!iso) return '从未'
    const d = new Date(iso)
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }

  return (
    <div className="flex flex-col h-full bg-jarvis-bg overflow-y-auto">
      {/* 顶部标题栏 + 返回按钮 */}
      <div className="px-4 pt-4 pb-3 flex items-center gap-3">
        <button
          onClick={() => navigate('/')}
          className="liquid-glass-btn w-8 h-8 rounded-lg flex items-center justify-center text-jarvis-text-secondary hover:text-jarvis-primary-light transition-colors flex-shrink-0"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="flex-1">
          <h1 className="text-lg font-semibold text-jarvis-text">设置</h1>
        </div>
        <span className="text-xs text-jarvis-text-tertiary liquid-glass-badge px-2 py-0.5">
          v{APP_CONFIG.version}
        </span>
      </div>

      <div className="px-4 pb-6 space-y-5">
        {/* 保存结果提示 */}
        {saveResult && (
          <div className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg text-xs animate-in fade-in slide-in-from-top-2 duration-300',
            saveResult.type === 'success' && 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20',
            saveResult.type === 'warning' && 'bg-amber-500/10 text-amber-300 border border-amber-500/20',
            saveResult.type === 'error' && 'bg-red-500/10 text-red-300 border border-red-500/20'
          )}>
            {saveResult.type === 'success' && <CheckCircle2 size={14} className="flex-shrink-0" />}
            {saveResult.type === 'warning' && <AlertCircle size={14} className="flex-shrink-0" />}
            {saveResult.type === 'error' && <AlertCircle size={14} className="flex-shrink-0" />}
            <span className="flex-1">{saveResult.message}</span>
          </div>
        )}

        {/* 未登录警告提示 */}
        {!isLoggedIn && (
          <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <ShieldAlert size={14} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-xs text-amber-300 font-medium">未登录状态</div>
              <div className="text-[11px] text-amber-300/70 leading-relaxed mt-0.5">
                当前为匿名模式，数据仅保存在本地浏览器中。清除缓存或更换设备时数据可能丢失，建议登录账号以同步到云端。
              </div>
            </div>
          </div>
        )}

        {/* 用户资料区块 */}
        <section className="liquid-glass-card p-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-jarvis-gradient flex items-center justify-center shadow-jarvis-glow">
              <User size={24} className="text-white" />
            </div>
            <div className="flex-1 space-y-2">
              <div>
                <label className="text-[12px] text-jarvis-text-secondary block mb-1">显示名</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => updateField('displayName', e.target.value)}
                  className={cn(
                    'liquid-glass-input w-full rounded-lg px-3 py-2 text-sm text-jarvis-text',
                    'transition-colors'
                  )}
                />
              </div>
              <div>
                <label className="text-[12px] text-jarvis-text-secondary block mb-1">邮箱</label>
                {isLoggedIn && authEmail ? (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-jarvis-primary-light py-2">{authEmail}</span>
                    <button
                      onClick={handleLogout}
                      className="liquid-glass-btn rounded-lg text-xs font-medium text-jarvis-text-tertiary hover:text-jarvis-danger flex items-center gap-1 px-2 py-1.5 transition-colors"
                    >
                      <LogOut size={11} />
                      退出
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-jarvis-text-tertiary py-2">未登录</span>
                    <button
                      onClick={() => setAuthModalOpen(true)}
                      className="liquid-glass-btn rounded-lg text-xs font-medium text-jarvis-primary-light hover:text-jarvis-text flex items-center gap-1 px-2 py-1.5 transition-colors"
                    >
                      <LogIn size={11} />
                      登录
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="glow-divider" />

        {/* 云同步状态 */}
        <section>
          <h2 className="text-[12px] text-jarvis-text-secondary uppercase tracking-wider mb-3 px-1">
            云端同步
          </h2>
          <div className="liquid-glass-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={cn(
                  'w-8 h-8 rounded-lg flex items-center justify-center',
                  syncStatus === 'connected' && 'bg-emerald-500/10',
                  syncStatus === 'offline' && 'bg-amber-500/10',
                  syncStatus === 'checking' && 'bg-jarvis-bg-tertiary'
                )}>
                  {syncStatus === 'connected' && <Cloud size={16} className="text-emerald-400" />}
                  {syncStatus === 'offline' && <CloudOff size={16} className="text-amber-400" />}
                  {syncStatus === 'checking' && <RefreshCw size={16} className="text-jarvis-text-muted animate-spin" />}
                </div>
                <div>
                  <div className="text-sm text-jarvis-text">
                    {syncStatus === 'connected' && '已连接云端'}
                    {syncStatus === 'offline' && '离线模式'}
                    {syncStatus === 'checking' && '检测中...'}
                  </div>
                  <div className="text-[11px] text-jarvis-text-tertiary">
                    {syncStatus === 'connected' && lastCloudSyncAt && `上次同步: ${formatTime(lastCloudSyncAt)}`}
                    {syncStatus === 'connected' && !lastCloudSyncAt && lastSavedAt && `上次保存: ${formatTime(lastSavedAt)}（本地）`}
                    {syncStatus === 'connected' && !lastCloudSyncAt && !lastSavedAt && '尚未同步'}
                    {syncStatus === 'offline' && '数据仅保存在本地浏览器中'}
                    {syncStatus === 'checking' && '正在检测云端连接状态'}
                  </div>
                </div>
              </div>
              <button
                onClick={handleCloudSync}
                disabled={syncStatus === 'checking' || cloudLoading}
                className={cn(
                  'liquid-glass-btn rounded-lg text-xs font-medium transition-colors',
                  'text-jarvis-text-secondary hover:text-jarvis-text flex items-center gap-1',
                  'disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5'
                )}
              >
                {syncStatus === 'checking' || cloudLoading ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                同步
              </button>
            </div>
          </div>
        </section>

        <div className="glow-divider" />

        {/* 时间同步区块 */}
        <section>
          <h2 className="text-[12px] text-jarvis-text-secondary uppercase tracking-wider mb-3 px-1">
            时间同步
          </h2>
          <div className="liquid-glass-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-jarvis-bg-tertiary flex items-center justify-center">
                  <Clock size={16} className="text-jarvis-primary-light" />
                </div>
                <div>
                  <div className="text-sm text-jarvis-text">网络时间校准</div>
                  <div className="text-[11px] text-jarvis-text-tertiary">
                    {lastTimeSync > 0
                      ? `上次同步: ${new Date(lastTimeSync).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`
                      : '尚未同步'}
                  </div>
                </div>
              </div>
              <button
                onClick={handleTimeSync}
                disabled={timeSyncing}
                className={cn(
                  'liquid-glass-btn rounded-lg text-xs font-medium transition-colors',
                  'text-jarvis-text-secondary hover:text-jarvis-text flex items-center gap-1',
                  'disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5'
                )}
              >
                {timeSyncing ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                同步
              </button>
            </div>
            {isElectronEnv() && (
              <button
                onClick={handleSystemTimeSync}
                disabled={timeSyncing}
                className={cn(
                  'w-full mt-2.5 flex items-center justify-between px-3 py-2 rounded-lg',
                  'text-[11px] text-jarvis-text-tertiary hover:text-jarvis-text-secondary transition-colors',
                  'liquid-glass-btn border-white/5'
                )}
              >
                <span>同步到系统时间（需要管理员权限）</span>
                <ChevronRight size={12} className="opacity-50" />
              </button>
            )}
          </div>
        </section>

        <div className="glow-divider" />

        {/* 邮箱集成区块 */}
        <section>
          <h2 className="text-[12px] text-jarvis-text-secondary uppercase tracking-wider mb-3 px-1">
            邮箱集成
          </h2>
          <div className="liquid-glass-card p-4">
            {boundEmail ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <Mail size={16} className="text-emerald-400" />
                  </div>
                  <div>
                    <div className="text-sm text-jarvis-text">{boundEmail}</div>
                    <div className="text-[11px] text-jarvis-text-tertiary">已绑定，可自动提取邮件日程</div>
                  </div>
                </div>
                <button
                  onClick={handleUnbindEmail}
                  className="liquid-glass-btn rounded-lg text-xs font-medium text-jarvis-danger hover:text-red-400 flex items-center gap-1 px-3 py-1.5 transition-colors"
                >
                  解除绑定
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* 邮箱服务商 */}
                <div>
                  <label className="text-[12px] text-jarvis-text-secondary block mb-1">邮箱服务商</label>
                  <div className="flex gap-1.5">
                    {Object.entries(EMAIL_PROVIDERS).map(([key, config]) => (
                      <button
                        key={key}
                        onClick={() => handleEmailProviderChange(key)}
                        className={cn(
                          'flex-1 py-2 rounded-lg text-xs transition-all',
                          emailProvider === key
                            ? 'bg-jarvis-gradient text-white shadow-[0_2px_8px_rgba(59,130,246,0.3)]'
                            : 'liquid-glass-input text-jarvis-text-secondary hover:text-jarvis-text'
                        )}
                      >
                        {config.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 邮箱地址 */}
                <div>
                  <label className="text-[12px] text-jarvis-text-secondary block mb-1">邮箱地址</label>
                  <input
                    type="email"
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    placeholder="your@email.com"
                    className="liquid-glass-input w-full rounded-lg px-3 py-2 text-sm text-jarvis-text"
                  />
                </div>

                {/* 授权码 */}
                <div>
                  <label className="text-[12px] text-jarvis-text-secondary block mb-1">授权码</label>
                  <input
                    type="password"
                    value={emailAuthCode}
                    onChange={(e) => setEmailAuthCode(e.target.value)}
                    placeholder="邮箱设置中获取的 IMAP 授权码"
                    className="liquid-glass-input w-full rounded-lg px-3 py-2 text-sm text-jarvis-text"
                  />
                </div>

                {/* 自定义 IMAP 设置 */}
                {emailProvider === 'custom' && (
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className="text-[12px] text-jarvis-text-secondary block mb-1">IMAP 服务器</label>
                      <input
                        type="text"
                        value={emailImapHost}
                        onChange={(e) => setEmailImapHost(e.target.value)}
                        placeholder="imap.example.com"
                        className="liquid-glass-input w-full rounded-lg px-3 py-2 text-sm text-jarvis-text"
                      />
                    </div>
                    <div className="w-20">
                      <label className="text-[12px] text-jarvis-text-secondary block mb-1">端口</label>
                      <input
                        type="number"
                        value={emailImapPort}
                        onChange={(e) => setEmailImapPort(Number(e.target.value))}
                        className="liquid-glass-input w-full rounded-lg px-3 py-2 text-sm text-jarvis-text text-center"
                      />
                    </div>
                  </div>
                )}

                {/* 测试结果 */}
                {emailTestResult && (
                  <div className={cn(
                    'flex items-center gap-2 px-3 py-2 rounded-lg text-xs',
                    emailTestResult.success
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                      : 'bg-red-500/10 text-red-300 border border-red-500/20'
                  )}>
                    {emailTestResult.success ? <CheckCircle2 size={14} className="flex-shrink-0" /> : <AlertCircle size={14} className="flex-shrink-0" />}
                    <span>{emailTestResult.message}</span>
                  </div>
                )}

                {/* 按钮 */}
                <div className="flex gap-2">
                  <button
                    onClick={handleTestEmail}
                    disabled={emailTesting}
                    className={cn(
                      'flex-1 liquid-glass-btn rounded-lg text-xs font-medium',
                      'text-jarvis-text-secondary hover:text-jarvis-text flex items-center justify-center gap-1.5 py-2.5',
                      'disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
                    )}
                  >
                    {emailTesting ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                    测试连接
                  </button>
                  <button
                    onClick={handleSaveEmail}
                    className={cn(
                      'flex-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 py-2.5',
                      'bg-jarvis-gradient text-white shadow-[0_2px_8px_rgba(59,130,246,0.3)]',
                      'hover:shadow-[0_4px_12px_rgba(59,130,246,0.4)] active:scale-[0.98] transition-all'
                    )}
                  >
                    <Save size={12} />
                    保存绑定
                  </button>
                </div>

                {/* 提示 */}
                <div className="text-[10px] text-jarvis-text-tertiary leading-relaxed">
                  授权码不是邮箱登录密码，需在邮箱设置中开启 IMAP 服务并生成授权码。授权码仅保存在本地，不上传云端。
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="glow-divider" />

        {/* 偏好设置区块 */}
        <section>
          <h2 className="text-[12px] text-jarvis-text-secondary uppercase tracking-wider mb-3 px-1">
            偏好设置
          </h2>
          <div className="liquid-glass-card p-4 space-y-4">
            {/* 主题切换 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-jarvis-bg-tertiary flex items-center justify-center">
                  <Moon size={16} className="text-jarvis-primary-light" />
                </div>
                <div>
                  <div className="text-sm text-jarvis-text">主题</div>
                  <div className="text-[11px] text-jarvis-text-tertiary">切换暗色 / 亮色模式</div>
                </div>
              </div>
              <div className="flex bg-jarvis-bg-tertiary/40 liquid-glass-input rounded-lg p-0.5">
                <button
                  onClick={() => updateField('theme', 'dark')}
                  className={cn(
                    'flex items-center gap-1 px-3 py-1.5 rounded-md text-xs transition-all',
                    theme === 'dark'
                      ? 'bg-jarvis-gradient text-white shadow-[0_2px_8px_rgba(59,130,246,0.3)]'
                      : 'text-jarvis-text-tertiary hover:text-jarvis-text-secondary'
                  )}
                >
                  <Moon size={12} />
                  暗色
                </button>
                <button
                  onClick={() => updateField('theme', 'light')}
                  className={cn(
                    'flex items-center gap-1 px-3 py-1.5 rounded-md text-xs transition-all',
                    theme === 'light'
                      ? 'bg-jarvis-gradient text-white shadow-[0_2px_8px_rgba(59,130,246,0.3)]'
                      : 'text-jarvis-text-tertiary hover:text-jarvis-text-secondary'
                  )}
                >
                  <Sun size={12} />
                  亮色
                </button>
              </div>
            </div>

            {/* 每日简报时间 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-jarvis-bg-tertiary flex items-center justify-center">
                  <Clock size={16} className="text-jarvis-accent-light" />
                </div>
                <div>
                  <div className="text-sm text-jarvis-text">每日简报时间</div>
                  <div className="text-[11px] text-jarvis-text-tertiary">每日日程摘要推送时间</div>
                </div>
              </div>
              <input
                type="time"
                value={briefingTime}
                onChange={(e) => updateField('briefingTime', e.target.value)}
                className={cn(
                  'liquid-glass-input rounded-lg px-3 py-1.5 text-sm text-jarvis-text',
                  'transition-colors'
                )}
              />
            </div>

            {/* 提醒提前时间 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-jarvis-bg-tertiary flex items-center justify-center">
                  <Bell size={16} className="text-jarvis-warning" />
                </div>
                <div>
                  <div className="text-sm text-jarvis-text">提醒提前时间</div>
                  <div className="text-[11px] text-jarvis-text-tertiary">日程截止前多久提醒</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={reminderHours}
                  onChange={(e) => updateField('reminderHours', Number(e.target.value))}
                  className={cn(
                    'liquid-glass-input w-16 rounded-lg px-3 py-1.5 text-sm text-jarvis-text text-center',
                    'transition-colors'
                  )}
                />
                <span className="text-xs text-jarvis-text-secondary">小时</span>
              </div>
            </div>
          </div>
        </section>

        {/* 保存按钮 */}
        <button
          onClick={handleSave}
          disabled={isSaving}
          className={cn(
            'w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all',
            'bg-jarvis-gradient text-white shadow-[0_2px_12px_rgba(59,130,246,0.3)]',
            'hover:shadow-[0_4px_16px_rgba(59,130,246,0.4)] active:scale-[0.98]',
            'disabled:opacity-60 disabled:cursor-not-allowed'
          )}
        >
          {isSaving ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              保存中...
            </>
          ) : (
            <>
              <Save size={16} />
              保存设置
            </>
          )}
        </button>

        {/* 上次保存时间 */}
        <div className="text-center text-[10px] text-jarvis-text-muted">
          上次保存: {formatTime(lastSavedAt)}
          {lastCloudSyncAt && ` · 云端同步: ${formatTime(lastCloudSyncAt)}`}
        </div>

        <div className="glow-divider" />

        {/* 数据管理区块（可折叠） */}
        <section>
          {/* 标题栏 - 点击展开/收起 */}
          <button
            onClick={() => setDataManagementOpen(!dataManagementOpen)}
            className={cn(
              'w-full liquid-glass-card px-4 py-3.5 flex items-center justify-between',
              'transition-all duration-200 hover:bg-white/[0.03] active:scale-[0.99]',
              dataManagementOpen && 'rounded-b-none'
            )}
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-jarvis-bg-tertiary flex items-center justify-center">
                <Database size={16} className="text-jarvis-primary-light" />
              </div>
              <div className="text-left">
                <div className="text-sm text-jarvis-text font-medium">数据管理</div>
                <div className="text-[11px] text-jarvis-text-tertiary">清除数据、重置设置</div>
              </div>
            </div>
            <ChevronRight
              size={18}
              className={cn(
                'text-jarvis-text-tertiary transition-transform duration-300 ease-out',
                dataManagementOpen && 'rotate-90'
              )}
            />
          </button>

          {/* 展开内容 */}
          <div
            className={cn(
              'overflow-hidden transition-all duration-300 ease-out',
              dataManagementOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'
            )}
          >
            <div className={cn(
              'liquid-glass-card border-t border-white/5 rounded-t-none p-4 space-y-3',
            )}>
              <button
                onClick={handleClearTasks}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-jarvis-danger/30',
                  'text-sm text-jarvis-danger hover:bg-jarvis-danger/10 transition-colors'
                )}
              >
                <div className="flex items-center gap-2">
                  <Trash2 size={14} />
                  <span>清除所有日程</span>
                </div>
                <ChevronRight size={14} className="opacity-50" />
              </button>

              <button
                onClick={handleClearChat}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-jarvis-danger/30',
                  'text-sm text-jarvis-danger hover:bg-jarvis-danger/10 transition-colors'
                )}
              >
                <div className="flex items-center gap-2">
                  <Trash2 size={14} />
                  <span>清除所有对话</span>
                </div>
                <ChevronRight size={14} className="opacity-50" />
              </button>

              <button
                onClick={handleResetAchievements}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-jarvis-danger/30',
                  'text-sm text-jarvis-danger hover:bg-jarvis-danger/10 transition-colors'
                )}
              >
                <div className="flex items-center gap-2">
                  <Award size={14} />
                  <span>重置成就</span>
                </div>
                <ChevronRight size={14} className="opacity-50" />
              </button>

              <button
                onClick={handleResetSettings}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-jarvis-border',
                  'text-sm text-jarvis-text-secondary hover:bg-jarvis-bg-tertiary transition-colors'
                )}
              >
                <div className="flex items-center gap-2">
                  <RefreshCw size={14} />
                  <span>恢复默认设置</span>
                </div>
                <ChevronRight size={14} className="opacity-50" />
              </button>
            </div>
          </div>
        </section>

        <div className="glow-divider" />

        {/* 应用更新区块 */}
        <section>
          <h2 className="text-[12px] text-jarvis-text-secondary uppercase tracking-wider mb-3 px-1">
            应用更新
          </h2>
          <div className="liquid-glass-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-jarvis-bg-tertiary flex items-center justify-center">
                  <ArrowUpCircle size={16} className="text-jarvis-primary-light" />
                </div>
                <div>
                  <div className="text-sm text-jarvis-text">
                    {updateInfo.available
                      ? `发现新版本 v${updateInfo.latestVersion}`
                      : updateInfo.checking
                        ? '正在检查更新...'
                        : updateInfo.error
                          ? '检查更新失败'
                          : '当前已是最新版本'}
                  </div>
                  <div className="text-[11px] text-jarvis-text-tertiary">
                    当前版本 v{updateInfo.currentVersion}
                    {updateInfo.error && ` · ${updateInfo.error.slice(0, 30)}`}
                  </div>
                </div>
              </div>
              {updateInfo.downloading ? (
                <div className="text-[10px] text-jarvis-primary-light font-medium min-w-[48px] text-right">
                  {Math.round(updateInfo.downloadProgress)}%
                </div>
              ) : updateInfo.available && updateInfo.downloadProgress >= 100 ? (
                <button
                  onClick={handleInstallUpdate}
                  className="liquid-glass-btn rounded-lg text-xs font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1 px-3 py-1.5"
                >
                  安装
                </button>
              ) : updateInfo.available ? (
                <button
                  onClick={handleDownloadUpdate}
                  className="liquid-glass-btn rounded-lg text-xs font-medium text-jarvis-primary-light hover:text-jarvis-text flex items-center gap-1 px-3 py-1.5"
                >
                  <Download size={11} />
                  下载
                </button>
              ) : (
                <button
                  onClick={handleCheckUpdate}
                  disabled={updateInfo.checking}
                  className="liquid-glass-btn rounded-lg text-xs font-medium text-jarvis-text-secondary hover:text-jarvis-text disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 px-3 py-1.5"
                >
                  {updateInfo.checking ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : (
                    <RefreshCw size={11} />
                  )}
                  检查
                </button>
              )}
            </div>

            {/* 下载进度条 */}
            {updateInfo.downloading && (
              <div className="mt-3 h-1 bg-jarvis-bg-tertiary rounded-full overflow-hidden">
                <div
                  className="h-full bg-jarvis-primary rounded-full transition-all duration-300"
                  style={{ width: `${updateInfo.downloadProgress}%` }}
                />
              </div>
            )}
          </div>
        </section>

        <div className="glow-divider" />

        {/* 关于区块 */}
        <section>
          <h2 className="text-[12px] text-jarvis-text-secondary uppercase tracking-wider mb-3 px-1">
            关于
          </h2>
          <div className="liquid-glass-card p-4 text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-jarvis-gradient mx-auto flex items-center justify-center shadow-jarvis-glow">
              <Info size={22} className="text-white" />
            </div>
            <h3 className="text-base font-semibold text-jarvis-text">
              {APP_CONFIG.appName} - 智能日程管家
            </h3>
            <p className="text-xs text-jarvis-text-tertiary">版本 {APP_CONFIG.version}</p>
            <p className="text-sm text-jarvis-text-secondary leading-relaxed pt-1">
              你的智能日程助理，帮你规划日程、管理时间、追踪成就。
            </p>
            <p className="text-xs text-jarvis-primary-light font-medium pt-2">
              贾维斯由你驱动
            </p>
          </div>
        </section>
      </div>

      {/* 确认弹窗 */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={closeConfirm}
      />

      {/* 登录/注册弹窗 */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  )
}
