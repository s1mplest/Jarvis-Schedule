import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { supabase, isOfflineMode } from '@/lib/supabase'
import { APP_CONFIG } from '@/constants/config'
import { createScopedStorage, getStorageUserId } from '@/services/userStorage'

/** 用户设置数据结构 */
export interface UserSettings {
  displayName: string
  theme: 'dark' | 'light'
  briefingTime: string
  reminderHours: number
}

/** 保存结果 */
export interface SaveResult {
  success: boolean
  cloudSynced: boolean
  message: string
}

interface SettingsState extends UserSettings {
  /** 是否正在保存 */
  isSaving: boolean
  /** 上次保存时间 */
  lastSavedAt: string | null
  /** 上次云端同步时间 */
  lastCloudSyncAt: string | null

  /** 当前登录用户 ID（null 表示匿名） */
  currentUserId: string | null
  /** 当前登录邮箱 */
  authEmail: string | null

  /** 更新单个字段 */
  updateField: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void
  /** 批量更新 */
  updateSettings: (partial: Partial<UserSettings>) => void
  /** 保存设置（本地 + 云端） */
  saveSettings: () => Promise<SaveResult>
  /** 从云端加载设置 */
  loadFromCloud: () => Promise<boolean>
  /** 重置为默认值 */
  resetToDefault: () => void
  /** 设置当前用户信息 */
  setCurrentUser: (userId: string | null, email: string | null) => void
}

/** 确保有认证用户，如果没有则尝试匿名登录 */
async function ensureAuthenticated(): Promise<string | null> {
  // 检查已有会话
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.user) {
    return session.user.id
  }

  // 尝试匿名登录
  try {
    const { data, error } = await supabase.auth.signInAnonymously()
    if (error) {
      console.warn('[Settings] 匿名登录失败:', error.message)
      return null
    }
    if (data.user) {
      console.log('[Settings] 匿名登录成功:', data.user.id)
      return data.user.id
    }
  } catch (err) {
    console.warn('[Settings] 匿名登录异常:', err)
  }

  return null
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      // 默认值
      displayName: '访客',
      theme: APP_CONFIG.defaultPreferences.theme,
      briefingTime: APP_CONFIG.defaultPreferences.daily_briefing_time,
      reminderHours: APP_CONFIG.defaultPreferences.reminder_default_before,

      isSaving: false,
      lastSavedAt: null,
      lastCloudSyncAt: null,
      currentUserId: null,
      authEmail: null,

      updateField: (key, value) => {
        set({ [key]: value } as Partial<SettingsState>)
      },

      updateSettings: (partial) => {
        set(partial)
      },

      saveSettings: async () => {
        const state = get()
        set({ isSaving: true })

        const settingsData: UserSettings = {
          displayName: state.displayName,
          theme: state.theme,
          briefingTime: state.briefingTime,
          reminderHours: state.reminderHours,
        }

        // 本地保存（由 zustand persist 自动完成）
        const now = new Date().toISOString()
        set({ lastSavedAt: now })

        // 离线模式：仅本地保存
        if (isOfflineMode()) {
          set({ isSaving: false })
          return {
            success: true,
            cloudSynced: false,
            message: '设置已保存到本地（离线模式）',
          }
        }

        // 尝试云端同步
        try {
          const userId = await ensureAuthenticated()
          if (!userId) {
            set({ isSaving: false })
            return {
              success: true,
              cloudSynced: false,
              message: '设置已保存到本地，云端同步需要登录',
            }
          }

          // upsert 到 user_preferences 表
          const { error } = await supabase
            .from('user_preferences')
            .upsert({
              user_id: userId,
              display_name: settingsData.displayName,
              daily_briefing_time: settingsData.briefingTime,
              reminder_default_before: settingsData.reminderHours,
              theme: settingsData.theme,
              updated_at: now,
            }, {
              onConflict: 'user_id',
            })

          if (error) {
            console.warn('[Settings] 云端保存失败:', error.message)
            set({ isSaving: false })
            return {
              success: true,
              cloudSynced: false,
              message: `设置已保存到本地，云端同步失败: ${error.message}`,
            }
          }

          set({ isSaving: false, lastCloudSyncAt: now })
          return {
            success: true,
            cloudSynced: true,
            message: '设置已保存并同步到云端',
          }
        } catch (err) {
          console.error('[Settings] 保存异常:', err)
          set({ isSaving: false })
          return {
            success: true,
            cloudSynced: false,
            message: '设置已保存到本地，云端同步异常',
          }
        }
      },

      loadFromCloud: async () => {
        if (isOfflineMode()) return false

        try {
          const userId = await ensureAuthenticated()
          if (!userId) return false

          const { data, error } = await supabase
            .from('user_preferences')
            .select('*')
            .eq('user_id', userId)
            .maybeSingle()

          if (error || !data) {
            return false
          }

          // 用云端数据覆盖本地
          set({
            displayName: data.display_name || '访客',
            theme: (data.theme as 'dark' | 'light') || 'dark',
            briefingTime: data.daily_briefing_time || APP_CONFIG.defaultPreferences.daily_briefing_time,
            reminderHours: data.reminder_default_before || APP_CONFIG.defaultPreferences.reminder_default_before,
            lastCloudSyncAt: data.updated_at || null,
          })

          console.log('[Settings] 从云端加载设置成功')
          return true
        } catch (err) {
          console.warn('[Settings] 从云端加载失败:', err)
          return false
        }
      },

      resetToDefault: () => {
        set({
          displayName: '访客',
          theme: APP_CONFIG.defaultPreferences.theme,
          briefingTime: APP_CONFIG.defaultPreferences.daily_briefing_time,
          reminderHours: APP_CONFIG.defaultPreferences.reminder_default_before,
        })
      },

      setCurrentUser: (userId, email) => {
        set({ currentUserId: userId, authEmail: email })
      },
    }),
    {
      name: 'jarvis-settings',
      storage: createJSONStorage(() => createScopedStorage('jarvis-settings')),
      // 只持久化设置数据，不持久化 isSaving 等临时状态
      partialize: (state) => ({
        displayName: state.displayName,
        theme: state.theme,
        briefingTime: state.briefingTime,
        reminderHours: state.reminderHours,
        lastSavedAt: state.lastSavedAt,
        lastCloudSyncAt: state.lastCloudSyncAt,
      }),
    }
  )
)
