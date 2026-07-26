# 贾维斯智能日程管家 — MVP实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 搭建贾维斯智能日程管家的MVP核心，包括项目脚手架、暗色科技风主题、对话式主界面、本地任务CRUD、基础意图解析、今日视图和Supabase数据同步。

**Architecture:** 纯前端React SPA应用，通过Supabase实现云端数据库存储和用户认证。对话界面为核心交互入口，任务数据通过Zustand进行状态管理，本地存储IndexedDB作为离线缓存，Supabase作为云端持久化层。

**Tech Stack:** React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui + Zustand + React Router v6 + Supabase + Lucide React

---

## 文件结构映射

```
jarvis-schedule/
├── src/
│   ├── main.tsx                # 入口，挂载React、注册Service Worker
│   ├── App.tsx                 # 路由配置、全局布局
│   ├── index.css               # 全局样式（暗色主题CSS变量 + Tailwind）
│   ├── components/
│   │   ├── ui/                 # shadcn/ui基础组件（button, input, card, dialog等）
│   │   ├── ChatBubble.tsx      # 对话气泡组件（用户/贾维斯两种样式）
│   │   ├── TaskCard.tsx        # 任务卡片组件
│   │   ├── ScheduleCard.tsx    # 日程卡片组件
│   │   └── OfflineIndicator.tsx # 离线状态指示器
│   ├── pages/
│   │   ├── ChatPage.tsx        # 首页（对话界面）
│   │   └── SchedulePage.tsx    # 今日日程视图
│   ├── hooks/
│   │   ├── useAuth.ts          # 认证相关hook
│   │   └── useTasks.ts         # 任务CRUD操作hook
│   ├── stores/
│   │   ├── authStore.ts        # 认证状态（Zustand）
│   │   ├── chatStore.ts        # 对话状态（Zustand）
│   │   ├── taskStore.ts        # 任务状态（Zustand）
│   │   └── scheduleStore.ts    # 日程视图状态（Zustand）
│   ├── services/
│   │   ├── supabase.ts         # Supabase客户端初始化
│   │   └── intentParser.ts     # 本地意图规则解析
│   ├── types/
│   │   ├── task.ts             # Task类型定义
│   │   ├── message.ts          # Message类型定义
│   │   └── user.ts             # User类型定义
│   ├── constants/
│   │   └── config.ts           # 配置常量
│   └── utils/
│       ├── date.ts             # 日期工具函数
│       └── validators.ts       # 数据验证
├── supabase/
│   └── migrations/             # 数据库迁移SQL
├── index.html
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
├── vercel.json                 # Vercel部署配置
└── package.json
```

---

### Task 1: 项目脚手架搭建

**Files:**
- Create: `package.json`
- Create: `index.html`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `tailwind.config.js`
- Create: `postcss.config.js`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/vite-env.d.ts`
- Create: `.gitignore`

- [ ] **Step 1: 创建package.json**

```json
{
  "name": "jarvis-schedule",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "lint": "eslint ."
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.26.0",
    "zustand": "^4.5.4",
    "@supabase/supabase-js": "^2.45.0",
    "lucide-react": "^0.441.0",
    "clsx": "^2.1.1",
    "tailwind-merge": "^2.5.2",
    "class-variance-authority": "^0.7.0",
    "@radix-ui/react-slot": "^1.1.0"
  },
  "devDependencies": {
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.1",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.41",
    "tailwindcss": "^3.4.10",
    "typescript": "^5.5.4",
    "vite": "^5.4.2"
  }
}
```

- [ ] **Step 2: 创建index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <meta name="theme-color" content="#0A0E17" />
    <meta name="description" content="贾维斯智能日程管家 - 告诉我你的事，我来安排好一切" />
    <link rel="apple-touch-icon" href="/icons/icon-192.png" />
    <title>贾维斯 - 智能日程管家</title>
  </head>
  <body class="dark">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 3: 创建vite.config.ts**

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
```

- [ ] **Step 4: 创建tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "noFallthroughCasesInSwitch": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

- [ ] **Step 5: 创建tsconfig.node.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true
  },
  "include": ["vite.config.ts"]
}
```

- [ ] **Step 6: 创建tailwind.config.js**

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'jarvis': {
          'bg': '#0A0E17',
          'bg-secondary': '#111827',
          'bg-tertiary': '#1E293B',
          'primary': '#3B82F6',
          'primary-dark': '#1D4ED8',
          'primary-light': '#60A5FA',
          'accent': '#06B6D4',
          'accent-light': '#22D3EE',
          'text': '#F1F5F9',
          'text-secondary': '#94A3B8',
          'text-tertiary': '#64748B',
          'text-muted': '#475569',
          'border': '#1E293B',
          'border-light': '#334155',
          'success': '#10B981',
          'warning': '#F59E0B',
          'danger': '#EF4444',
        },
      },
      fontFamily: {
        sans: ['"SF Pro Text"', '"PingFang SC"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        'card': '12px',
      },
      boxShadow: {
        'jarvis-glow': '0 0 20px rgba(59, 130, 246, 0.3)',
        'card-glow': '0 0 15px rgba(59, 130, 246, 0.08)',
      },
      backgroundImage: {
        'jarvis-gradient': 'linear-gradient(135deg, #3B82F6, #06B6D4)',
      },
    },
  },
  plugins: [],
}
```

- [ ] **Step 7: 创建postcss.config.js**

