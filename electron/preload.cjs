const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  // 获取歌曲播放地址（支持多源，source 可选：'netease' | 'kuwo'）
  // name 和 artist 用于跨源搜索：当网易云无播放源时，通过歌名+歌手在酷我搜索
  getSongUrl: (id, source, name, artist) =>
    ipcRenderer.invoke('get-song-url', { id, source, name, artist }),

  // 搜索歌曲（多源：网易云 + 酷我）
  searchSongs: (keywords, limit) =>
    ipcRenderer.invoke('search-songs', { keywords, limit }),

  // 同步系统时间（通过主进程执行 Windows 时间同步命令）
  syncSystemTime: () => ipcRenderer.invoke('sync-system-time'),

  // 无边框窗口控制
  windowMinimize: () => ipcRenderer.send('window-minimize'),
  windowMaximize: () => ipcRenderer.send('window-maximize'),
  windowClose: () => ipcRenderer.send('window-close'),

  // 原生桌面通知（通过主进程显示 Windows 原生弹窗）
  showNativeNotification: (title, body) =>
    ipcRenderer.invoke('show-native-notification', { title, body }),

  // 语音识别：将 WAV 音频数据（base64）发送到主进程，通过 Windows SAPI 识别
  // 返回识别出的文本字符串，失败时返回 null
  speechToText: (audioDataBase64) =>
    ipcRenderer.invoke('speech-to-text', { audioData: audioDataBase64 }),

  // ======== 自动更新 ========
  // 获取当前应用版本
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),

  // 获取更新状态
  getUpdateStatus: () => ipcRenderer.invoke('get-update-status'),

  // 检查更新
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),

  // 下载更新
  downloadUpdate: () => ipcRenderer.invoke('download-update'),

  // 安装并重启
  installAndRestart: () => ipcRenderer.invoke('install-and-restart'),

  // 监听更新状态变化
  onUpdateStatusChange: (callback) => {
    const listener = (_, data) => callback(data)
    ipcRenderer.on('update-status-change', listener)
    return () => ipcRenderer.removeListener('update-status-change', listener)
  },

  // 监听更新弹窗通知（发现新版本时弹出提示）
  onShowUpdateDialog: (callback) => {
    const listener = (_, data) => callback(data)
    ipcRenderer.on('show-update-dialog', listener)
    return () => ipcRenderer.removeListener('show-update-dialog', listener)
  },

  // ======== 邮件功能 ========
  // 测试邮箱连接
  testEmailConnect: (account) =>
    ipcRenderer.invoke('test-email-connect', account),

  // 获取最近邮件
  fetchEmails: (account, count) =>
    ipcRenderer.invoke('fetch-emails', { account, count }),

  // 获取未读邮件
  fetchUnreadEmails: (account) =>
    ipcRenderer.invoke('fetch-unread-emails', { account }),

  // 是否为 Electron 环境
  isElectron: true,
})
