const { app, BrowserWindow, ipcMain, session } = require('electron')
const { exec, execFile } = require('child_process')
const path = require('path')
const fs = require('fs')
const os = require('os')

// ============ 自动更新 ============
let mainWin = null
let updateStatus = {
  checking: false,
  downloading: false,
  downloadProgress: 0,
  available: false,
  latestVersion: null,
  releaseNotes: null,
  error: null,
}

function setupAutoUpdater() {
  // 开发环境不启用自动更新
  if (process.env.NODE_ENV === 'development') {
    console.log('[更新] 开发环境，跳过自动更新')
    return
  }

  try {
    const { autoUpdater } = require('electron-updater')

    // 配置日志
    autoUpdater.logger = {
      info: (msg) => console.log('[更新]', msg),
      warn: (msg) => console.warn('[更新]', msg),
      error: (msg) => console.error('[更新]', msg),
    }

    // 不自动下载，让用户手动确认
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true

    // 检查更新事件
    autoUpdater.on('checking-for-update', () => {
      updateStatus.checking = true
      updateStatus.error = null
      notifyUpdateStatus()
    })

    autoUpdater.on('update-available', (info) => {
      updateStatus.checking = false
      updateStatus.available = true
      updateStatus.latestVersion = info.version
      updateStatus.releaseNotes = info.releaseNotes || null
      notifyUpdateStatus()
      // 发送弹窗通知到渲染进程
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('show-update-dialog', {
          version: info.version,
          releaseNotes: info.releaseNotes || null,
        })
      }
    })

    autoUpdater.on('update-not-available', (info) => {
      updateStatus.checking = false
      updateStatus.available = false
      updateStatus.latestVersion = info.version
      notifyUpdateStatus()
    })

    autoUpdater.on('error', (err) => {
      updateStatus.checking = false
      updateStatus.downloading = false
      updateStatus.error = err.message || String(err)
      notifyUpdateStatus()
    })

    autoUpdater.on('download-progress', (progress) => {
      updateStatus.downloading = true
      updateStatus.downloadProgress = progress.percent || 0
      notifyUpdateStatus()
    })

    autoUpdater.on('update-downloaded', () => {
      updateStatus.downloading = false
      updateStatus.downloadProgress = 100
      notifyUpdateStatus()
    })

    // IPC: 获取当前版本
    ipcMain.handle('get-app-version', () => {
      return app.getVersion()
    })

    // IPC: 获取更新状态
    ipcMain.handle('get-update-status', () => {
      return {
        ...updateStatus,
        currentVersion: app.getVersion(),
      }
    })

    // IPC: 检查更新
    ipcMain.handle('check-for-updates', async () => {
      try {
        await autoUpdater.checkForUpdates()
        return true
      } catch (err) {
        updateStatus.error = err.message || String(err)
        notifyUpdateStatus()
        return false
      }
    })

    // IPC: 下载更新
    ipcMain.handle('download-update', async () => {
      if (!updateStatus.available) return false
      try {
        await autoUpdater.downloadUpdate()
        return true
      } catch (err) {
        updateStatus.error = err.message || String(err)
        notifyUpdateStatus()
        return false
      }
    })

    // IPC: 安装并重启
    ipcMain.handle('install-and-restart', () => {
      if (updateStatus.downloadProgress < 100) return false
      try {
        autoUpdater.quitAndInstall()
        return true
      } catch (err) {
        updateStatus.error = err.message || String(err)
        notifyUpdateStatus()
        return false
      }
    })

    console.log('[更新] 自动更新模块已加载')

    // 启动后 8 秒自动检查更新（等窗口完全加载）
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((err) => {
        console.warn('[更新] 自动检查失败:', err.message)
      })
    }, 8000)
  } catch (err) {
    console.warn('[更新] 加载失败:', err.message)
  }
}

function notifyUpdateStatus() {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('update-status-change', {
      ...updateStatus,
      currentVersion: app.getVersion(),
    })
  }
}

// ============ 无边框窗口控制 ============
ipcMain.on('window-minimize', () => {
  BrowserWindow.getFocusedWindow()?.minimize()
})