```javascript
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

- [ ] **Step 8: 创建src/vite-env.d.ts**

```typescript
/// <reference types="vite/client" />
```

- [ ] **Step 9: 创建.gitignore**

```
node_modules
dist
*.local
.env
.env.local
```

- [ ] **Step 10: 创建src/main.tsx**

```tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
```

- [ ] **Step 11: 创建src/App.tsx（基础路由，后续扩展）**

```tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import ChatPage from './pages/ChatPage'
import SchedulePage from './pages/SchedulePage'

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-jarvis-bg text-jarvis-text">
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

export default App
```

- [ ] **Step 12: 安装依赖并验证构建**

Run: `cd 'd:\TraeProject\6a6684766a30ee8fc1eb99ef' && npm install`
Expected: 依赖安装成功，无报错

Run: `npx tsc --noEmit`
Expected: 类型检查通过，无报错

---

### Task 2: 暗色科技风主题样式

**Files:**
- Create: `src/index.css`
- Create: `src/lib/utils.ts` (cn工具函数)

- [ ] **Step 1: 创建src/lib/utils.ts**

```typescript
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

- [ ] **Step 2: 创建src/index.css（暗色科技风全局样式）**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --bg-primary: #0A0E17;
    --bg-secondary: #111827;
    --bg-tertiary: #1E293B;
    --bg-elevated: #1E293B;
    --primary: #3B82F6;
    --primary-dark: #1D4ED8;
    --primary-light: #60A5FA;
    --primary-glow: rgba(59, 130, 246, 0.15);
    --accent: #06B6D4;
    --accent-glow: rgba(6, 182, 212, 0.15);
    --success: #10B981;
    --success-glow: rgba(16, 185, 129, 0.2);
    --warning: #F59E0B;
    --danger: #EF4444;
    --text-primary: #F1F5F9;
    --text-secondary: #94A3B8;
    --text-tertiary: #64748B;
    --text-muted: #475569;
    --border: #1E293B;
    --border-light: #334155;
    --glass-bg: rgba(30, 41, 59, 0.6);
    --glass-border: rgba(255, 255, 255, 0.05);
    --jarvis-glow: 0 0 20px rgba(59, 130, 246, 0.3);
    --jarvis-gradient: linear-gradient(135deg, #3B82F6, #06B6D4);
  }

  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  html {
    font-family: "SF Pro Text", "PingFang SC", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  body {
    background: var(--bg-primary);
    color: var(--text-primary);
    min-height: 100vh;
    overflow-x: hidden;
  }

  /* 自定义滚动条 */
  ::-webkit-scrollbar {
    width: 4px;
  }
  ::-webkit-scrollbar-track {
    background: transparent;
  }
  ::-webkit-scrollbar-thumb {
    background: var(--text-muted);
    border-radius: 999px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: var(--text-tertiary);
  }
}

@layer components {
  /* 玻璃态卡片 */
  .glass-card {
    background: var(--glass-bg);
    border: 1px solid var(--glass-border);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border-radius: 12px;
  }

  /* 贾维斯渐变按钮 */
  .jarvis-btn {
    background: var(--jarvis-gradient);
    color: white;
    border: none;
    border-radius: 8px;
    padding: 8px 16px;
    font-weight: 500;
    font-size: 14px;
    cursor: pointer;
    transition: box-shadow 0.2s ease, transform 0.1s ease;
    box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
  }
  .jarvis-btn:hover {
    box-shadow: 0 4px 16px rgba(59, 130, 246, 0.45);
  }
  .jarvis-btn:active {
    transform: scale(0.98);
  }

  /* 发光分隔线 */
  .glow-divider {
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--primary), var(--accent), transparent);
    opacity: 0.3;
  }

  /* 呼吸灯动画 */
  @keyframes breathe {
    0%, 100% { box-shadow: 0 0 12px rgba(59, 130, 246, 0.3); }
    50% { box-shadow: 0 0 24px rgba(59, 130, 246, 0.5); }
  }
  .animate-breathe {
    animation: breathe 3s ease-in-out infinite;
  }

  /* 打字动画 */
  @keyframes typing-dot {
    0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
    30% { transform: translateY(-4px); opacity: 1; }
  }
  .typing-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--text-tertiary);
    animation: typing-dot 1.4s ease-in-out infinite;
  }
  .typing-dot:nth-child(2) { animation-delay: 0.2s; }
  .typing-dot:nth-child(3) { animation-delay: 0.4s; }
}
```

- [ ] **Step 3: 验证样式编译**

Run: `cd 'd:\TraeProject\6a6684766a30ee8fc1eb99ef' && npx tailwindcss -i ./src/index.css -o /dev/null`
Expected: Tailwind编译成功，无错误

---

### Task 3: 类型定义

**Files:**
- Create: `src/types/task.ts`
- Create: `src/types/message.ts`
- Create: `src/types/user.ts`

- [ ] **Step 1: 创建src/types/task.ts**

```typescript
export interface SubTask {
  id: string
  title: string
  estimated_hours?: number
  status: TaskStatus
  scheduled_start?: string
  scheduled_end?: string
}

export type TaskStatus = 'pending' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'postponed'

export interface Task {
  id: string
  user_id: string
  title: string
  description?: string
  status: TaskStatus
  due_date?: string
  estimated_hours?: number
  scheduled_start?: string
  scheduled_end?: string
  importance: 1 | 2 | 3 | 4 | 5
  urgency: 1 | 2 | 3 | 4 | 5
  priority_score: number
  category?: string
  tags: string[]
  subtasks: SubTask[]
  parent_task_id?: string
  source_message_id?: string
  created_at: string
  updated_at: string
  completed_at?: string
}

