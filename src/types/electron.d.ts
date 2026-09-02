interface UpdateStatus {
  currentVersion: string
  latestVersion: string | null
  checking: boolean
  downloading: boolean
  downloadProgress: number
  available: boolean
  error: string | null
  releaseNotes?: string | null
}

interface ElectronAPI {
  getSongUrl: (id: number, source?: string, name?: string, artist?: string) => Promise<string | null>
  searchSongs: (keywords: string, limit?: number) => Promise<{ source: string; songs: any[] } | null>
  syncSystemTime: () => Promise<boolean>
  windowMinimize: () => void
  windowMaximize: () => void
  windowClose: () => void
  speechToText: (audioDataBase64: string) => Promise<string | null>

  // 自动更新
  getAppVersion: () => Promise<string>
  getUpdateStatus: () => Promise<UpdateStatus>
  checkForUpdates: () => Promise<boolean>
  downloadUpdate: () => Promise<boolean>
  installAndRestart: () => Promise<boolean>
  onUpdateStatusChange: (callback: (status: UpdateStatus) => void) => () => void
  onShowUpdateDialog: (callback: (data: { version: string; releaseNotes: string | null }) => void) => () => void

  // 邮件功能
  testEmailConnect: (account: {
    email: string
    imap_host: string
    imap_port: number
    auth_code: string
  }) => Promise<{ success: boolean; message: string }>
  fetchEmails: (account: {
    email: string
    imap_host: string
    imap_port: number
    auth_code: string
  }, count?: number) => Promise<any[]>
  fetchUnreadEmails: (account: {
    email: string
    imap_host: string
    imap_port: number
    auth_code: string
  }) => Promise<any[]>

  // 环境检测
  isElectron: boolean
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
  }
}

export {}