ipcMain.on('window-maximize', () => {
  const win = BrowserWindow.getFocusedWindow()
  if (win) {
    if (win.isMaximized()) {
      win.unmaximize()
    } else {
      win.maximize()
    }
  }
})

ipcMain.on('window-close', () => {
  BrowserWindow.getFocusedWindow()?.close()
})

// ============ 原生桌面通知 ============
// 使用 Electron 主进程的 Notification 模块显示 Windows 原生通知
// 比渲染进程的 Notification API 更可靠
ipcMain.handle('show-native-notification', async (event, { title, body, icon }) => {
  try {
    const { Notification } = require('electron')
    if (!Notification.isSupported()) {
      return { success: false, reason: 'not_supported' }
    }

    const notif = new Notification({
      title: title || '贾维斯',
      body: body || '',
      icon: icon || path.join(__dirname, '..', 'dist', 'logo-j.jpg'),
      silent: true, // 提示音由渲染进程通过 Web Audio API 播放
    })

    notif.on('click', () => {
      // 点击通知时聚焦主窗口
      if (mainWin && !mainWin.isDestroyed()) {
        if (mainWin.isMinimized()) mainWin.restore()
        mainWin.focus()
      }
      notif.close()
    })

    notif.show()

    // 5秒后自动关闭
    setTimeout(() => {
      try { notif.close() } catch { /* ignore */ }
    }, 5000)

    return { success: true }
  } catch (err) {
    console.error('[通知] 原生通知失败:', err)
    return { success: false, reason: err.message }
  }
})

// ============ 酷我音乐辅助搜索 ============
/**
 * 通过歌曲名和歌手在酷我搜索，获取酷我歌曲 ID
 * @returns {Promise<number|null>}
 */
async function searchKuwoSongIdByName(name, artist) {
  if (!name) return null
  try {
    // 使用酷我搜索接口，limit=1 只取第一条最匹配的结果
    const url = `http://search.kuwo.cn/r.s?all=${encodeURIComponent(name + ' ' + artist)}&ft=music&itemset=web_2013&client=kt&pn=0&rn=1&rformat=json&encoding=utf8`
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })
    if (!res.ok) return null
    const data = await res.json()
    const list = data?.abslist
    if (Array.isArray(list) && list.length > 0) {
      const item = list[0]
      const musicrid = item.MUSICRID || item.musicrid || ''
      const numericId = Number(String(musicrid).replace(/^music_/, '')) || 0
      if (numericId > 0) {
        console.log(`[Kuwo] 根据歌名搜索到酷我ID: ${name} - ${artist} -> ${numericId}`)
        return numericId
      }
    }
  } catch (err) {
    console.warn('[Kuwo] 根据歌名搜索失败:', err.message)
  }
  return null
}

// 注意：@neteasecloudmusicapienhanced/api 模块在 Electron 打包环境中会导致崩溃
// （依赖 express 等服务端模块），因此改用公共 API 获取播放地址
// 详见 neteaseMusic.ts 中的 getSongUrl 函数
//
// 音乐源说明：
// - 网易云（Netease）：apis.netstart.cn 公共 API + music.163.com 外链
// - 酷我（Kuwo）：search.kuwo.cn 搜索 + www.kuwo.cn 播放地址

const isDev = process.env.NODE_ENV === 'development'

// ============ 音乐源封装 ============

/**
 * 网易云搜索
 * @returns {Promise<Array<{id:number,name:string,artist:string,album:string,picUrl:string,duration:number,source:string}>>}
 */
async function searchFromNetease(keywords, limit) {
  const url = `https://apis.netstart.cn/music/search?keywords=${encodeURIComponent(keywords)}&type=1&limit=${limit}`
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  })
  if (!res.ok) throw new Error(`网易云搜索失败: ${res.status}`)
  const data = await res.json()
  const songs = data?.result?.songs
  if (!Array.isArray(songs)) return []
  return songs.map((s) => ({
    id: s.id,
    name: s.name,
    artist: (s.artists || []).map((a) => a.name).join(' / ') || '未知',
    album: s.album?.name || '',
    picUrl: '',
    duration: s.duration || 0,
    source: 'netease',
  }))
}

