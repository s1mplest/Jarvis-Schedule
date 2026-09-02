export type MessageRole = 'user' | 'assistant'

export type MessageType = 'text' | 'task_card' | 'schedule_card' | 'achievement' | 'system'

export interface Message {
  id: string
  user_id: string
  role: MessageRole
  content: string
  type: MessageType
  metadata?: {
    task_id?: string
    achievement_id?: string
    suggested_actions?: string[]
    music_songs?: { id: number; name: string; artist: string; picUrl: string; album: string; duration: number; source?: string }[]
  }
  conversation_id: string
  parent_message_id?: string
  created_at: string
}