/** 时间同步状态 */
export type TimeSyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

/** 时间偏差检测结果 */
export interface TimeCheckResult {
  /** 偏差秒数（正数表示本地时间落后） */
  offsetSeconds: number
  /** 偏差是否超过阈值 */
  isDrifted: boolean
  /** 网络时间 ISO 字符串 */
  networkTime: string
  /** 使用的数据源 */
  source: string
}

/** 偏差阈值（秒），超过此值自动校准 */
const DRIFT_THRESHOLD = 30

/** localStorage 键名：记录上次自动同步日期 */
const LAST_SYNC_DATE_KEY = 'jarvis-time-last-sync-date'

/** localStorage 键名：记录上次成功同步的时间戳 */
const LAST_SYNC_AT_KEY = 'jarvis-time-last-sync-at'

/** 时间源配置：优先级从高到低 */
const TIME_SOURCES = [
  {
    name: 'timeapi.io',
    url: 'https://timeapi.io/api/time/current/zone?timeZone=Asia/Shanghai',
    parser: async (res: Response) => {
      const data = await res.json()
      return new Date(data.dateTime).toISOString()
    },
  },
  {
    name: 'worldtimeapi',
    url: 'https://worldtimeapi.org/api/timezone/Asia/Shanghai',
    parser: async (res: Response) => {
      const data = await res.json()
      return data.datetime as string
    },
  },
  {
    name: 'taobao',
    url: 'https://api.m.taobao.com/rest/api3.do?api=mtop.common.getTimestamp',
    parser: async (res: Response) => {
      const data = await res.json()
      const ts = parseInt(data.data.t, 10)
      return new Date(ts).toISOString()
    },
  },
]

/** ============================================================
 *  全局网络时间偏移管理
 *  ============================================================ */

/** 网络时间偏移量（毫秒）：networkTime - localTime
 *  正值表示本地时间比网络时间慢（落后），需要加上这个偏移
 */
let networkOffsetMs = 0

/** 上次成功同步的时间戳（从 localStorage 恢复，避免刷新后丢失） */
let lastSyncAt = (() => {
  const stored = localStorage.getItem(LAST_SYNC_AT_KEY)
  return stored ? parseInt(stored, 10) : 0
})()

/** 当前是否正在同步中 */
let isSyncing = false

/** 同步回调监听器 */
const syncListeners: Array<(status: TimeSyncStatus, offsetSeconds: number) => void> = []

/**
 * 获取当前网络时间（已校准）
 * 应用内所有需要时间的地方都应该使用此函数，而不是 new Date()
 */
export function getNetworkTime(): Date {
  return new Date(Date.now() + networkOffsetMs)
}

/**
 * 获取网络时间的时间戳（毫秒）
 */
export function getNetworkTimestamp(): number {
  return Date.now() + networkOffsetMs
}

/**
 * 获取当前偏移量（毫秒）
 */
export function getNetworkOffsetMs(): number {
  return networkOffsetMs
}

/**
 * 获取当前偏移量（秒）
 */
export function getNetworkOffsetSeconds(): number {
  return networkOffsetMs / 1000
}

/**
 * 获取上次同步时间
 */
export function getLastSyncTime(): number {
  return lastSyncAt
}

/**
 * 格式化日期为 ISO 字符串（使用网络时间）
 */
export function getNetworkISOString(): string {
  return getNetworkTime().toISOString()
}

/**
 * 获取今天的日期字符串 YYYY-MM-DD（使用网络时间）
 */
export function getNetworkDateString(): string {
  return getNetworkISOString().split('T')[0]
}

/**
 * 注册同步状态监听器
 * @returns 取消监听的函数
 */
export function onTimeSync(callback: (status: TimeSyncStatus, offsetSeconds: number) => void): () => void {
  syncListeners.push(callback)
  // 立即通知当前状态
  callback(isSyncing ? 'syncing' : (networkOffsetMs !== 0 ? 'synced' : 'idle'), networkOffsetMs / 1000)
  return () => {
    const idx = syncListeners.indexOf(callback)
    if (idx !== -1) syncListeners.splice(idx, 1)
  }
}

/** 通知所有监听器 */
function notifyListeners(status: TimeSyncStatus, offsetSeconds: number) {
  syncListeners.forEach((cb) => cb(status, offsetSeconds))
}

/**
 * 从单一时间源获取网络时间
 */