/**
 * 酷我音乐搜索
 * 酷我返回 abslist，每项含 MUSICRID(如 music_123456)、SONGNAME、ARTIST、ALBUM
 * @returns {Promise<Array<{id:number,name:string,artist:string,album:string,picUrl:string,duration:number,source:string}>>}
 */
async function searchFromKuwo(keywords, limit) {
  const url = `http://search.kuwo.cn/r.s?all=${encodeURIComponent(keywords)}&ft=music&itemset=web_2013&client=kt&pn=0&rn=${limit}&rformat=json&encoding=utf8`
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  })
  if (!res.ok) throw new Error(`酷我搜索失败: ${res.status}`)
  const data = await res.json()
  const list = data?.abslist
  if (!Array.isArray(list)) return []
  return list.map((item) => {
    // MUSICRID 形如 music_123456，提取数字 ID
    const musicrid = item.MUSICRID || item.musicrid || ''
    const numericId = Number(String(musicrid).replace(/^music_/, '')) || 0
    return {
      id: numericId,
      name: item.SONGNAME || item.songname || item.name || '',
      artist: item.ARTIST || item.artist || '',
      album: item.ALBUM || item.album || '',
      picUrl: '', // 酷我封面需单独详情接口，暂留空
      duration: 0,
      source: 'kuwo',
    }
  })
}

/**
 * 获取网易云播放地址（多音质回退）
 */
async function getNeteaseUrl(songId) {
  const levels = ['exhigh', 'higher', 'standard', 'lossless']
  for (const level of levels) {
    try {
      const apiUrl = `https://apis.netstart.cn/music/song/url/v1?id=${songId}&level=${level}`
      const res = await fetch(apiUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      if (res.ok) {
        const data = await res.json()
        const url = data?.data?.[0]?.url
        if (url) {
          console.log(`[NCM] 公共API获取播放地址成功 (level=${level}): ${songId}`)
          return url
        }
      }
    } catch (err) {
      console.warn(`[NCM] 公共API(level=${level})失败:`, err.message)
    }
  }
  return null
}

/**
 * 获取网易云外链播放地址
 */
async function getNeteaseOuterUrl(songId) {
  try {
    const outerUrl = `https://music.163.com/song/media/outer/url?id=${songId}.mp3`
    const res = await fetch(outerUrl, {
      method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0', Range: 'bytes=0-0' },
      redirect: 'follow',
    })
    const contentType = res.headers.get('content-type') || ''
    if (res.ok && (contentType.startsWith('audio/') || contentType.includes('octet-stream'))) {
      console.log(`[NCM] 外链获取播放地址成功: ${songId}`)
      return outerUrl
    }
    if (res.status === 206) {
      console.log(`[NCM] 外链获取播放地址成功(206): ${songId}`)
      return outerUrl
    }
  } catch (err) {
    console.warn('[NCM] 外链回退失败:', err.message)
  }
  return null
}

/**
 * 获取酷我播放地址
 * 接口返回 JSON，播放地址在 data.url
 */
async function getKuwoUrl(songId) {
  const url = `https://www.kuwo.cn/api/v1/www/music/playUrl?mid=${songId}&type=music&br=128kmp3`
  const res = await fetch(url, {
    headers: {
      Referer: 'https://www.kuwo.cn/',
      'User-Agent': 'Mozilla/5.0',
    },
  })
  if (!res.ok) throw new Error(`酷我播放地址失败: ${res.status}`)
  const data = await res.json()
  const playUrl = data?.data?.url
  if (playUrl) {
    console.log(`[Kuwo] 获取播放地址成功: ${songId}`)
    return playUrl
  }
  return null
}

// ============ 权限处理 ============
// Electron 打包后需要显式授予权限，否则通知、语音识别等功能无法工作
function setupPermissions() {
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media' || permission === 'audioCapture') {
      callback(true)
    } else if (permission === 'notifications') {
      // 允许桌面通知权限（Windows 弹窗）
      callback(true)
    } else {
      callback(false)
    }
  })
  ses.setPermissionCheckHandler((webContents, permission) => {
    if (permission === 'media' || permission === 'audioCapture') {
      return true
    }
    if (permission === 'notifications') {
      return true
    }
    return false
  })
}

