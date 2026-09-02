export interface UserPreferences {
  daily_briefing_time: string
  reminder_default_before: number
  theme: 'dark' | 'light'
  language: 'zh-CN'
}

export interface User {
  id: string
  email: string
  display_name: string
  avatar_url?: string
  preferences: UserPreferences
  created_at: string
  updated_at: string
}