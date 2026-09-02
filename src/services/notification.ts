/**
 * 系统通知服务 - 使用 Electron 原生通知或 Notification API 显示桌面通知
 * 同时播放对应类型的提示音
 */
import { playMessageSound, playTaskSound, playSuccessSound, playErrorSound } from './sound'

export type NotificationType = 'message' | 'task' | 'success' | 'error' | 'reminder'

/** 检测是否在 Electron 环境中 */
function isElectron(): boolean {
  return typeof window !== 'undefined' && !!(window as any).electronAPI?.isElectron
}

/** 请求通知权限（应在用户交互后调用） */
export async function requestNotificationPermission(): Promise<boolean> {
  // Electron 环境下原生通知不需要浏览器权限
  if (isElectron()) return true
  if (!('Notification' in window)) {
    return false
  }
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  try {
    const result = await Notification.requestPermission()
    return result === 'granted'
  } catch {
    return false
  }
}

/** 检查通知权限是否已授予 */
export function hasNotificationPermission(): boolean {
  if (isElectron()) return true
  return 'Notification' in window && Notification.permission === 'granted'
}

/**
 * 显示系统桌面通知并播放提示音
 * 优先使用 Electron 主进程原生通知（Windows 弹窗更可靠），
 * 回退到浏览器 Notification API。
 * 
 * @param title 通知标题
 * @param body 通知内容
 * @param type 通知类型（决定提示音）
 * @param options 额外的 NotificationOptions
 */
export async function showNotification(
  title: string,
  body: string,
  type: NotificationType = 'message',
  options?: NotificationOptions
): Promise<void> {
  // 播放提示音
  switch (type) {
    case 'task':
      playTaskSound()
      break
    case 'success':
      playSuccessSound()
      break
    case 'error':
      playErrorSound()
      break
    case 'reminder':
    case 'message':
    default:
      playMessageSound()
      break
  }

  // 优先使用 Electron 原生通知（Windows 桌面弹窗）
  if (isElectron()) {
    try {
      const result = await (window as any).electronAPI.showNativeNotification(title, body)
      if (result?.success) return
      // 原生通知失败，回退到浏览器 Notification
    } catch {
      // IPC 调用失败，回退到浏览器 Notification
    }
  }

  // 回退：使用浏览器 Notification API
  if (!('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  try {
    const notification = new Notification(title, {
      body,
      icon: './logo-j.jpg',
      badge: './logo-j.jpg',
      silent: true, // 已通过 Web Audio 播放提示音，关闭系统默认声音
      ...options,
    })

    // 5秒后自动关闭
    setTimeout(() => {
      try { notification.close() } catch { /* ignore */ }
    }, 5000)

    // 点击通知聚焦窗口
    notification.onclick = () => {
      try {
        window.focus()
        notification.close()
      } catch { /* ignore */ }
    }
  } catch {
    // 通知创建失败，静默处理（提示音已播放）
  }
}

/**
 * 显示日程提醒通知
 * @param taskTitle 日程标题
 * @param dueDate 截止时间
 */
export function showTaskReminder(taskTitle: string, dueDate?: string): void {
  const body = dueDate
    ? `日程「${taskTitle}」即将到期：${new Date(dueDate).toLocaleString('zh-CN')}`
    : `日程「${taskTitle}」即将到期`
  showNotification('贾维斯 · 日程提醒', body, 'reminder')
}

/**
 * 显示日程创建成功通知
 */
export function showTaskCreated(taskTitle: string): void {
  showNotification('贾维斯 · 日程已创建', `已记录日程：${taskTitle}`, 'task')
}
