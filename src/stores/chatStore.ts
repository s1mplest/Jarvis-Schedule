import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { createScopedStorage } from '@/services/userStorage'
import type { Message } from '@/types/message'

interface ChatState {
  messages: Message[]
  isLoading: boolean
  conversationId: string | null
  addMessage: (message: Message) => void
  setMessages: (messages: Message[]) => void
  clearMessages: () => void
  setLoading: (loading: boolean) => void
  generateId: () => string
}

function generateId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  user_id: 'system',
  role: 'assistant',
  content:
    '早上好！我是贾维斯，你的智能日程管家。告诉我你的事，我来安排好一切。\n\n你可以这样和我对话：\n• "下周三要交项目报告，大概6小时"\n• "我今天有什么安排"\n• "推荐点适合写代码的音乐"',
  type: 'text',
  conversation_id: 'default',
  created_at: new Date().toISOString(),
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],
      isLoading: false,
      conversationId: null,

      addMessage: (message) =>
        set((state) => ({ messages: [...state.messages, message] })),

      setMessages: (messages) => set({ messages }),

      clearMessages: () => set({ messages: [WELCOME_MESSAGE], conversationId: null }),

      setLoading: (loading) => set({ isLoading: loading }),

      generateId,
    }),
    {
      name: 'jarvis-chat',
      storage: createJSONStorage(() => createScopedStorage('jarvis-chat')),
      partialize: (state) => ({ messages: state.messages, conversationId: state.conversationId }),
      onRehydrateStorage: () => (state) => {
        if (state && !state.messages.some((m) => m.id === 'welcome')) {
          state.messages.unshift(WELCOME_MESSAGE)
        }
      },
    }
  )
)
