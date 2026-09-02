-- 贾维斯智能日程管家 - Supabase 数据库初始化
-- 在 Supabase SQL Editor 中执行此脚本

-- 启用 RLS (Row Level Security)
-- 所有表默认启用 RLS，确保数据安全

-- 任务表
CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'in_progress', 'completed', 'cancelled', 'postponed')),
    due_date TIMESTAMPTZ,
    estimated_hours DECIMAL(5,1),
    scheduled_start TIMESTAMPTZ,
    scheduled_end TIMESTAMPTZ,
    importance INTEGER NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
    urgency INTEGER NOT NULL DEFAULT 3 CHECK (urgency BETWEEN 1 AND 5),
    priority_score INTEGER NOT NULL DEFAULT 0,
    category TEXT,
    tags TEXT[] DEFAULT '{}',
    subtasks JSONB DEFAULT '[]',
    parent_task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    source_message_id TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    completed_at TIMESTAMPTZ
);

-- 消息表（对话历史）
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'text' CHECK (type IN ('text', 'task_card', 'schedule_summary')),
    metadata JSONB,
    conversation_id TEXT NOT NULL DEFAULT 'default',
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 用户偏好设置表
CREATE TABLE IF NOT EXISTS user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE,
    display_name TEXT DEFAULT '访客',
    daily_briefing_time TEXT DEFAULT '08:00',
    reminder_default_before INTEGER DEFAULT 24,
    theme TEXT DEFAULT 'dark',
    language TEXT DEFAULT 'zh-CN',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 为所有表启用 RLS
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- 创建 RLS 策略：用户只能访问自己的数据
CREATE POLICY tasks_user_policy ON tasks
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY messages_user_policy ON messages
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY preferences_user_policy ON user_preferences
    FOR ALL USING (user_id = auth.uid());

-- 创建索引以优化查询性能
CREATE INDEX idx_tasks_user_id ON tasks(user_id);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_priority ON tasks(priority_score DESC);
CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_user ON messages(user_id, created_at DESC);

-- 创建 updated_at 自动更新触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_preferences_updated_at BEFORE UPDATE ON user_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