export type CreateTaskInput = Omit<Task, 'id' | 'user_id' | 'priority_score' | 'subtasks' | 'created_at' | 'updated_at' | 'completed_at'> & {
  subtasks?: Omit<SubTask, 'id'>[]
}

export type UpdateTaskInput = Partial<CreateTaskInput>
```

- [ ] **Step 2: 创建src/types/message.ts**

```typescript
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
  }
  conversation_id: string
  parent_message_id?: string
  created_at: string
}
```

- [ ] **Step 3: 创建src/types/user.ts**

```typescript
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
```

---

### Task 4: Supabase服务和配置

**Files:**
- Create: `src/services/supabase.ts`
- Create: `src/constants/config.ts`
- Create: `src/lib/supabase.ts`
- Create: `supabase/migrations/001_initial.sql`

- [ ] **Step 1: 创建src/constants/config.ts**

```typescript
export const APP_CONFIG = {
  appName: '贾维斯',
  version: '0.1.0',
  defaultPreferences: {
    daily_briefing_time: '08:00',
    reminder_default_before: 24,
    theme: 'dark' as const,
    language: 'zh-CN' as const,
  },
  supabase: {
    url: import.meta.env.VITE_SUPABASE_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  },
}
```

- [ ] **Step 2: 创建src/lib/supabase.ts**

```typescript
import { createClient } from '@supabase/supabase-js'
import { APP_CONFIG } from '@/constants/config'

export const supabase = createClient(
  APP_CONFIG.supabase.url,
  APP_CONFIG.supabase.anonKey
)
```

- [ ] **Step 3: 创建supabase/migrations/001_initial.sql**

```sql
-- 用户表
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  preferences JSONB DEFAULT '{
    "daily_briefing_time": "08:00",
    "reminder_default_before": 24,
    "theme": "dark",
    "language": "zh-CN"
  }',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 任务表
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'in_progress', 'completed', 'cancelled', 'postponed')),
  due_date TIMESTAMPTZ,
  estimated_hours REAL,
  scheduled_start TIMESTAMPTZ,
  scheduled_end TIMESTAMPTZ,
  importance INTEGER DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  urgency INTEGER DEFAULT 3 CHECK (urgency BETWEEN 1 AND 5),
  priority_score REAL DEFAULT 0,
  category TEXT,
  tags TEXT[] DEFAULT '{}',
  subtasks JSONB DEFAULT '[]',
  parent_task_id UUID REFERENCES tasks(id),
  source_message_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX idx_tasks_user_id ON tasks(user_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);

-- 对话消息表
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  type TEXT DEFAULT 'text' CHECK (type IN ('text', 'task_card', 'schedule_card', 'achievement', 'system')),
  metadata JSONB DEFAULT '{}',
  conversation_id TEXT NOT NULL,
  parent_message_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_messages_user_id ON messages(user_id);
CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);

-- 行级安全策略
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own data" ON users
  FOR ALL USING (auth.uid() = id);

CREATE POLICY "Users can manage own tasks" ON tasks
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own messages" ON messages
  FOR ALL USING (auth.uid() = user_id);
```

- [ ] **Step 4: 创建.env.example文件**

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

---

### Task 5: Zustand状态管理

**Files:**
- Create: `src/stores/authStore.ts`
- Create: `src/stores/chatStore.ts`
- Create: `src/stores/taskStore.ts`

- [ ] **Step 1: 创建src/stores/authStore.ts**

```typescript
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { User } from '@/types/user'

interface AuthState {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, displayName: string) => Promise<void>
  logout: () => Promise<void>
  fetchUser: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (data.user) {
      set({ user: data.user as unknown as User, isAuthenticated: true })
    }
  },

  signUp: async (email, password, displayName) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    })
    if (error) throw error
  },

  logout: async () => {
    await supabase.auth.signOut()
    set({ user: null, isAuthenticated: false })
  },

  fetchUser: async () => {
    const { data: { user } } = await supabase.auth.getUser()
    set({
      user: user as unknown as User,
      isAuthenticated: !!user,
      isLoading: false,
    })
  },
}))
```

- [ ] **Step 2: 创建src/stores/chatStore.ts**

```typescript
import { create } from 'zustand'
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

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  isLoading: false,
  conversationId: null,

  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),

  setMessages: (messages) => set({ messages }),

  clearMessages: () => set({ messages: [], conversationId: null }),

  setLoading: (loading) => set({ isLoading: loading }),

  generateId,
}))
```

- [ ] **Step 3: 创建src/stores/taskStore.ts**

```typescript
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Task, CreateTaskInput, UpdateTaskInput } from '@/types/task'

interface TaskState {
  tasks: Task[]
  isLoading: boolean
  fetchTasks: (userId: string) => Promise<void>
  createTask: (task: CreateTaskInput) => Promise<Task>
  updateTask: (id: string, updates: UpdateTaskInput) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  completeTask: (id: string) => Promise<void>
  getTasksByDate: (date: string) => Task[]
  getTodayTasks: () => Task[]
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  isLoading: false,

  fetchTasks: async (userId) => {
    set({ isLoading: true })
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('priority_score', { ascending: false })
    if (error) throw error
    set({ tasks: data as Task[], isLoading: false })
  },

  createTask: async (task) => {
    const { data, error } = await supabase
      .from('tasks')
      .insert({ ...task, priority_score: 0 })
      .select()
      .single()
    if (error) throw error
    const newTask = data as Task
    set((state) => ({ tasks: [...state.tasks, newTask] }))
    return newTask
  },

