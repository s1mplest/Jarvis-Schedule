import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { APP_CONFIG } from '@/constants/config'

let connectionTested = false
let isConnected = false

function createSupabaseClient(): SupabaseClient {
  const { url, anonKey } = APP_CONFIG.supabase

  if (!url || url === '' || !anonKey || anonKey === '' || url.includes('placeholder')) {
    console.warn('[Supabase] 未配置，使用离线模式。请检查 .env 文件中的 VITE_SUPABASE_URL 和 VITE_SUPABASE_PUBLISHABLE_KEY。')
    // 返回一个占位客户端，所有操作都会失败并被捕获
    return createClient('https://placeholder.supabase.co', 'placeholder-key', {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }

  const client = createClient(url, anonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
    },
    db: {
      schema: 'public',
    },
  })

  return client
}

export const supabase = createSupabaseClient()

/**
 * 测试 Supabase 连接是否可用
 */
export async function testSupabaseConnection(): Promise<boolean> {
  if (connectionTested) return isConnected

  try {
    const { data, error } = await supabase.from('tasks').select('count', { count: 'exact', head: true })
    if (error) {
      // 如果表不存在，连接本身可能是成功的
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        console.warn('[Supabase] 连接成功，但表尚未创建。请在 Supabase SQL Editor 中执行 migrations/001_init.sql')
        isConnected = true
        connectionTested = true
        return true
      }
      throw error
    }
    isConnected = true
    connectionTested = true
    console.log('[Supabase] 连接成功')
    return true
  } catch (err) {
    isConnected = false
    connectionTested = true
    console.warn('[Supabase] 连接失败:', err instanceof Error ? err.message : String(err))
    return false
  }
}

/**
 * 获取连接状态（不触发测试）
 */
export function getSupabaseStatus(): { tested: boolean; connected: boolean } {
  return { tested: connectionTested, connected: isConnected }
}

/**
 * 重置连接状态（用于重新测试）
 */
export function resetSupabaseStatus(): void {
  connectionTested = false
  isConnected = false
}

/**
 * 检查当前是否在离线模式
 */
export function isOfflineMode(): boolean {
  const { tested, connected } = getSupabaseStatus()
  return tested && !connected
}
