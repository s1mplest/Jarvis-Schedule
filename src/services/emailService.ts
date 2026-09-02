/**
 * 邮件服务：通过 Electron IPC 与主进程通信，读取和分析邮件
 */

export interface EmailAccount {
  email: string
  provider: 'qq' | '163' | 'outlook' | 'custom'
  imap_host: string
  imap_port: number
  auth_code: string
}

export interface EmailItem {
  id: string
  subject: string
  from: string
  date: string
  body: string
  snippet: string
  is_read: boolean
}

const STORAGE_KEY = 'jarvis-email-account'

/** 预设邮箱服务商配置 */
export const EMAIL_PROVIDERS: Record<string, { host: string; port: number; label: string }> = {
  qq: { host: 'imap.qq.com', port: 993, label: 'QQ邮箱' },
  '163': { host: 'imap.163.com', port: 993, label: '网易163邮箱' },
  outlook: { host: 'outlook.office365.com', port: 993, label: 'Outlook' },
  custom: { host: '', port: 993, label: '自定义' },
}

/** 保存邮箱账号配置到本地（授权码不存云端） */
export function saveEmailAccount(account: EmailAccount): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(account))
}

/** 读取已保存的邮箱账号配置 */
export function getEmailAccount(): EmailAccount | null {
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    if (!data) return null
    return JSON.parse(data)
  } catch {
    return null
  }
}

/** 清除邮箱账号配置 */
export function clearEmailAccount(): void {
  localStorage.removeItem(STORAGE_KEY)
}

/** 检查是否已绑定邮箱 */
export function hasEmailAccount(): boolean {
  return !!getEmailAccount()
}

/**
 * 通过 Electron IPC 测试邮箱连接
 */
export async function testEmailConnection(account: EmailAccount): Promise<{ success: boolean; message: string }> {
  if (!window.electronAPI?.testEmailConnect) {
    return { success: false, message: '当前环境不支持邮箱功能（仅桌面端可用）' }
  }
  try {
    const result = await window.electronAPI.testEmailConnect(account)
    return result
  } catch (err: any) {
    return { success: false, message: err.message || '连接失败' }
  }
}

/**
 * 通过 Electron IPC 获取最近邮件
 */
export async function fetchRecentEmails(count: number = 10): Promise<EmailItem[]> {
  const account = getEmailAccount()
  if (!account) return []
  if (!window.electronAPI?.fetchEmails) return []
  try {
    const result = await window.electronAPI.fetchEmails(account, count)
    return result || []
  } catch {
    return []
  }
}

/**
 * 通过 Electron IPC 获取未读邮件
 */
export async function fetchUnreadEmails(): Promise<EmailItem[]> {
  const account = getEmailAccount()
  if (!account) return []
  if (!window.electronAPI?.fetchUnreadEmails) return []
  try {
    const result = await window.electronAPI.fetchUnreadEmails(account)
    return result || []
  } catch {
    return []
  }
}
