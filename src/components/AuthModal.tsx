import { useState } from 'react'
import { X, User, Mail, Lock, Loader2, LogIn, UserPlus, CheckCircle2, AlertCircle, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { signIn, signUp } from '@/services/auth'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
}

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setResult(null)

    if (!email.trim() || !password.trim()) {
      setResult({ message: '请填写邮箱和密码', type: 'error' })
      return
    }

    if (password.length < 6) {
      setResult({ message: '密码至少需要6位', type: 'error' })
      return
    }

    if (mode === 'register' && !displayName.trim()) {
      setResult({ message: '请填写显示名', type: 'error' })
      return
    }

    setLoading(true)
    try {
      if (mode === 'login') {
        const res = await signIn(email.trim(), password)
        setResult({ message: res.message, type: res.success ? 'success' : 'error' })
        if (res.success) {
          setTimeout(() => onClose(), 1200)
        }
      } else {
        const res = await signUp(email.trim(), password, displayName.trim())
        setResult({ message: res.message, type: res.success ? 'success' : 'error' })
        if (res.success) {
          setTimeout(() => onClose(), 1200)
        }
      }
    } catch (err: any) {
      setResult({ message: err.message || '操作失败', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const switchMode = () => {
    setMode(mode === 'login' ? 'register' : 'login')
    setResult(null)
    setPassword('')
    setDisplayName('')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      {/* 遮罩层 */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* 弹窗内容 */}
      <div
        className="relative w-full max-w-sm liquid-glass-modal p-5"
        style={{ animation: 'fadeIn 0.2s ease-out' }}
      >
        {/* 关闭按钮 */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-jarvis-text-tertiary hover:text-jarvis-text transition-colors"
        >
          <X size={18} />
        </button>

        {/* 图标与标题 */}
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-jarvis-gradient flex items-center justify-center shadow-jarvis-glow">
            <User size={18} className="text-white" />
          </div>
          <h3 className="text-base font-semibold text-jarvis-text">
            {mode === 'login' ? '登录账号' : '注册账号'}
          </h3>
        </div>

        {/* 未登录风险提示 */}
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 mb-4">
          <ShieldAlert size={13} className="text-amber-400 flex-shrink-0 mt-0.5" />
          <span className="text-[11px] text-amber-300/80 leading-relaxed">
            未登录时数据仅保存在本地，清除缓存或更换设备可能导致数据丢失。登录后可同步到云端，安全无忧。
          </span>
        </div>

        {/* 结果提示 */}
        {result && (
          <div className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg text-xs mb-4',
            result.type === 'success' && 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20',
            result.type === 'error' && 'bg-red-500/10 text-red-300 border border-red-500/20'
          )}>
            {result.type === 'success' ? <CheckCircle2 size={14} className="flex-shrink-0" /> : <AlertCircle size={14} className="flex-shrink-0" />}
            <span>{result.message}</span>
          </div>
        )}

        {/* 表单 */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* 注册模式下的显示名 */}
          {mode === 'register' && (
            <div>
              <label className="text-[11px] text-jarvis-text-secondary mb-1 block">显示名</label>
              <div className="liquid-glass-input flex items-center gap-2 px-3 py-2 rounded-lg">
                <User size={14} className="text-jarvis-text-tertiary flex-shrink-0" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="输入你的昵称"
                  className="flex-1 bg-transparent border-none outline-none text-sm text-jarvis-text placeholder-jarvis-text-muted"
                />
              </div>
            </div>
          )}

          {/* 邮箱 */}
          <div>
            <label className="text-[11px] text-jarvis-text-secondary mb-1 block">邮箱</label>
            <div className="liquid-glass-input flex items-center gap-2 px-3 py-2 rounded-lg">
              <Mail size={14} className="text-jarvis-text-tertiary flex-shrink-0" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                className="flex-1 bg-transparent border-none outline-none text-sm text-jarvis-text placeholder-jarvis-text-muted"
              />
            </div>
          </div>

          {/* 密码 */}
          <div>
            <label className="text-[11px] text-jarvis-text-secondary mb-1 block">密码</label>
            <div className="liquid-glass-input flex items-center gap-2 px-3 py-2 rounded-lg">
              <Lock size={14} className="text-jarvis-text-tertiary flex-shrink-0" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少6位密码"
                className="flex-1 bg-transparent border-none outline-none text-sm text-jarvis-text placeholder-jarvis-text-muted"
              />
            </div>
          </div>

          {/* 提交按钮 */}
          <button
            type="submit"
            disabled={loading}
            className={cn(
              'w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all relative z-10',
              'bg-jarvis-gradient text-white shadow-[0_2px_12px_rgba(59,130,246,0.3)]',
              'hover:shadow-[0_4px_16px_rgba(59,130,246,0.4)] active:scale-[0.98]',
              'disabled:opacity-60 disabled:cursor-not-allowed'
            )}
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                {mode === 'login' ? '登录中...' : '注册中...'}
              </>
            ) : (
              <>
                {mode === 'login' ? <LogIn size={14} /> : <UserPlus size={14} />}
                {mode === 'login' ? '登录' : '注册'}
              </>
            )}
          </button>
        </form>

        {/* 切换登录/注册 */}
        <div className="mt-4 text-center">
          <button
            onClick={switchMode}
            className="text-[11px] text-jarvis-text-tertiary hover:text-jarvis-primary-light transition-colors"
          >
            {mode === 'login' ? '没有账号？点击注册' : '已有账号？点击登录'}
          </button>
        </div>
      </div>
    </div>
  )
}