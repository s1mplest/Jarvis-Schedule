import { supabase } from '@/lib/supabase'
import { getStorageUserId, setStorageUserId, migrateLocalData } from './userStorage'

export interface AuthResult {
  success: boolean
  message: string
}

/** 事件监听器类型 */
type AuthListener = (userId: string, isLoggedIn: boolean, email?: string, displayName?: string) => void
const listeners: AuthListener[] = []

/** 注册认证状态变化监听器 */
export function onAuthChange(fn: AuthListener): () => void {
  listeners.push(fn)
  return () => {
    const idx = listeners.indexOf(fn)
    if (idx >= 0) listeners.splice(idx, 1)
  }
}

/** 通知所有监听器 */
function notifyListeners(userId: string, isLoggedIn: boolean, email?: string, displayName?: string) {
  listeners.forEach((fn) => fn(userId, isLoggedIn, email, displayName))
}

/** 从 user_metadata 中提取显示名 */
function extractDisplayName(user: any): string | undefined {
  return user?.user_metadata?.display_name || user?.user_metadata?.name || undefined
}

/** 检查当前是否有已登录的邮箱账号 */
export async function checkSession(): Promise<{ userId: string; isLoggedIn: boolean; email?: string; displayName?: string } | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.user) {
      const userId = session.user.id
      setStorageUserId(userId)
      const email = session.user.email
      const displayName = extractDisplayName(session.user)
      notifyListeners(userId, true, email, displayName)
      return { userId, isLoggedIn: true, email, displayName }
    }
  } catch { /* ignore */ }

  // 没有已登录会话，使用匿名 ID
  const anonymousId = getStorageUserId()
  notifyListeners(anonymousId, false)
  return { userId: anonymousId, isLoggedIn: false }
}

/**
 * 注册新账号
 */
export async function signUp(email: string, password: string, displayName: string): Promise<AuthResult> {
  try {
    // 保存当前匿名用户 ID，用于后续迁移
    const oldUserId = getStorageUserId()

    // 先获取匿名用户的任务数据（登录后会丢失访问权限）
    let oldTasks: any[] = []
    try {
      const { data } = await supabase.from('tasks').select('*').eq('user_id', oldUserId)
      if (data) oldTasks = data
    } catch { /* 匿名用户可能没有任务 */ }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    })
    if (error) {
      return { success: false, message: error.message }
    }

    if (data.user) {
      const newUserId = data.user.id
      setStorageUserId(newUserId)

      // 迁移云端任务
      if (oldTasks.length > 0) {
        const migratedTasks = oldTasks.map((t: any) => {
          const { id, created_at, updated_at, ...rest } = t
          return { ...rest, user_id: newUserId }
        })
        try {
          await supabase.from('tasks').insert(migratedTasks)
        } catch { /* 迁移失败不影响注册 */ }
      }

      // 迁移本地数据
      migrateLocalData(oldUserId, newUserId)

      // 注册成功，自动登录
      notifyListeners(newUserId, true, email, displayName)
      return { success: true, message: '注册成功！' }
    }

    return { success: false, message: '注册失败，请重试' }
  } catch (err: any) {
    return { success: false, message: err.message || '注册失败' }
  }
}

/**
 * 登录
 */
export async function signIn(email: string, password: string): Promise<AuthResult> {
  try {
    // 保存当前匿名用户 ID
    const oldUserId = getStorageUserId()

    // 获取匿名用户的任务数据
    let oldTasks: any[] = []
    try {
      const { data } = await supabase.from('tasks').select('*').eq('user_id', oldUserId)
      if (data) oldTasks = data
    } catch { /* ignore */ }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      return { success: false, message: error.message }
    }

    if (data.user) {
      const newUserId = data.user.id
      setStorageUserId(newUserId)
      const displayName = extractDisplayName(data.user)

      // 迁移云端任务
      if (oldTasks.length > 0 && oldUserId !== newUserId) {
        // 检查是否已有迁移标记
        const migratedKey = `jarvis-migrated-${oldUserId}-${newUserId}`
        if (!localStorage.getItem(migratedKey)) {
          const migratedTasks = oldTasks.map((t: any) => {
            const { id, created_at, updated_at, ...rest } = t
            return { ...rest, user_id: newUserId }
          })
          try {
            await supabase.from('tasks').insert(migratedTasks)
            localStorage.setItem(migratedKey, '1')
          } catch { /* ignore */ }
        }
      }

      // 迁移本地数据
      if (oldUserId !== newUserId) {
        migrateLocalData(oldUserId, newUserId)
      }

      notifyListeners(newUserId, true, email, displayName)
      return { success: true, message: '登录成功！' }
    }

    return { success: false, message: '登录失败，请重试' }
  } catch (err: any) {
    return { success: false, message: err.message || '登录失败' }
  }
}

/**
 * 登出
 */
export async function signOut(): Promise<AuthResult> {
  try {
    await supabase.auth.signOut()

    // 切换到新的匿名 ID
    const newAnonymousId = crypto.randomUUID()
    setStorageUserId(newAnonymousId)

    notifyListeners(newAnonymousId, false)
    return { success: true, message: '已退出登录' }
  } catch (err: any) {
    return { success: false, message: err.message || '退出失败' }
  }
}

/** 获取当前登录用户的邮箱 */
export async function getCurrentUserEmail(): Promise<string | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    return session?.user?.email || null
  } catch {
    return null
  }
}

/** 检查是否已登录 */
export function isLoggedIn(): boolean {
  const userId = getStorageUserId()
  // 匿名用户 ID 是 UUID 格式，登录用户 ID 也是 UUID
  // 通过检查 Supabase session 来判断
  return false // 将在 checkSession 中更新
}