function createWindow() {
  mainWin = new BrowserWindow({
    width: 400,
    height: 760,
    minWidth: 340,
    minHeight: 560,
    title: '贾维斯',
    frame: false, // 无边框窗口
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    show: true,
    center: true,
    autoHideMenuBar: true,
  })

  if (isDev) {
    mainWin.loadURL('http://localhost:5173')
    mainWin.webContents.openDevTools()
  } else {
    mainWin.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

// IPC: 搜索歌曲（多源）
// 1. 先尝试网易云
// 2. 失败或无结果时尝试酷我
// 返回统一格式: { source: 'netease'|'kuwo', songs: [...] }
ipcMain.handle('search-songs', async (event, { keywords, limit }) => {
  const kw = String(keywords || '')
  const rn = Number(limit) || 30

  // 1. 先尝试网易云
  try {
    const songs = await searchFromNetease(kw, rn)
    if (songs.length > 0) {
      return { source: 'netease', songs }
    }
  } catch (err) {
    console.warn('[Search] 网易云搜索失败:', err.message)
  }

  // 2. 网易云失败或无结果，尝试酷我
  try {
    const songs = await searchFromKuwo(kw, rn)
    if (songs.length > 0) {
      return { source: 'kuwo', songs }
    }
  } catch (err) {
    console.warn('[Search] 酷我搜索失败:', err.message)
  }

  console.warn(`[Search] 所有音源均无结果: ${kw}`)
  return { source: '', songs: [] }
})

// IPC: 获取歌曲播放地址（多音质回退 + 多源尝试）
// 参数: { id, source, name, artist } - source 为 'kuwo' 时优先酷我，'netease' 或 undefined 时优先网易云
// 始终回退到其他音源
ipcMain.handle('get-song-url', async (event, { id, source, name, artist }) => {
  const songId = Number(id)

  if (source === 'kuwo') {
    // 优先酷我
    try {
      const url = await getKuwoUrl(songId)
      if (url) return url
    } catch (err) {
      console.warn('[Kuwo] 获取播放地址失败:', err.message)
    }
    // 回退网易云（公共 API + 外链）
    const ncmUrl = await getNeteaseUrl(songId)
    if (ncmUrl) return ncmUrl
    const outerUrl = await getNeteaseOuterUrl(songId)
    if (outerUrl) return outerUrl
  } else {
    // source === 'netease' 或 undefined：优先网易云
    const ncmUrl = await getNeteaseUrl(songId)
    if (ncmUrl) return ncmUrl
    const outerUrl = await getNeteaseOuterUrl(songId)
    if (outerUrl) return outerUrl
    // 回退酷我：网易云无播放源时，通过歌曲名和歌手在酷我搜索对应 ID
    const kuwoId = await searchKuwoSongIdByName(name, artist)
    if (kuwoId) {
      try {
        const url = await getKuwoUrl(kuwoId)
        if (url) return url
      } catch (err) {
        console.warn('[Kuwo] 回退获取播放地址失败:', err.message)
      }
    }
  }

  console.warn(`[Music] 所有音源均无法获取播放地址: ${songId}`)
  return null
})

// IPC: 同步系统时间
// 通过 PowerShell 调用 Windows 时间服务同步系统时间
ipcMain.handle('sync-system-time', async () => {
  return new Promise((resolve) => {
    // 方法1：使用 w32tm 命令重新同步 Windows 时间（需要管理员权限）
    const cmd = 'powershell -Command "Start-Process w32tm -ArgumentList \'/resync /force\' -Verb RunAs -Wait"'
    exec(cmd, (error, stdout, stderr) => {
      if (error) {
        // 方法1 失败，尝试方法2：使用 net time 命令
        console.warn('[时间同步] w32tm 同步失败，尝试 net time:', error.message)
        const cmd2 = 'net time \\\\localhost /set /yes'
        exec(cmd2, (error2, stdout2, stderr2) => {
          if (error2) {
            console.error('[时间同步] net time 同步失败:', error2.message)
            resolve(false)
          } else {
            console.log('[时间同步] net time 同步成功')
            resolve(true)
          }
        })
      } else {
        console.log('[时间同步] w32tm 同步成功')
        resolve(true)
      }
    })
  })
})

// ============ 语音识别（Windows SAPI + WinRT 回退） ============
// 通过 PowerShell 调用 .NET System.Speech 进行离线语音识别
// 策略1: SAPI DictationGrammar（需安装中文语音识别语言包）
// 策略2: SAPI GrammarBuilder.AppendDictation（备用加载方式）
// 策略3: 返回诊断信息帮助用户排查
ipcMain.handle('speech-to-text', async (event, { audioData }) => {
  if (!audioData) return null

  const tempDir = os.tmpdir()
  const audioPath = path.join(tempDir, `jarvis_speech_${Date.now()}.wav`)
  const psScriptPath = path.join(tempDir, `jarvis_stt_${Date.now()}.ps1`)

  try {
    const buffer = Buffer.from(audioData, 'base64')
    fs.writeFileSync(audioPath, buffer)

    // 改进的 PowerShell 脚本：多策略加载语法 + 详细日志
    const psScript = `
Add-Type -AssemblyName System.Speech
$audioPath = '${audioPath.replace(/'/g, "''")}'

function Write-Diag($msg) {
  [Console]::Error.WriteLine("[STT-DIAG] $msg")
}

try {
  # 列出所有已安装的识别器
  $allRecognizers = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
  foreach ($r in $allRecognizers) {
    Write-Diag "已安装识别器: $($r.Id) | $($r.Culture.Name) | $($r.Description)"
  }

  # 优先选择中文识别器
  $zhRecognizer = $allRecognizers | Where-Object { $_.Culture.Name -like 'zh*' } | Select-Object -First 1
  if ($zhRecognizer) {
    Write-Diag "使用中文识别器: $($zhRecognizer.Id) | $($zhRecognizer.Culture.Name)"
    $recognizer = New-Object System.Speech.Recognition.SpeechRecognitionEngine($zhRecognizer.Id)
  } else {
    Write-Diag "未找到中文识别器，使用默认识别器"
    $firstRec = $allRecognizers | Select-Object -First 1
    if ($firstRec) {
      $recognizer = New-Object System.Speech.Recognition.SpeechRecognitionEngine($firstRec.Id)
    } else {
      $recognizer = New-Object System.Speech.Recognition.SpeechRecognitionEngine
    }
  }

  $recognizer.SetInputToWaveFile($audioPath)
  Write-Diag "已设置音频输入: $audioPath"

  # 设置超时参数
  $recognizer.InitialSilenceTimeout = [TimeSpan]::FromSeconds(10)
  $recognizer.BabbleTimeout = [TimeSpan]::FromSeconds(15)
  $recognizer.EndSilenceTimeout = [TimeSpan]::FromSeconds(2)

  # 策略1: DictationGrammar
  $grammarLoaded = $false
  try {
    $grammar = New-Object System.Speech.Recognition.DictationGrammar
    $grammar.Name = "Dictation"
    $recognizer.LoadGrammar($grammar)
    $grammarLoaded = $true
    Write-Diag "策略1成功: DictationGrammar 已加载"
  } catch {
    Write-Diag "策略1失败: $($_.Exception.Message)"
    # 策略2: GrammarBuilder.AppendDictation
    try {
      $gb = New-Object System.Speech.Recognition.GrammarBuilder
      $gb.AppendDictation()
      $grammar2 = New-Object System.Speech.Recognition.Grammar($gb, "dictation")
      $recognizer.LoadGrammar($grammar2)
      $grammarLoaded = $true
      Write-Diag "策略2成功: GrammarBuilder.AppendDictation 已加载"
    } catch {
      Write-Diag "策略2失败: $($_.Exception.Message)"
    }
  }

  if (-not $grammarLoaded) {
    Write-Diag "所有语法加载策略均失败，请检查 Windows 语音识别语言包"
    $recognizer.Dispose()
    exit 1
  }

  # 识别
  Write-Diag "开始识别..."
  $result = $recognizer.Recognize([TimeSpan]::FromSeconds(20))

  if ($result) {
    Write-Diag "识别完成: confidence=$($result.Confidence) text=$($result.Text)"
    if ($result.Text -and $result.Text.Trim()) {
      Write-Output $result.Text.Trim()
    } else {
      Write-Diag "识别结果为空"
    }
  } else {
    Write-Diag "Recognize 返回 null（可能未匹配到语音内容）"
  }

  $recognizer.Dispose()
} catch {
  Write-Diag "异常: $($_.Exception.Message)"
  Write-Error $_.Exception.Message
}
`.trim()

    fs.writeFileSync(psScriptPath, psScript, 'utf-8')

    return await new Promise((resolve) => {
      execFile(
        'powershell',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psScriptPath],
        { timeout: 25000, maxBuffer: 1024 * 1024 },
        (error, stdout, stderr) => {
          try { fs.unlinkSync(audioPath) } catch {}
          try { fs.unlinkSync(psScriptPath) } catch {}

          // 输出诊断信息
          if (stderr) {
            const diagLines = stderr.split('\n').filter(l => l.includes('[STT-DIAG]'))
            if (diagLines.length > 0) {
              console.log('[Speech] 诊断信息:')
              diagLines.forEach(l => console.log('  ' + l.trim()))
            }
          }

          if (error) {
            console.error('[Speech] SAPI 识别失败:', error.message)
            resolve(null)
          } else {
            const text = stdout.trim()
            if (text) {
              console.log('[Speech] 识别结果:', text)
              resolve(text)
            } else {
              console.warn('[Speech] 未识别到语音内容')
              resolve(null)
            }
          }
        }
      )
    })
  } catch (err) {
    try { fs.unlinkSync(audioPath) } catch {}
    try { fs.unlinkSync(psScriptPath) } catch {}
    console.error('[Speech] 处理失败:', err.message)
    return null
  }
})

// ============ 邮件功能（IMAP） ============
const { ImapFlow } = require('imapflow')

/** 从邮件原始数据中提取纯文本正文 */
function extractEmailText(sourceBuffer) {
  const raw = sourceBuffer.toString('utf-8')

  // 检查是否为 multipart
  const boundaryMatch = raw.match(/content-type:\s*multipart\/[^;]+;\s*boundary="?([^\s";\r\n]+)"?/i)

  if (boundaryMatch) {
    const boundary = '--' + boundaryMatch[1]
    const parts = raw.split(boundary)

    // 优先提取 text/plain
    for (const part of parts) {
      if (/content-type:\s*text\/plain/i.test(part) && !/content-type:\s*text\/html/i.test(part.split('\r\n\r\n')[0])) {
        return extractPartBody(part)
      }
    }
    // 回退到 text/html
    for (const part of parts) {
      if (/content-type:\s*text\/html/i.test(part)) {
        return stripHtml(extractPartBody(part))
      }
    }
    // 最后回退到任意文本
    for (const part of parts) {
      if (part.trim() && !/content-type:\s*(image|application|video|audio)/i.test(part)) {
        return extractPartBody(part)
      }
    }
    return ''
  }

  // 非 multipart：直接提取
  return extractPartBody(raw)
}