async function fetchFromSource(source: typeof TIME_SOURCES[0]): Promise<string | null> {
  try {
    const response = await fetch(source.url, {
      method: 'GET',
      signal: AbortSignal.timeout(6000),
      credentials: 'omit',
    })
    if (!response.ok) return null
    return await source.parser(response)
  } catch {
    return null
  }
}

/**
 * 检测时间偏差（仅检测，不更新偏移量）
 */
export async function checkTimeDrift(): Promise<TimeCheckResult> {
  let networkTimeStr: string | null = null
  let usedSource = ''

  for (const source of TIME_SOURCES) {
    networkTimeStr = await fetchFromSource(source)
    if (networkTimeStr) {
      usedSource = source.name
      break
    }
  }

  if (!networkTimeStr) {
    throw new Error('所有时间源均不可用')
  }

  const networkTime = new Date(networkTimeStr)
  const localTime = new Date()
  const offsetSeconds = (networkTime.getTime() - localTime.getTime()) / 1000

  return {
    offsetSeconds,
    isDrifted: Math.abs(offsetSeconds) > DRIFT_THRESHOLD,
    networkTime: networkTimeStr,
    source: usedSource,
  }
}

/**
 * 自动同步网络时间：检测偏差并更新全局偏移量
 * @returns 是否同步成功
 */
export async function autoSyncTime(): Promise<boolean> {
  if (isSyncing) return false
  isSyncing = true
  notifyListeners('syncing', networkOffsetMs / 1000)

  try {
    const result = await checkTimeDrift()
    // 更新全局偏移量（毫秒）
    networkOffsetMs = result.offsetSeconds * 1000
    lastSyncAt = Date.now()
    localStorage.setItem(LAST_SYNC_AT_KEY, String(lastSyncAt))

    const status = result.isDrifted ? 'error' : 'synced'
    notifyListeners(status, result.offsetSeconds)

    console.log(
      `[时间同步] 已校准: 偏移 ${result.offsetSeconds.toFixed(2)}s, 源: ${result.source}`
    )
    return true
  } catch (err) {
    console.warn('[时间同步] 自动同步失败:', err)
    notifyListeners('error', networkOffsetMs / 1000)
    return false
  } finally {
    isSyncing = false
  }
}

/**
 * 启动每日首次打开自动同步
 * 仅在每天第一次打开应用时自动同步一次，不设定时器
 * @returns 停止函数（兼容旧接口，实际无需清理）
 */
export function startAutoSync(): () => void {
  const today = new Date().toISOString().split('T')[0]
  const lastSyncDate = localStorage.getItem(LAST_SYNC_DATE_KEY)

  if (lastSyncDate !== today) {
    // 今天还没同步过，执行一次自动同步
    autoSyncTime().then((success) => {
      if (success) {
        localStorage.setItem(LAST_SYNC_DATE_KEY, today)
      }
    })
  }

  // 不再设置定时器，返回空清理函数
  return () => {}
}

/**
 * 手动同步网络时间
 * 供设置页面的手动同步按钮调用
 * @returns 同步结果信息
 */
export async function manualSyncTime(): Promise<{ success: boolean; message: string; offsetSeconds?: number }> {
  const success = await autoSyncTime()
  if (success) {
    const today = new Date().toISOString().split('T')[0]
    localStorage.setItem(LAST_SYNC_DATE_KEY, today)
    return {
      success: true,
      message: `同步成功，偏差 ${getNetworkOffsetSeconds().toFixed(1)} 秒`,
      offsetSeconds: getNetworkOffsetSeconds(),
    }
  }
  return {
    success: false,
    message: '同步失败，请检查网络连接',
  }
}

/** ============================================================
 *  Electron 系统时间同步（仅打包版可用）
 *  ============================================================ */

/**
 * 在 Electron 环境下通过 IPC 通知主进程同步系统时间
 */
export async function syncSystemTime(): Promise<boolean> {
  const electronAPI = (window as any).electronAPI
  if (electronAPI && typeof electronAPI.syncSystemTime === 'function') {
    try {
      const result = await electronAPI.syncSystemTime()
      return result === true
    } catch (err) {
      console.error('[时间同步] IPC 调用失败:', err)
      return false
    }
  }
  console.warn('[时间同步] 非 Electron 环境，无法直接同步系统时间')
  return false
}

/** 获取是否为 Electron 环境 */
export function isElectronEnv(): boolean {
  return !!(window as any).electronAPI
}
