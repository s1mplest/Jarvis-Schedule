-- 001_initial.sql
-- 贾维斯智能日程管家 初始数据库迁移
-- 创建核心表结构、索引和行级安全策略

-- ============================================================
-- 1. users 表
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  preferences JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 在 updated_at 上的自动更新触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 2. tasks 表
-- ============================================================
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'scheduled', 'in_progress', 'completed', 'cancelled', 'postponed')),
  due_date TIMESTAMPTZ,
  estimated_hours REAL,
  scheduled_start TIMESTAMPTZ,
  scheduled_end TIMESTAMPTZ,
  importance INTEGER NOT NULL DEFAULT 3
    CHECK (importance >= 1 AND importance <= 5),
  urgency INTEGER NOT NULL DEFAULT 3
    CHECK (urgency >= 1 AND urgency <= 5),
  priority_score REAL,
  category TEXT,
  tags TEXT[] DEFAULT '{}',
  subtasks JSONB DEFAULT '[]'::jsonb,
  parent_task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  source_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TRIGGER set_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 索引
CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);

-- ============================================================
-- 3. messages 表
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL
    CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'text'
    CHECK (type IN ('text', 'task_card', 'schedule_card', 'achievement', 'system')),
  metadata JSONB DEFAULT '{}'::jsonb,
  conversation_id TEXT NOT NULL,
  parent_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER set_messages_updated_at
  BEFORE UPDATE ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 索引
CREATE INDEX IF NOT EXISTS idx_messages_user_id ON messages(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);

-- ============================================================
-- 4. 行级安全策略 (Row Level Security)
-- ============================================================

-- users 表 RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_select_own ON users
  FOR SELECT
  USING (id = auth.uid());

CREATE POLICY users_update_own ON users
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- tasks 表 RLS
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY tasks_select_own ON tasks
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY tasks_insert_own ON tasks
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY tasks_update_own ON tasks
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY tasks_delete_own ON tasks
  FOR DELETE
  USING (user_id = auth.uid());

-- messages 表 RLS
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY messages_select_own ON messages
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY messages_insert_own ON messages
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY messages_update_own ON messages
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY messages_delete_own ON messages
  FOR DELETE
  USING (user_id = auth.uid());