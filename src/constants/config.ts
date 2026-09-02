export const APP_CONFIG = {
  appName: '贾维斯',
  version: '0.9.5',
  defaultPreferences: {
    daily_briefing_time: '08:00',
    reminder_default_before: 24,
    theme: 'dark' as const,
    language: 'zh-CN' as const,
  },
  supabase: {
    url: import.meta.env.VITE_SUPABASE_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '',
  },
  ai: {
    enabled: !!import.meta.env.VITE_OPENROUTER_API_KEY,
  },
}
