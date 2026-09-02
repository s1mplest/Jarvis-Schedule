-- 迁移 002: 为 user_preferences 表添加 display_name 字段
-- 如果已经执行过 001_init.sql，请执行此脚本添加缺失的字段

-- 添加 display_name 列（如果不存在）
ALTER TABLE user_preferences
    ADD COLUMN IF NOT EXISTS display_name TEXT DEFAULT '访客';

-- 验证字段已添加
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'user_preferences' AND column_name = 'display_name';
