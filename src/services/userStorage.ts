/**
 * 用户隔离的 localStorage 适配器
 *
 * 所有数据以 `{ [userId]: userData }` 结构存储在一个 localStorage key 下，
 * 读取/写入时自动按当前 userId 隔离。
 */

let _currentUserId: string = ''

/** 获取当前用户 ID */
export function getStorageUserId(): string {
  if (!_currentUserId) {
    // 首次调用：尝试从已登录的 Supabase session 获取，否则使用匿名 UUID
    _currentUserId = localStorage.getItem('jarvis-local-uid') || ''
    if (!_currentUserId) {
      _currentUserId = crypto.randomUUID()
      localStorage.setItem('jarvis-local-uid', _currentUserId)
    }
  }
  return _currentUserId
}

/** 更新当前用户 ID（登录/登出时调用） */
export function setStorageUserId(userId: string) {
  _currentUserId = userId
  localStorage.setItem('jarvis-local-uid', userId)
}

/**
 * 创建用户隔离的 Storage 适配器（用于 zustand persist）
 * @param baseKey localStorage 基础 key
 */
export function createScopedStorage(baseKey: string) {
  return {
    getItem: (_name: string): string | null => {
      try {
        const raw = localStorage.getItem(baseKey)
        if (!raw) return null
        const all = JSON.parse(raw)
        const userId = getStorageUserId()
        const userData = all[userId]
        return userData ? JSON.stringify(userData) : null
      } catch {
        return null
      }
    },
    setItem: (_name: string, value: string): void => {
      try {
        const raw = localStorage.getItem(baseKey)
        let all: Record<string, unknown> = {}
        if (raw) {
          try { all = JSON.parse(raw) } catch { /* ignore */ }
        }
        const userId = getStorageUserId()
        all[userId] = JSON.parse(value)
        localStorage.setItem(baseKey, JSON.stringify(all))
      } catch { /* ignore */ }
    },
    removeItem: (_name: string): void => {
      try {
        const raw = localStorage.getItem(baseKey)
        if (!raw) return
        const all = JSON.parse(raw)
        const userId = getStorageUserId()
        delete all[userId]
        localStorage.setItem(baseKey, JSON.stringify(all))
      } catch { /* ignore */ }
    },
  }
}

/**
 * 迁移本地数据：将旧 userId 的数据复制到新 userId
 * 用于用户登录时将匿名数据迁移到账号名下
 */
export function migrateLocalData(oldUserId: string, newUserId: string) {
  const baseKeys = ['jarvis-chat', 'jarvis-achievements', 'jarvis-music-history', 'jarvis-settings', 'jarvis-tasks']
  for (const baseKey of baseKeys) {
    try {
      const raw = localStorage.getItem(baseKey)
      if (!raw) continue
      const all = JSON.parse(raw)
      if (all[oldUserId] && !all[newUserId]) {
        all[newUserId] = JSON.parse(JSON.stringify(all[oldUserId])) // deep clone
        localStorage.setItem(baseKey, JSON.stringify(all))
      }
    } catch { /* ignore */ }
  }
}