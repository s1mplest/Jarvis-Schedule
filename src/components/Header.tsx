import { Settings, Bot } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export function Header({ title = '贾维斯', subtitle = '在线' }: { title?: string; subtitle?: string }) {
  const navigate = useNavigate()

  return (
    <header className="liquid-glass glass-edge-bottom flex items-center justify-between px-4 py-3 z-10 flex-shrink-0">
      <div className="flex items-center gap-2.5 relative z-10">
        <div className="w-9 h-9 rounded-full bg-jarvis-gradient flex items-center justify-center animate-breathe">
          <Bot size={18} className="text-white" />
        </div>
        <div>
          <h1 className="text-sm font-semibold text-jarvis-text tracking-wide">{title}</h1>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-jarvis-success animate-pulse" />
            <span className="text-[10px] text-jarvis-text-secondary">{subtitle}</span>
          </div>
        </div>
      </div>
      <button
        onClick={() => navigate('/settings')}
        className="liquid-glass-btn w-8 h-8 rounded-lg flex items-center justify-center text-jarvis-text-secondary hover:text-jarvis-primary-light transition-colors relative z-10"
      >
        <Settings size={16} />
      </button>
    </header>
  )
}