/** 从单个 MIME 部分提取正文（处理 Base64/Quoted-Printable 编码） */
function extractPartBody(part) {
  const headerEnd = part.indexOf('\r\n\r\n') !== -1 ? part.indexOf('\r\n\r\n') : part.indexOf('\n\n')
  if (headerEnd === -1) return part.trim().slice(0, 2000)

  const headers = part.slice(0, headerEnd)
  const body = part.slice(headerEnd + 4)

  let text = body

  // 解码 Base64
  if (/content-transfer-encoding:\s*base64/i.test(headers)) {
    try {
      text = Buffer.from(body.replace(/\s/g, ''), 'base64').toString('utf-8')
    } catch {}
  }
  // 解码 Quoted-Printable
  else if (/content-transfer-encoding:\s*quoted-printable/i.test(headers)) {
    text = text.replace(/=([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    text = text.replace(/=\r?\n/g, '')
  }

  // 如果包含 HTML 标签则清理
  if (/<html|<body|<div|<p|<br|<table/i.test(text)) {
    text = stripHtml(text)
  }

  return text.trim().slice(0, 2000)
}

/** 清除 HTML 标签 */
function stripHtml(text) {
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
  text = text.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
  text = text.replace(/<[^>]+>/g, '')
  text = text.replace(/&nbsp;/g, ' ')
  text = text.replace(/&amp;/g, '&')
  text = text.replace(/&lt;/g, '<')
  text = text.replace(/&gt;/g, '>')
  text = text.replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num)))
  text = text.replace(/\s+/g, ' ').trim()
  return text
}