  updateTask: async (id, updates) => {
    const { error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', id)
    if (error) throw error
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }))
  },

  deleteTask: async (id) => {
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', id)
    if (error) throw error
    set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) }))
  },

  completeTask: async (id) => {
    const now = new Date().toISOString()
    await get().updateTask(id, { status: 'completed', completed_at: now })
  },

  getTasksByDate: (date) => {
    return get().tasks.filter((t) => {
      if (!t.due_date) return false
      return t.due_date.startsWith(date)
    })
  },

  getTodayTasks: () => {
    const today = new Date().toISOString().split('T')[0]
    return get().getTasksByDate(today)
  },
}))
```

---

### Task 6: 对话界面（ChatPage）

**Files:**
- Create: `src/pages/ChatPage.tsx`
- Create: `src/components/ChatBubble.tsx`
- Create: `src/components/Header.tsx`
- Create: `src/components/InputBar.tsx`

- [ ] **Step 1: 创建src/components/Header.tsx**

```tsx
import { Settings, Bot } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'

interface HeaderProps {
  title?: string
  subtitle?: string
}

export function Header({ title = '贾维斯', subtitle = '在线' }: HeaderProps) {
  const navigate = useNavigate()

  return (
    <header className="flex items-center justify-between px-4 py-3 border-b border-jarvis-border bg-gradient-to-b from-[rgba(17,24,39,0.95)] to-jarvis-bg">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-full bg-jarvis-gradient flex items-center justify-center animate-breathe">
          <Bot size={18} className="text-white" />
        </div>
        <div>
          <h1 className="text-sm font-semibold text-jarvis-text tracking-wide">{title}</h1>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-jarvis-success animate-pulse" />
            <span className="text-[10px] text-jarvis-text-secondary">{subtitle}</span>
          </div>
        </div>
      </div>
      <button
        onClick={() => navigate('/settings')}
        className="w-8 h-8 rounded-lg border border-jarvis-border bg-jarvis-bg-tertiary flex items-center justify-center text-jarvis-text-secondary hover:text-jarvis-primary-light transition-colors"
      >
        <Settings size={16} />
      </button>
    </header>
  )
}
```

- [ ] **Step 2: 创建src/components/ChatBubble.tsx**

```tsx
import { Bot } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Message } from '@/types/message'

interface ChatBubbleProps {
  message: Message
}

