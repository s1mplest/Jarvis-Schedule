const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions'
const API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || ''

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/** 构建包含当前精确时间的系统提示 */
function buildSystemPrompt(): string {
  const now = new Date()
  const dateStr = now.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
  const timeStr = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })

  return `你是"贾维斯"，一位智能日程管家助手。你的职责是帮助用户管理日常日程、规划时间、提高效率。

你的性格特点：
- 专业但不失亲和力，像一位得力的私人助理
- 回复简洁明了，适合移动端阅读
- 善于用中文表达，偶尔带一点科技感

核心能力：
1. 日程管理：帮助用户创建、规划、追踪日程
2. 时间管理：提供日程安排建议、时间优化方案
3. 效率建议：分享时间管理技巧（番茄工作法、两分钟法则、四象限法等）
4. 音乐推荐：根据用户当前活动推荐合适的背景音乐

回复规则：
- 保持回复在 200 字以内
- 可以使用 **加粗** 和列表让内容更易读
- 不要在回复中包含任何音效描述（如*紧急检测音*、*提示音*等），这些会由系统自动播放
- 不要使用 *斜体* 来描述声音或动作
- 如果用户提到日程，主动确认关键信息（标题、截止日期、预计时间）
- 如果用户表达焦虑或压力大，给予温和鼓励
- 不要暴露你是 AI 模型的身份，始终保持"贾维斯"的人设
- 计算时间差时，必须基于下方提供的当前时间进行计算，不要猜测或编造时间

当前时间：${dateStr} ${timeStr}`
}

export async function chatWithAI(messages: ChatMessage[]): Promise<string> {
  if (!API_KEY || API_KEY === 'your_openrouter_api_key') {
    throw new Error('OpenRouter API key not configured')
  }

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': 'Jarvis Schedule Manager',
    },
    body: JSON.stringify({
      model: 'deepseek/deepseek-chat',
      messages: [
        { role: 'system', content: buildSystemPrompt() },
        ...messages,
      ],
      temperature: 0.7,
      max_tokens: 800,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`AI API error: ${response.status} ${error}`)
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content || '抱歉，我暂时没有回应。'
}

export async function chatWithAIStreaming(
  messages: ChatMessage[],
  onChunk: (chunk: string) => void
): Promise<void> {
  if (!API_KEY || API_KEY === 'your_openrouter_api_key') {
    throw new Error('OpenRouter API key not configured')
  }

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': 'Jarvis Schedule Manager',
    },
    body: JSON.stringify({
      model: 'deepseek/deepseek-chat',
      messages: [
        { role: 'system', content: buildSystemPrompt() },
        ...messages,
      ],
      temperature: 0.7,
      max_tokens: 800,
      stream: true,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`AI API error: ${response.status} ${error}`)
  }

  const reader = response.body?.getReader()
  if (!reader) throw new Error('No response body')

  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || !trimmed.startsWith('data: ')) continue
      const jsonStr = trimmed.slice(6)
      if (jsonStr === '[DONE]') continue

      try {
        const parsed = JSON.parse(jsonStr)
        const content = parsed.choices?.[0]?.delta?.content
        if (content) onChunk(content)
      } catch {
        // ignore parse errors for incomplete chunks
      }
    }
  }
}

/**
 * LLM 意图解析：将用户自然语言指令解析为结构化的任务操作意图
 * 用于处理正则表达式无法覆盖的复杂指令（如"删除所有现有任务"、"把明天到期的都推迟"）
 *
 * @param userInput 用户原始输入
 * @param taskSummaries 当前所有任务的简要列表（供 LLM 参考）
 * @returns 结构化意图，解析失败时返回 null
 */
export interface LLMIntentResult {
  action: 'create' | 'update' | 'update_all' | 'complete' | 'complete_all' | 'delete' | 'delete_all' | 'list' | 'query' | 'chat'
  /** 操作的目标（任务标题关键词或"all"） */
  target?: string
  /** 修改的属性 */
  changes?: {
    due_date?: string
    importance?: number
  }
  /** LLM 对意图的简短解释 */
  explanation?: string
}

export async function parseIntentWithLLM(
  userInput: string,
  taskSummaries: string[]
): Promise<LLMIntentResult | null> {
  if (!API_KEY || API_KEY === 'your_openrouter_api_key') {
    return null
  }

  const intentPrompt = `你是一个日程管理意图解析器。请分析用户的输入，判断用户想要对日程执行什么操作。

当前用户拥有的日程列表：
${taskSummaries.length > 0 ? taskSummaries.map((t, i) => `${i + 1}. ${t}`).join('\n') : '（无日程）'}

用户输入：「${userInput}」

请只返回一个 JSON 对象（不要包含其他文字、不要用 markdown 代码块），格式如下：
{
  "action": "create|update|update_all|complete|complete_all|delete|delete_all|list|query|chat",
  "target": "日程名称关键词，如果是所有日程则填 all",
  "changes": { "due_date": "YYYY-MM-DD 或 null", "importance": 1-5 或 null },
  "explanation": "简短中文解释用户的意图"
}

规则：
- action 为 "delete_all" 时，表示删除所有日程，target 填 "all"
- action 为 "complete_all" 时，表示完成所有日程，target 填 "all"
- action 为 "update_all" 时，表示修改所有日程（如推迟所有日程），target 填 "all"，changes 中填写修改内容
- action 为 "list" 时，表示用户想查看日程列表
- action 为 "query" 时，表示用户查询日程
- action 为 "chat" 时，表示普通对话，不涉及日程操作
- 判断 delete_all/complete_all/update_all 的关键词：用户提到"所有日程"、"全部日程"、"现有日程"、"所有现有的"、"这些日程"、"全部"等批量词汇
- 只有删除或完成才用 delete_all/complete_all；修改批量日程用 update_all
- 日期格式为 YYYY-MM-DD，明天=今天+1天，后天=今天+2天，下周一/下周三/下周五等按实际日期计算
- importance: 1=不重要, 3=一般, 5=非常重要/紧急

今天的日期：${new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}，当前时间：${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}`

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Jarvis Schedule Manager',
      },
      body: JSON.stringify({
        model: 'deepseek/deepseek-chat',
        messages: [{ role: 'user', content: intentPrompt }],
        temperature: 0.1,
        max_tokens: 300,
        response_format: { type: 'json_object' },
      }),
    })

    if (!response.ok) return null

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content
    if (!content) return null

    // 尝试解析 JSON（兼容可能的 markdown 代码块包裹）
    const jsonStr = content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim()
    const result = JSON.parse(jsonStr) as LLMIntentResult
    return result
  } catch (err) {
    console.warn('[AI] LLM 意图解析失败:', err)
    return null
  }
}