/** 格式化邮件地址 */
function formatEmailAddress(addresses) {
  if (!addresses || !Array.isArray(addresses) || addresses.length === 0) return ''
  const first = addresses[0]
  if (first.name) return `${first.name} <${first.address}>`
  return first.address || ''
}

/** 创建 IMAP 客户端 */
function createImapClient(account) {
  return new ImapFlow({
    host: account.imap_host,
    port: account.imap_port,
    secure: account.imap_port === 993,
    auth: {
      user: account.email,
      pass: account.auth_code,
    },
    logger: false,
    socketTimeout: 15000,
  })
}

// IPC: 测试邮箱连接
ipcMain.handle('test-email-connect', async (event, account) => {
  try {
    const client = createImapClient(account)
    await client.connect()
    const lock = await client.getMailboxLock('INBOX')
    try {
      const status = await client.status('INBOX', { messages: true, unseen: true })
      await client.logout()
      return {
        success: true,
        message: `连接成功，共 ${status.messages} 封邮件，${status.unseen} 封未读`,
      }
    } finally {
      lock.release()
    }
  } catch (err) {
    console.error('[Email] 连接测试失败:', err.message)
    return { success: false, message: err.message || '连接失败' }
  }
})

// IPC: 获取最近邮件
ipcMain.handle('fetch-emails', async (event, { account, count }) => {
  try {
    const client = createImapClient(account)
    await client.connect()

    const lock = await client.getMailboxLock('INBOX')
    try {
      const status = await client.status('INBOX', { messages: true })
      const total = status.messages || 0
      if (total === 0) return []

      const fetchCount = Math.min(count || 10, total)
      const startSeq = Math.max(1, total - fetchCount + 1)
      const range = `${startSeq}:${total}`

      const emails = []
      for await (const msg of client.fetch(range, {
        envelope: true,
        internalDate: true,
        flags: true,
        source: true,
      })) {
        const body = extractEmailText(msg.source)
        emails.push({
          id: String(msg.uid || msg.seq),
          subject: msg.envelope?.subject || '(无主题)',
          from: formatEmailAddress(msg.envelope?.from),
          date: msg.internalDate ? new Date(msg.internalDate).toISOString() : '',
          body: body,
          snippet: body.slice(0, 200),
          is_read: msg.flags ? msg.flags.has('\\Seen') : false,
        })
      }

      // 按日期降序（最新在前）
      emails.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      await client.logout()
      return emails
    } finally {
      lock.release()
    }
  } catch (err) {
    console.error('[Email] 获取邮件失败:', err.message)
    return []
  }
})

// IPC: 获取未读邮件
ipcMain.handle('fetch-unread-emails', async (event, { account }) => {
  try {
    const client = createImapClient(account)
    await client.connect()

    const lock = await client.getMailboxLock('INBOX')
    try {
      const status = await client.status('INBOX', { messages: true, unseen: true })
      if (status.unseen === 0) return []

      const emails = []
      // 搜索未读邮件
      for await (const msg of client.fetch({ seen: false }, {
        envelope: true,
        internalDate: true,
        flags: true,
        source: true,
      }, { uid: true })) {
        const body = extractEmailText(msg.source)
        emails.push({
          id: String(msg.uid),
          subject: msg.envelope?.subject || '(无主题)',
          from: formatEmailAddress(msg.envelope?.from),
          date: msg.internalDate ? new Date(msg.internalDate).toISOString() : '',
          body: body,
          snippet: body.slice(0, 200),
          is_read: false,
        })
      }

      emails.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      await client.logout()
      return emails
    } finally {
      lock.release()
    }
  } catch (err) {
    console.error('[Email] 获取未读邮件失败:', err.message)
    return []
  }
})

app.whenReady().then(() => {
  setupPermissions()
  setupAutoUpdater()
  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})