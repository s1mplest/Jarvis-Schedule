import { cn } from '@/lib/utils'
import { AlertTriangle, X } from 'lucide-react'

interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = '确认',
  cancelText = '取消',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      {/* 遮罩层 */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* 弹窗内容 */}
      <div className="relative w-full max-w-sm liquid-glass-modal p-5" style={{ animation: 'fadeIn 0.2s ease-out' }}>
        {/* 关闭按钮 */}
        <button
          onClick={onCancel}
          className="absolute top-3 right-3 text-jarvis-text-tertiary hover:text-jarvis-text transition-colors"
        >
          <X size={18} />
        </button>

        {/* 图标与标题 */}
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-jarvis-danger/10 flex items-center justify-center">
            <AlertTriangle size={18} className="text-jarvis-danger" />
          </div>
          <h3 className="text-base font-semibold text-jarvis-text">{title}</h3>
        </div>

        {/* 提示信息 */}
        <p className="text-sm text-jarvis-text-secondary leading-relaxed mb-5">
          {message}
        </p>

        {/* 按钮组 */}
        <div className="flex gap-3 relative z-10">
          <button
            onClick={onCancel}
            className={cn(
              'flex-1 py-2.5 px-4 rounded-lg text-sm font-medium',
              'liquid-glass-btn text-jarvis-text-secondary',
              'hover:text-jarvis-text transition-colors'
            )}
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={cn(
              'flex-1 py-2.5 px-4 rounded-lg text-sm font-medium',
              'bg-gradient-to-br from-red-500 to-red-600 text-white shadow-[0_2px_12px_rgba(239,68,68,0.3)]',
              'hover:shadow-[0_4px_16px_rgba(239,68,68,0.4)] active:scale-[0.98] transition-all'
            )}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
