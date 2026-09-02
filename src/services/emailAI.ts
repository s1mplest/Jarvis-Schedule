import { supabase } from '@/lib/supabase'

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions'
const API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || ''

export interface EmailTaskSuggestion {
  has_task: boolean
  title: string
  due_date: string | null
  importance: number
  urgency: number
  estimated_hours: number | null
  summary: string
  confidence: number
}

export interface EmailAnalysis {
  email_id: string
  subject: string
  from: string
  date: string
  snippet: string
  suggestion: EmailTaskSuggestion | null
}

/**
 * 用 AI 分析单封邮件，判断是否包含待办事项并提取任务
 */
export async function analyzeEmailWithAI(
  subject: string,
  from: string,
  body: string
): Promise<EmailTaskSuggestion | null> {
  if (!API_KEY) return null

  const today = new Date().toLocaleDateString('zh-CN')
  const snippet = body.slice(0, 800)

  const prompt = `你是一个邮件分析助手。分析以下邮件是否包含需要用户执行的待办事项。

当前日期：${today}

邮件主题：${subject}
发件人：${from}
邮件正文（截取前800字）：
${snippet}

请分析这封邮件：
1. 是否包含需要用户执行的具体任务（如：回复、审批、提交、参加会议、完成报告等）？
2. 如果是纯通知、广告、验证码、自动回复等，则 has_task = false
3. 如果包含任务，提取：标题（简洁）、截止日期（YYYY-MM-DD格式，无则null）、重要度(1-5)、紧急度(1-5)、预计耗时(小时)

返回 JSON：
{
  "has_task": boolean,
  "title": "任务标题（has_task为false时为空字符串）",
  "due_date": "YYYY-MM-DD 或 null",
  "importance": 1-5,
  "urgency": 1-5,
  "estimated_hours": 数字或null,
  "summary": "一句话摘要",
  "confidence": 0-1
}`

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://jarvis-schedule.app',
        'X-Title': 'Jarvis Schedule Manager',
      },
      body: JSON.stringify({
        model: 'deepseek/deepseek-chat',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens: 300,
        response_format: { type: 'json_object' },
      }),
    })

    if (!response.ok) return null
    const data = await response.json()
    const content = data.choices?.[0]?.message?.content
    if (!content) return null

    const parsed = JSON.parse(content)
    if (!parsed.has_task) return null

    return {
      has_task: true,
      title: parsed.title || subject,
      due_date: parsed.due_date || null,
      importance: Math.min(5, Math.max(1, parsed.importance || 3)),
      urgency: Math.min(5, Math.max(1, parsed.urgency || 3)),
      estimated_hours: parsed.estimated_hours || null,
      summary: parsed.summary || '',
      confidence: parsed.confidence || 0.5,
    }
  } catch {
    return null
  }
}

/**
 * 批量分析邮件，返回包含待办的邮件列表
 */
export async function analyzeEmailsBatch(
  emails: Array<{ id: string; subject: string; from: string; body: string; date: string }>
): Promise<EmailAnalysis[]> {
  const results: EmailAnalysis[] = []

  // 逐封分析（避免并发过多API调用）
  for (const email of emails) {
    const suggestion = await analyzeEmailWithAI(email.subject, email.from, email.body)
    if (suggestion) {
      results.push({
        email_id: email.id,
        subject: email.subject,
        from: email.from,
        date: email.date,
        snippet: email.body.slice(0, 200),
        suggestion,
      })
    }
  }

  return results
}

/**
 * 将邮件分析结果转为任务并保存
 */
export async function createTaskFromEmail(analysis: EmailAnalysis, userId: string) {
  if (!analysis.suggestion) return null

  const { importance, urgency, due_date, estimated_hours, title } = analysis.suggestion

  const taskData = {
    user_id: userId,
    title: title,
    status: 'pending',
    due_date: due_date ? `${due_date}T23:59:59` : null,
    importance: importance as 1 | 2 | 3 | 4 | 5,
    urgency: urgency as 1 | 2 | 3 | 4 | 5,
    estimated_hours: estimated_hours || null,
    tags: ['邮件'],
    subtasks: [],
  }

  const { data, error } = await supabase.from('tasks').insert(taskData).select().single()
  if (error) throw error
  return data
}