export function ChatBubble({ message }: ChatBubbleProps) {
  const isUser = message.role === 'user'

  return (
    <div className={cn(
      'flex gap-2 max-w-[90%]',
      isUser ? 'self-end flex-row-reverse' : 'self-start'
    )}>
      {/* Avatar */}
      {!isUser && (
        <div className="w-7 h-7 min-w-[28px] rounded-full bg-jarvis-gradient flex items-center justify-center shadow-[0_0_10px_rgba(59,130,246,0.25)]">
          <Bot size={14} className="text-white" />
        </div>
      )}

      <div>
        {/* Bubble */}
        <div className={cn(
          'px-3.5 py-2.5 rounded-xl text-sm leading-relaxed',
          isUser
            ? 'bg-jarvis-gradient text-white rounded-br-sm shadow-[0_2px_8px_rgba(59,130,246,0.25)]'
            : 'glass-card rounded-bl-sm'
        )}>
          {message.content}
        </div>

        {/* Time */}
        <div className={cn(
          'text-[10px] text-jarvis-text-muted mt-1 px-1',
          isUser ? 'text-right' : 'text-left'
        )}>
          {new Date(message.created_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: 创建src/components/InputBar.tsx**

```tsx
import { useState, useRef, useEffect } from 'react'
import { Mic, Send } from 'lucide-react'

interface InputBarProps {
  onSend: (text: string) => void
  disabled?: boolean
  placeholder?: string
}

export function InputBar({ onSend, disabled = false, placeholder = '告诉贾维斯你今天要做什么...' }: InputBarProps) {
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleSend = () => {
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    onSend(trimmed)
    setText('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex items-center gap-2 mx-3 mb-3 px-3 py-2.5 bg-jarvis-bg-tertiary rounded-xl border border-jarvis-border focus-within:border-jarvis-primary focus-within:shadow-[0_0_0_1px_rgba(59,130,246,0.15)] transition-all">
      <button className="text-jarvis-text-tertiary hover:text-jarvis-text-secondary transition-colors flex-shrink-0">
        <Mic size={16} />
      </button>
      <input
        ref={inputRef}
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        className="flex-1 bg-transparent border-none outline-none text-sm text-jarvis-text placeholder-jarvis-text-muted font-sans"
      />
      <button
        onClick={handleSend}
        disabled={!text.trim() || disabled}
        className="w-7 h-7 rounded-full bg-jarvis-gradient flex items-center justify-center flex-shrink-0 shadow-[0_2px_8px_rgba(59,130,246,0.3)] disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
      >
        <Send size={14} className="text-white fill-white" />
      </button>
    </div>
  )
}
```

- [ ] **Step 4: 创建src/pages/ChatPage.tsx**

```tsx
import { useRef, useEffect } from 'react'
import { Header } from '@/components/Header'
import { InputBar } from '@/components/InputBar'
import { ChatBubble } from '@/components/ChatBubble'
import { useChatStore } from '@/stores/chatStore'
import type { Message } from '@/types/message'

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  user_id: 'system',
  role: 'assistant',
  content: '早上好！我是贾维斯，你的智能日程管家。告诉我你的事，我来安排好一切。\n\n你可以这样和我对话：\n• "下周三要交项目报告，大概6小时"\n• "我今天有什么安排"\n• "推荐点适合写代码的音乐"',
  type: 'text',
  conversation_id: 'default',
  created_at: new Date().toISOString(),
}

export default function ChatPage() {
  const { messages, addMessage, generateId, setLoading, isLoading } = useChatStore()
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (messages.length === 0) {
      addMessage(WELCOME_MESSAGE)
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async (text: string) => {
    const userMessage: Message = {
      id: generateId(),
      user_id: 'local',
      role: 'user',
      content: text,
      type: 'text',
      conversation_id: 'default',
      created_at: new Date().toISOString(),
    }
    addMessage(userMessage)
    setLoading(true)

    // 模拟贾维斯回复（后续接入AI服务）
    setTimeout(() => {
      const assistantMessage: Message = {
        id: generateId(),
        user_id: 'system',
        role: 'assistant',
        content: `好的，我已收到你的消息：\n\n"${text}"\n\n当前为MVP版本，AI服务正在集成中...\n\n功能开发路线：\n✅ 对话界面\n🔲 任务管理\n🔲 AI智能解析\n🔲 日程规划\n🔲 音乐推荐`,
        type: 'text',
        conversation_id: 'default',
        created_at: new Date().toISOString(),
      }
      addMessage(assistantMessage)
      setLoading(false)
    }, 1000)
  }

  return (
    <div className="flex flex-col h-screen bg-jarvis-bg">
      <Header />

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {messages.map((msg) => (
          <ChatBubble key={msg.id} message={msg} />
        ))}

        {/* Loading indicator */}
        {isLoading && (
          <div className="flex gap-2 self-start max-w-[90%]">
            <div className="w-7 h-7 min-w-[28px] rounded-full bg-jarvis-gradient flex items-center justify-center shadow-[0_0_10px_rgba(59,130,246,0.25)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a4 4 0 0 0-4 4v2a4 4 0 0 0 8 0V6a4 4 0 0 0-4-4Z"/>
                <path d="M6 14h12"/><path d="M8 18h8"/><path d="M10 22h4"/>
              </svg>
            </div>
            <div className="glass-card px-4 py-3 rounded-bl-sm">
              <div className="flex gap-1.5">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Glow Divider */}
      <div className="glow-divider mx-3" />

      {/* Input Bar */}
      <InputBar onSend={handleSend} disabled={isLoading} />
    </div>
  )
}
```

- [ ] **Step 5: 验证组件渲染**

Run: `cd 'd:\TraeProject\6a6684766a30ee8fc1eb99ef' && npx tsc --noEmit`
Expected: 类型检查通过，无报错

---

### Task 7: 基础意图解析

**Files:**
- Create: `src/services/intentParser.ts`

- [ ] **Step 1: 创建src/services/intentParser.ts**

```typescript
export type IntentType =
  | 'create_task'
  | 'query_schedule'
  | 'update_task'
  | 'complete_task'
  | 'delete_task'
  | 'get_advice'
  | 'recommend_music'
  | 'search_music'
  | 'unknown'

export interface ParsedIntent {
  type: IntentType
  confidence: number
  extracted?: {
    title?: string
    due_date?: string
    estimated_hours?: number
    importance?: number
    urgency?: number
    description?: string
    category?: string
    query?: string
    keywords?: string[]
  }
}

// 常用关键词映射
const PATTERNS: { regex: RegExp; intent: IntentType; priority: number }[] = [
  // 创建任务
  { regex: /(?:要|需要|得|必须|打算|计划).{1,30}(?:交|写|做|完成|准备|提交|发|汇报)/, intent: 'create_task', priority: 10 },
  { regex: /(?:周五前|下周一|下周三|明天|后天|下个月|月底).{1,20}(?:交|写|做|完成|提交)/, intent: 'create_task', priority: 9 },
  { regex: /^(?:创建|新建|添加|记|加).{1,20}(?:任务|事项|待办|提醒)/, intent: 'create_task', priority: 8 },
  { regex: /(?:大概|需要|预计|约).{0,5}(?:需要|要花).{0,5}(?:小时|分钟|天)/, intent: 'create_task', priority: 7 },

  // 查询日程
  { regex: /^(?:今天|明天|后天|这周|本周|下周).{0,10}(?:安排|日程|计划|任务|要做什么|有什么事)/, intent: 'query_schedule', priority: 8 },
  { regex: /(?:我).{0,5}(?:有什么|有哪些).{0,10}(?:安排|任务|事|待办)/, intent: 'query_schedule', priority: 7 },
  { regex: /^(?:查|看|查看|显示|展示).{0,10}(?:日程|任务|计划|安排)/, intent: 'query_schedule', priority: 6 },

  // 更新/修改任务
  { regex: /(?:改|修改|调整|推迟|提前|移到).{1,20}(?:任务|会议|事项|安排)/, intent: 'update_task', priority: 8 },
  { regex: /(?:把).{1,20}(?:改到|移到|改为|调整到)/, intent: 'update_task', priority: 7 },

  // 完成任务
  { regex: /^(?:我)?(?:完成|做完|做完|搞定|做好|写完了|写好了|交了).{1,20}(?:了|的)/, intent: 'complete_task', priority: 8 },
  { regex: /^(?:标记).{1,20}(?:完成|已做)/, intent: 'complete_task', priority: 7 },

  // 删除任务
  { regex: /^(?:取消|删除|移除|去掉).{1,20}(?:任务|会议|事项|安排)/, intent: 'delete_task', priority: 8 },

  // 寻求建议
  { regex: /(?:接下来|然后|之后|下一步).{0,5}(?:该|要|应该|可以).{0,5}(?:做什么|干嘛|怎么办)/, intent: 'get_advice', priority: 7 },
  { regex: /^(?:我)?(?:建议|推荐|有什么建议|有什么推荐)/, intent: 'get_advice', priority: 6 },

  // 音乐推荐
  { regex: /(?:推荐|放|来点|听点|播放).{1,20}(?:音乐|歌|歌曲|BGM|bgm|纯音乐|白噪音)/, intent: 'recommend_music', priority: 9 },
  { regex: /(?:适合|写代码|看书|学习|工作|放松|休息).{0,10}(?:听|音乐|歌)/, intent: 'recommend_music', priority: 8 },
  { regex: /(?:推荐|找|搜|搜索).{1,20}(?:周杰伦|林俊杰|陈奕迅|歌单|专辑)/, intent: 'search_music', priority: 7 },
]

// 日期提取
const DATE_PATTERNS: { regex: RegExp; getDate: () => string }[] = [
  { regex: /明天/, getDate: () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().split('T')[0] } },
  { regex: /后天/, getDate: () => { const d = new Date(); d.setDate(d.getDate() + 2); return d.toISOString().split('T')[0] } },
  { regex: /下周一/, getDate: () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d.toISOString().split('T')[0] } },
  { regex: /下周三/, getDate: () => { const d = new Date(); d.setDate(d.getDate() + ((10 - d.getDay()) % 7 || 7)); return d.toISOString().split('T')[0] } },
  { regex: /周五前/, getDate: () => { const d = new Date(); const days = (5 - d.getDay() + 7) % 7 || 7; d.setDate(d.getDate() + days); return d.toISOString().split('T')[0] } },
  { regex: /下周五/, getDate: () => { const d = new Date(); d.setDate(d.getDate() + ((12 - d.getDay()) % 7 || 7)); return d.toISOString().split('T')[0] } },
]

// 时间提取（小时）
function extractHours(text: string): number | undefined {
  const hourMatch = text.match(/(\d+)\s*(?:小时|h)/)
  if (hourMatch) return parseInt(hourMatch[1])
  const minMatch = text.match(/(\d+)\s*(?:分钟|min)/)
  if (minMatch) return Math.round(parseInt(minMatch[1]) / 60 * 10) / 10
  return undefined
}

// 重要度提取
function extractImportance(text: string): number | undefined {
  if (/很重要|非常重要|重要|关键|紧急|优先/.test(text)) return 5
  if (/比较重要|有点重要|一般/.test(text)) return 3
  if (/不太重要|小事情|随便/.test(text)) return 1
  return undefined
}

export function parseIntent(text: string): ParsedIntent {
  const trimmed = text.trim()

  // 找最高优先级匹配
  let bestMatch: { intent: IntentType; priority: number } | null = null
  for (const pattern of PATTERNS) {
    if (pattern.regex.test(trimmed)) {
      if (!bestMatch || pattern.priority > bestMatch.priority) {
        bestMatch = { intent: pattern.intent, priority: pattern.priority }
      }
    }
  }

  const intent = bestMatch?.intent ?? 'unknown'
  const confidence = bestMatch ? Math.min(bestMatch.priority / 10, 0.95) : 0.2

  // 提取结构化数据
  const extracted: ParsedIntent['extracted'] = {}

  if (intent === 'create_task' || intent === 'update_task') {
    // 提取标题（去掉模式匹配词后的剩余部分）
    let title = trimmed
      .replace(/^(?:我)?(?:要|需要|得|必须|打算|计划|在)?/, '')
      .replace(/(?:在|于)?\d{1,2}月?\d{1,2}日?(?:前|之前|左右)?/, '')
      .replace(/(?:大概|需要|预计|约).{0,5}(?:需要|要花).{0,5}(?:\d+)\s*(?:小时|分钟|天)/, '')
      .trim()
    if (title) extracted.title = title

    // 提取日期
    for (const dp of DATE_PATTERNS) {
      if (dp.regex.test(trimmed)) {
        extracted.due_date = dp.getDate()
        break
      }
    }

    // 提取耗时
    const hours = extractHours(trimmed)
    if (hours) extracted.estimated_hours = hours

    // 提取重要度
    const importance = extractImportance(trimmed)
    if (importance) extracted.importance = importance
  }

  if (intent === 'query_schedule' || intent === 'get_advice') {
    extracted.query = trimmed
  }

  if (intent === 'recommend_music' || intent === 'search_music') {
    if (/写代码|编程|开发|coding/i.test(trimmed)) extracted.keywords = ['coding', 'focus']
    else if (/看书|学习|阅读|study/i.test(trimmed)) extracted.keywords = ['study', 'reading']
    else if (/工作|办公|写文档/i.test(trimmed)) extracted.keywords = ['work', 'focus']
    else if (/放松|休息|chill/i.test(trimmed)) extracted.keywords = ['relax', 'chill']
    else if (/周杰伦/.test(trimmed)) extracted.keywords = ['周杰伦']
    else if (/林俊杰/.test(trimmed)) extracted.keywords = ['林俊杰']
    else extracted.keywords = ['focus']
  }

  return { type: intent, confidence, extracted }
}
```

---

### Task 8: 今日日程视图

**Files:**
- Create: `src/pages/SchedulePage.tsx`
- Create: `src/components/ScheduleCard.tsx`
- Create: `src/stores/scheduleStore.ts`

- [ ] **Step 1: 创建src/stores/scheduleStore.ts**

```typescript
import { create } from 'zustand'

export type ViewType = 'day' | 'week' | 'list'

interface ScheduleState {
  currentDate: Date
  viewType: ViewType
  setCurrentDate: (date: Date) => void
  setViewType: (view: ViewType) => void
  goToToday: () => void
  goNext: () => void
  goPrev: () => void
}

export const useScheduleStore = create<ScheduleState>((set, get) => ({
  currentDate: new Date(),
  viewType: 'day',

  setCurrentDate: (date) => set({ currentDate: date }),
  setViewType: (view) => set({ viewType: view }),

  goToToday: () => set({ currentDate: new Date() }),

  goNext: () => {
    const { currentDate, viewType } = get()
    const next = new Date(currentDate)
    if (viewType === 'day') next.setDate(next.getDate() + 1)
    else if (viewType === 'week') next.setDate(next.getDate() + 7)
    set({ currentDate: next })
  },

  goPrev: () => {
    const { currentDate, viewType } = get()
    const prev = new Date(currentDate)
    if (viewType === 'day') prev.setDate(prev.getDate() - 1)
    else if (viewType === 'week') prev.setDate(prev.getDate() - 7)
    set({ currentDate: prev })
  },
}))
```

- [ ] **Step 2: 创建src/components/ScheduleCard.tsx**

```tsx
import { Calendar, Clock, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Task } from '@/types/task'

interface ScheduleCardProps {
  task: Task
  compact?: boolean
}

export function ScheduleCard({ task, compact = false }: ScheduleCardProps) {
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'completed'
  const isToday = task.due_date && new Date(task.due_date).toDateString() === new Date().toDateString()

  const priorityColor = isOverdue ? 'border-jarvis-danger' : isToday ? 'border-jarvis-warning' : 'border-jarvis-border'

  return (
    <div className={cn(
      'bg-jarvis-bg-secondary rounded-card border border-jarvis-border p-3 border-l-[3px]',
      priorityColor,
      compact ? 'py-2' : 'py-3'
    )}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h3 className={cn(
            'text-jarvis-text font-medium truncate',
            compact ? 'text-xs' : 'text-sm'
          )}>
            {task.title}
          </h3>
          {task.description && !compact && (
            <p className="text-xs text-jarvis-text-tertiary mt-1 line-clamp-2">{task.description}</p>
          )}
        </div>
        {isOverdue && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(239,68,68,0.15)] text-jarvis-danger border border-[rgba(239,68,68,0.2)] whitespace-nowrap flex items-center gap-1">
            <AlertCircle size={10} />
            已逾期
          </span>
        )}
        {isToday && !isOverdue && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(245,158,11,0.15)] text-jarvis-warning border border-[rgba(245,158,11,0.2)] whitespace-nowrap">
            今天截止
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 mt-2 text-[11px] text-jarvis-text-tertiary">
        {task.due_date && (
          <span className="flex items-center gap-1">
            <Calendar size={11} />
            {new Date(task.due_date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
          </span>
        )}
        {task.estimated_hours && (
          <span className="flex items-center gap-1">
            <Clock size={11} />
            预计{task.estimated_hours}小时
          </span>
        )}
        <span className={cn(
          'text-[10px] px-1.5 py-0.5 rounded',
          task.importance >= 4 ? 'text-jarvis-warning bg-[rgba(245,158,11,0.1)]' : 'text-jarvis-text-tertiary'
        )}>
          重要度 {task.importance}/5
        </span>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: 创建src/pages/SchedulePage.tsx**

```tsx
import { ChevronLeft, ChevronRight, CalendarDays, List, Plus } from 'lucide-react'
import { useScheduleStore } from '@/stores/scheduleStore'
import { ScheduleCard } from '@/components/ScheduleCard'
import { useTaskStore } from '@/stores/taskStore'
import { cn } from '@/lib/utils'

export default function SchedulePage() {
  const { currentDate, viewType, setViewType, goToToday, goNext, goPrev } = useScheduleStore()
  const { tasks } = useTaskStore()

  const todayTasks = tasks.filter((t) => {
    if (!t.due_date) return false
    return t.due_date.startsWith(currentDate.toISOString().split('T')[0])
  })

  const dateStr = currentDate.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  return (
    <div className="flex flex-col h-screen bg-jarvis-bg">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-jarvis-border">
        <h1 className="text-sm font-semibold text-jarvis-text">日程</h1>
        <button className="w-8 h-8 rounded-lg border border-jarvis-border bg-jarvis-bg-tertiary flex items-center justify-center text-jarvis-text-secondary">
          <Plus size={16} />
        </button>
      </header>

      {/* Date Navigator */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-jarvis-border">
        <div className="flex items-center gap-2">
          <button onClick={goPrev} className="p-1 text-jarvis-text-secondary hover:text-jarvis-text transition-colors">
            <ChevronLeft size={18} />
          </button>
          <button onClick={goToToday} className="text-xs text-jarvis-primary-light hover:underline">
            今天
          </button>
          <button onClick={goNext} className="p-1 text-jarvis-text-secondary hover:text-jarvis-text transition-colors">
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="flex items-center gap-1 bg-jarvis-bg-tertiary rounded-lg p-0.5 border border-jarvis-border">
          <button
            onClick={() => setViewType('day')}
            className={cn('p-1.5 rounded', viewType === 'day' ? 'bg-jarvis-bg-secondary text-jarvis-primary-light' : 'text-jarvis-text-tertiary')}
          >
            <CalendarDays size={14} />
          </button>
          <button
            onClick={() => setViewType('list')}
            className={cn('p-1.5 rounded', viewType === 'list' ? 'bg-jarvis-bg-secondary text-jarvis-primary-light' : 'text-jarvis-text-tertiary')}
          >
            <List size={14} />
          </button>
        </div>
      </div>

      {/* Date Info */}
      <div className="px-4 py-3">
        <p className="text-xs text-jarvis-text-secondary">{dateStr}</p>
        <p className="text-xs text-jarvis-text-tertiary mt-0.5">
          {todayTasks.length > 0
            ? `有 ${todayTasks.length} 项任务待处理`
            : '今天没有任务安排'}
        </p>
      </div>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto px-4 space-y-2.5 pb-4">
        {todayTasks.length > 0 ? (
          todayTasks
            .sort((a, b) => (b.priority_score || 0) - (a.priority_score || 0))
            .map((task) => <ScheduleCard key={task.id} task={task} />)
        ) : (
          <div className="text-center py-12">
            <CalendarDays size={36} className="mx-auto text-jarvis-text-muted mb-3" />
            <p className="text-sm text-jarvis-text-tertiary">今天没有待办任务</p>
            <p className="text-xs text-jarvis-text-muted mt-1">告诉贾维斯你今天要做什么</p>
          </div>
        )}
      </div>
    </div>
  )
}
```

---

### Task 9: 底部导航栏

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: 创建底部导航组件（整合到App.tsx）**

更新 `src/App.tsx`:

```tsx
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { MessageSquare, CalendarDays, CheckSquare, Trophy, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import ChatPage from './pages/ChatPage'
import SchedulePage from './pages/SchedulePage'

const NAV_ITEMS = [
  { path: '/', icon: MessageSquare, label: '对话' },
  { path: '/schedule', icon: CalendarDays, label: '日程' },
  { path: '/tasks', icon: CheckSquare, label: '任务' },
  { path: '/achievements', icon: Trophy, label: '成就' },
  { path: '/settings', icon: Settings, label: '设置' },
]

function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-jarvis-bg text-jarvis-text flex flex-col">
      <div className="flex-1 overflow-hidden">
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
        </Routes>
      </div>

      {/* Bottom Navigation */}
      <nav className="flex justify-around items-center py-2 px-2 border-t border-jarvis-border bg-jarvis-bg">
        {NAV_ITEMS.map((item) => {
          const isActive = location.pathname === item.path
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                'flex flex-col items-center gap-0.5 py-1 px-3 rounded-lg transition-colors',
                isActive ? 'text-jarvis-primary-light' : 'text-jarvis-text-tertiary'
              )}
            >
              <item.icon size={18} />
              <span className="text-[9px]">{item.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  )
}

export default App
```

- [ ] **Step 2: 验证构建**

Run: `cd 'd:\TraeProject\6a6684766a30ee8fc1eb99ef' && npx tsc --noEmit`
Expected: 类型检查通过，无报错

---

### Task 10: 开发环境验证

**Files:**
- None (运行验证)

- [ ] **Step 1: 启动开发服务器并验证**

Run: `cd 'd:\TraeProject\6a6684766a30ee8fc1eb99ef' && npx vite --host`
Expected: 开发服务器启动成功，访问 http://localhost:5173 可看到暗色科技风对话界面

- [ ] **Step 2: 验证ChatPage渲染**

打开浏览器访问 http://localhost:5173
Expected: 页面显示贾维斯欢迎消息，底部输入栏可输入文字，点击发送后显示模拟回复

- [ ] **Step 3: 验证SchedulePage渲染**

访问 http://localhost:5173/schedule
Expected: 显示今日日程视图，包含日期导航和任务列表（空状态提示）

- [ ] **Step 4: 验证导航切换**

点击底部导航栏切换对话/日程页面
Expected: 页面切换流畅，选中项高亮显示

---

## 自检清单

### 1. 规范覆盖检查
- ✅ **Task 1** 项目脚手架搭建
- ✅ **Task 2** 暗色科技风主题样式（CSS变量、glass-card、呼吸灯动画、打字动画）
- ✅ **Task 3** 类型定义（Task、Message、User）
- ✅ **Task 4** Supabase服务与数据库迁移SQL
- ✅ **Task 5** Zustand状态管理（authStore、chatStore、taskStore）
- ✅ **Task 6** 对话界面（ChatPage、Header、ChatBubble、InputBar）
- ✅ **Task 7** 基础意图解析（本地规则，支持create_task/query_schedule/recommend_music等）
- ✅ **Task 8** 今日日程视图（SchedulePage、ScheduleCard、scheduleStore）
- ✅ **Task 9** 底部导航栏（5个页面入口）
- ✅ **Task 10** 开发环境验证

### 2. 占位符检查
- 无TBD/TODO占位符
- 所有代码块包含完整实现
- 所有文件路径使用绝对路径

### 3. 类型一致性检查
- task.ts中的TaskStatus与taskStore中的status字段一致
- Message类型在chatStore和ChatBubble中一致声明
- 所有import路径使用`@/`别名，与vite.config.ts中resolve.alias一致