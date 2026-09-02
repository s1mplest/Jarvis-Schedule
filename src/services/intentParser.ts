export type IntentType =
  | 'create_task'
  | 'query_schedule'
  | 'update_task'
  | 'complete_task'
  | 'delete_task'
  | 'delete_all_tasks'
  | 'complete_all_tasks'
  | 'list_tasks'
  | 'get_advice'
  | 'recommend_music'
  | 'search_music'
  | 'play_music'
  | 'play_music_by_index'
  | 'like_music'
  | 'dislike_music'
  | 'start_flow'  // 心流状态
  | 'query_time'  // 查询当前时间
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
    scene?: string
    /** 任务关键词（用于模糊匹配已有任务） */
    task_keywords?: string
    /** 新的截止日期（修改任务时） */
    new_due_date?: string
    /** 新的重要度（修改任务时） */
    new_importance?: number
    /** 是否批量操作所有任务 */
    is_all?: boolean
    /** 音乐查询关键词（播放音乐时） */
    music_query?: string
    /** 具体时间（HH:mm 格式，如 "14:30"） */
    due_time?: string
    /** 播放列表中的第几首（从1开始） */
    music_index?: number
    /** 心流状态时长（分钟） */
    flow_duration?: number
  }
}

// 常用关键词映射
const PATTERNS: { regex: RegExp; intent: IntentType; priority: number }[] = [
  // 创建任务
  { regex: /(?:要|需要|得|必须|打算|计划).{1,30}(?:交|写|做|完成|准备|提交|发|汇报)/, intent: 'create_task', priority: 10 },
  { regex: /(?:周五前|下周一|下周三|明天|后天|下个月|月底).{1,20}(?:交|写|做|完成|提交)/, intent: 'create_task', priority: 9 },
  { regex: /^(?:创建|新建|添加|记|加|安排).{1,20}(?:任务|事项|待办|提醒|日程|日程安排|会议|面试)/, intent: 'create_task', priority: 8 },
  { regex: /(?:大概|需要|预计|约).{0,5}(?:需要|要花).{0,5}(?:小时|分钟|天)/, intent: 'create_task', priority: 7 },
  // "下周3下午我有个面试" / "明天有个会议" 等自然表达
  { regex: /(?:有个|有场|要去|要参加).{1,20}(?:面试|会议|考试|聚会|约会|活动|课程|培训|讲座)/, intent: 'create_task', priority: 9 },
  { regex: /(?:下周|本周|明天|后天|今天).{0,10}(?:下午|上午|晚上|早上).{0,10}(?:有个|有场|要去|要参加|有).{0,15}(?:面试|会议|考试|聚会|约会|活动|课程|培训|讲座)/, intent: 'create_task', priority: 10 },

  // 查询日程
  { regex: /^(?:今天|明天|后天|这周|本周|下周).{0,10}(?:安排|日程|计划|任务|要做什么|有什么事)/, intent: 'query_schedule', priority: 8 },
  { regex: /(?:我).{0,5}(?:有什么|有哪些).{0,10}(?:安排|任务|事|待办|日程)/, intent: 'query_schedule', priority: 7 },
  { regex: /^(?:查|看|查看|显示|展示).{0,10}(?:日程|任务|计划|安排)/, intent: 'query_schedule', priority: 6 },

  // 更新/修改任务
  { regex: /(?:改|修改|调整|推迟|提前|移到|延长).{1,30}(?:任务|会议|事项|安排|日程|截止|时间|日期)/, intent: 'update_task', priority: 8 },
  { regex: /(?:把).{1,20}(?:改到|移到|改为|调整到|推迟到|提前到)/, intent: 'update_task', priority: 7 },
  { regex: /(?:推迟|延后|延长).{1,15}(?:到|至)?/, intent: 'update_task', priority: 6 },
  { regex: /(?:改).{0,5}(?:重要度|优先级|紧急)/, intent: 'update_task', priority: 7 },

  // 完成任务
  { regex: /^(?:我)?(?:完成|做完|搞定|做好|写完了|写好了|交了).{1,20}(?:了|的)/, intent: 'complete_task', priority: 8 },
  { regex: /^(?:标记).{1,20}(?:完成|已做)/, intent: 'complete_task', priority: 7 },
  { regex: /^(?:完成了|做完了|搞定了).{1,20}/, intent: 'complete_task', priority: 8 },

  // 删除任务
  { regex: /^(?:取消|删除|移除|去掉|删掉).{1,30}(?:任务|会议|事项|安排|日程)/, intent: 'delete_task', priority: 8 },
  { regex: /^(?:取消|删除|移除|去掉|删掉).{1,20}$/, intent: 'delete_task', priority: 6 },

  // 批量删除所有任务（高优先级，支持多种表达方式）
  { regex: /^(?:删除|清空|清除|移除|去掉|删掉|去掉|抹掉|销毁)(?:所有|全部|现有的?|现在所有的?|全部现有的?|所有现有的?|所有现在有的?)(?:的)?(?:任务|事项|待办|安排|活|活儿|事情)/, intent: 'delete_all_tasks', priority: 12 },
  { regex: /^(?:删除|清空|清除|移除|去掉|删掉|抹掉|销毁).{0,5}(?:所有|全部|现有).{0,3}(?:任务|事项|待办|安排|活|活儿|事情)/, intent: 'delete_all_tasks', priority: 11 },
  { regex: /^(?:清空|清除)(?:任务|事项|待办|安排)(?:列表|清单)?/, intent: 'delete_all_tasks', priority: 11 },
  { regex: /^(?:把)?(?:所有|全部|现有的?)(?:的)?(?:任务|事项|待办|安排|活|活儿|事情)(?:都)?(?:删除|移除|清掉|去掉|清空|删掉|抹掉)/, intent: 'delete_all_tasks', priority: 12 },
  { regex: /^(?:删除|清空|清除|移除|去掉|删掉)(?:任务|事项|待办|安排)(?:列表|清单|全部|所有)?/, intent: 'delete_all_tasks', priority: 10 },

  // 批量完成所有任务
  { regex: /^(?:完成|做完|搞定|标记完成|标记为完成|设为完成)(?:所有|全部|现有|现在所有的?|全部现有的?)(?:的)?(?:任务|事项|待办|安排|活|活儿|事情)/, intent: 'complete_all_tasks', priority: 12 },
  { regex: /^(?:完成|做完|搞定|标记完成).{0,5}(?:所有|全部|现有).{0,3}(?:任务|事项|待办|安排|活|活儿|事情)/, intent: 'complete_all_tasks', priority: 11 },
  { regex: /^(?:把)?(?:所有|全部|现有的?)(?:的)?(?:任务|事项|待办|安排|活|活儿|事情)(?:都)?(?:标记为|设为)?(?:完成|已完|做完|搞定)/, intent: 'complete_all_tasks', priority: 12 },

  // 列出所有任务
  { regex: /^(?:列出|显示|看看|查看|有哪些)(?:所有|全部)?(?:的)?(?:任务|事项|待办|安排|日程)(?:列表|清单)?/, intent: 'list_tasks', priority: 9 },
  { regex: /^(?:我)(?:现在)?(?:有|还有)(?:哪些|多少)(?:任务|事项|待办|安排|日程)/, intent: 'list_tasks', priority: 9 },

  // 寻求建议
  { regex: /(?:接下来|然后|之后|下一步).{0,5}(?:该|要|应该|可以).{0,5}(?:做什么|干嘛|怎么办)/, intent: 'get_advice', priority: 7 },
  { regex: /^(?:我)?(?:建议|推荐|有什么建议|有什么推荐)/, intent: 'get_advice', priority: 6 },

  // 音乐推荐
  { regex: /(?:推荐|放|来点|听点|播放).{1,20}(?:音乐|歌|歌曲|BGM|bgm|纯音乐|白噪音)/, intent: 'recommend_music', priority: 9 },
  { regex: /(?:适合|写代码|看书|学习|工作|放松|休息).{0,10}(?:听|音乐|歌)/, intent: 'recommend_music', priority: 8 },
  { regex: /(?:推荐|找|搜|搜索).{1,20}(?:周杰伦|林俊杰|陈奕迅|歌单|专辑)/, intent: 'search_music', priority: 7 },

  // 直接播放指定歌曲/歌手（play_music 优先级最高，匹配"播放+歌名/歌手"）
  { regex: /^(?:播放|放|帮我放|给我放|来一首|来首|听一?首).{2,30}$/, intent: 'play_music', priority: 10 },
  { regex: /^(?:播放|放).{2,30}(?:这首歌|那首歌|的?歌)$/, intent: 'play_music', priority: 10 },
  { regex: /(?:我想听|我要听|想听|要听).{2,20}$/, intent: 'play_music', priority: 9 },

  // 喜欢当前音乐 / 收藏
  { regex: /^(?:我)?(?:喜欢|收藏|爱)(?:这)?(?:首歌|这首歌|音乐|歌|的?)/, intent: 'like_music', priority: 9 },
  { regex: /(?:这首|这首歌|这首歌?|音乐).{0,5}(?:不错|好听|棒|赞|优秀)/, intent: 'like_music', priority: 8 },
  { regex: /^(?:收藏|加到?|添加到?).{0,10}(?:喜欢|收藏|歌单|最爱)/, intent: 'like_music', priority: 8 },

  // 不喜欢 / 换一首
  { regex: /^(?:换一首|下一首|跳过|切歌|不要这首)/, intent: 'dislike_music', priority: 9 },
  { regex: /(?:不喜欢|不爱听|不想听|难听|不好听).{0,5}(?:这|这首|这首歌)?/, intent: 'dislike_music', priority: 8 },
  { regex: /(?:这首|这首歌).{0,5}(?:不好听|不想听|太难听|一般般)/, intent: 'dislike_music', priority: 7 },

  // 播放列表中的第N首（优先级最高，需在 play_music 之前匹配）
  { regex: /^(?:播放|放|听|来|选)(?:第)?(\d+)(?:首|个|个歌|首歌)/, intent: 'play_music_by_index', priority: 13 },
  { regex: /^(?:播放|放|听)(?:第)?([一二三四五六七八九十])(?:首|个)/, intent: 'play_music_by_index', priority: 13 },

  // 心流状态 / 番茄钟
  { regex: /^(?:开始|启动|进入|开启|来个|来一个)(?:心流|番茄钟|专注|专注模式|心流状态|focus)/, intent: 'start_flow', priority: 11 },
  { regex: /^(?:心流|番茄钟|专注模式|focus)$/, intent: 'start_flow', priority: 10 },
  { regex: /(?:开始|进入|启动)(\d+)(?:分钟)?(?:的)?(?:心流|专注|番茄|focus)/, intent: 'start_flow', priority: 12 },

  // 查询当前时间
  { regex: /^(?:现在|当前|请问)?(?:几点|几点了|什么时间|什么时刻|现在时间)/, intent: 'query_time', priority: 10 },
  { regex: /^(?:看一?下|告诉我)?(?:现在)?(?:的)?(?:时间|几点)/, intent: 'query_time', priority: 9 },
]

// 日期提取
function getNextWeekdayDate(targetDay: number): string {
  const d = new Date()
  const currentDay = d.getDay()
  const diff = (targetDay - currentDay + 7) % 7 || 7
  d.setDate(d.getDate() + diff)
  return d.toISOString().split('T')[0]
}

const DATE_PATTERNS: { regex: RegExp; getDate: () => string }[] = [
  { regex: /大后天/, getDate: () => { const d = new Date(); d.setDate(d.getDate() + 3); return d.toISOString().split('T')[0] } },
  { regex: /后天/, getDate: () => { const d = new Date(); d.setDate(d.getDate() + 2); return d.toISOString().split('T')[0] } },
  { regex: /明天/, getDate: () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().split('T')[0] } },
  // 下周X（支持中文和阿拉伯数字）
  { regex: /下周[日天]|下周[07]/, getDate: () => getNextWeekdayDate(0) },
  { regex: /下周六|下周6/, getDate: () => getNextWeekdayDate(6) },
  { regex: /下周五|下周5/, getDate: () => getNextWeekdayDate(5) },
  { regex: /下周四|下周4/, getDate: () => getNextWeekdayDate(4) },
  { regex: /下周三|下周3/, getDate: () => getNextWeekdayDate(3) },
  { regex: /下周二|下周2/, getDate: () => getNextWeekdayDate(2) },
  { regex: /下周一|下周1/, getDate: () => getNextWeekdayDate(1) },
  // 本周X
  { regex: /本周[日天]/, getDate: () => getNextWeekdayDate(0) },
  { regex: /本周六/, getDate: () => getNextWeekdayDate(6) },
  { regex: /本周五/, getDate: () => getNextWeekdayDate(5) },
  { regex: /本周四/, getDate: () => getNextWeekdayDate(4) },
  { regex: /本周三/, getDate: () => getNextWeekdayDate(3) },
  { regex: /本周二/, getDate: () => getNextWeekdayDate(2) },
  { regex: /本周一/, getDate: () => getNextWeekdayDate(1) },
  // 周X（本周内，放在下周之后避免误匹配）
  { regex: /周五前/, getDate: () => getNextWeekdayDate(5) },
  { regex: /周日|周天/, getDate: () => getNextWeekdayDate(0) },
  { regex: /周六/, getDate: () => getNextWeekdayDate(6) },
  { regex: /周五/, getDate: () => getNextWeekdayDate(5) },
  { regex: /周四/, getDate: () => getNextWeekdayDate(4) },
  { regex: /周三/, getDate: () => getNextWeekdayDate(3) },
  { regex: /周二/, getDate: () => getNextWeekdayDate(2) },
  { regex: /周一/, getDate: () => getNextWeekdayDate(1) },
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

// 时间段提取（将"下午3点"等转为 HH:mm 格式）
function extractTimeOfDay(text: string): string | undefined {
  // 匹配 "下午3点"、"上午10点"、"晚上8点半"、"下午3:30"、"3点" 等
  const timeMatch = text.match(/(上午|下午|晚上|早上|中午|傍晚)?\s*(\d{1,2})[:点](\d{1,2})?(分)?(半)?/)
  if (timeMatch) {
    let hour = parseInt(timeMatch[2])
    const minute = timeMatch[5] ? 30 : (timeMatch[3] ? parseInt(timeMatch[3]) : 0)
    const period = timeMatch[1]

    if (period === '下午' && hour < 12) hour += 12
    else if (period === '晚上' && hour < 12) hour += 12
    else if (period === '中午' && hour < 12) hour += 12
    else if (period === '傍晚' && hour < 12) hour += 12
    else if (!period && hour >= 1 && hour <= 11) {
      // 无时间段前缀（如"3点有个会议"）：根据当前时间智能判断
      // 如果该时间在今天已经过了，则视为下午（+12）
      const now = new Date()
      if (hour <= now.getHours() - 12 || (hour <= 12 && now.getHours() >= 12 && hour < 12)) {
        hour += 12
      }
    }

    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    }
  }

  // 只有时间段没有具体小时：下午→14:00, 上午→09:00, 晚上→19:00, 早上→08:00, 中午→12:00
  if (/下午/.test(text) && !timeMatch) return '14:00'
  if (/上午/.test(text) && !timeMatch) return '09:00'
  if (/晚上/.test(text) && !timeMatch) return '19:00'
  if (/早上/.test(text) && !timeMatch) return '08:00'
  if (/中午/.test(text) && !timeMatch) return '12:00'
  if (/傍晚/.test(text) && !timeMatch) return '17:00'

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

  if (intent === 'create_task') {
    // 对于自然语言事件描述（如"下周3下午我有个面试"），提取事件类型作为标题
    const eventMatch = trimmed.match(/(?:面试|会议|考试|聚会|约会|活动|课程|培训|讲座|答辩|汇报|出差|出行|航班|约诊|看诊|体检)/)
    if (eventMatch && /(?:有个|有场|要去|要参加|有)/.test(trimmed)) {
      extracted.title = eventMatch[0]
    } else {
      // 常规标题提取
      let title = trimmed
        .replace(/^(?:我)?(?:要|需要|得|必须|打算|计划|在)?/, '')
        .replace(/(?:在|于)?\d{1,2}月?\d{1,2}日?(?:前|之前|左右)?/, '')
        .replace(/(?:大概|需要|预计|约).{0,5}(?:需要|要花).{0,5}(?:\d+)\s*(?:小时|分钟|天)/, '')
        .trim()
      if (title) extracted.title = title
    }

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

    // 提取具体时间（如"下午3点"、"上午10点半"、"3点"）
    const timeOfDay = extractTimeOfDay(trimmed)
    if (timeOfDay) extracted.due_time = timeOfDay

    // 如果有具体时间但没有日期，默认为今天
    if (timeOfDay && !extracted.due_date) {
      extracted.due_date = new Date().toISOString().split('T')[0]
    }
  }

  if (intent === 'query_schedule' || intent === 'get_advice') {
    extracted.query = trimmed
  }

  // 提取任务关键词（用于 update/complete/delete 时模糊匹配已有任务）
  if (intent === 'update_task' || intent === 'complete_task' || intent === 'delete_task') {
    // 去掉指令词，提取任务关键词
    let keywords = trimmed
      .replace(/^(?:把|将|帮我把|请)?/, '')
      .replace(/(?:改到|移到|改为|调整到|推迟到|提前到|延后到|延长到|修改|调整|推迟|提前|延后|延长|改|移|取消|删除|移除|去掉|删掉|完成|做完|搞定|做好|标记|已做)/g, '')
      .replace(/(?:任务|会议|事项|安排|截止|时间|日期|重要度|优先级|紧急|的|了|吧|哦|呢|啊)/g, '')
      .replace(/(?:明天|后天|今天|下周一|下周三|下周五|周五前|下个月|月底)/g, '')
      .replace(/(?:很重要|非常重要|重要|关键|紧急|优先|比较重要|有点重要|不太重要|小事情|随便)/g, '')
      .replace(/\d{1,2}月?\d{1,2}日?/g, '')
      .replace(/\s+/g, ' ')
      .trim()

    // 如果提取出的关键词是批量词（所有/全部/现有等），转为批量操作意图
    if (/^(?:所有|全部|现有的?|现在所有的?|全部现有的?|所有现有的?|这些|那些|全部都|所有都)$/.test(keywords)) {
      if (intent === 'delete_task') return { type: 'delete_all_tasks', confidence: 0.9, extracted: { is_all: true } }
      if (intent === 'complete_task') return { type: 'complete_all_tasks', confidence: 0.9, extracted: { is_all: true } }
    }

    if (keywords) extracted.task_keywords = keywords

    // 提取新的截止日期
    for (const dp of DATE_PATTERNS) {
      if (dp.regex.test(trimmed)) {
        extracted.new_due_date = dp.getDate()
        break
      }
    }

    // 提取新的重要度
    const newImportance = extractImportance(trimmed)
    if (newImportance) extracted.new_importance = newImportance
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

  // 提取播放音乐的歌曲名/歌手名
  if (intent === 'play_music') {
    const query = trimmed
      .replace(/^(?:播放|放|帮我放|给我放|来一首|来首|听一?首|我想听|我要听|想听|要听)/, '')
      .replace(/(?:这首歌|那首歌|的?歌|音乐|歌曲)$/, '')
      .replace(/(?:的|吧|呢|啊|哦)$/, '')
      .trim()
    extracted.music_query = query || '热门歌曲'
    extracted.keywords = [query || '热门歌曲']
  }

  // 提取播放列表中的第N首
  if (intent === 'play_music_by_index') {
    const numMatch = trimmed.match(/(\d+)/)
    if (numMatch) {
      extracted.music_index = parseInt(numMatch[1])
    } else {
      // 中文数字转换
      const cnNumMap: Record<string, number> = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 }
      const cnMatch = trimmed.match(/([一二三四五六七八九十])/)
      if (cnMatch && cnNumMap[cnMatch[1]]) {
        extracted.music_index = cnNumMap[cnMatch[1]]
      }
    }
  }

  // 心流状态：提取时长
  if (intent === 'start_flow') {
    const durationMatch = trimmed.match(/(\d+)\s*分钟/)
    if (durationMatch) {
      extracted.flow_duration = parseInt(durationMatch[1])
    }
  }

  // 批量操作标记
  if (intent === 'delete_all_tasks' || intent === 'complete_all_tasks') {
    extracted.is_all = true
  }

  return { type: intent, confidence, extracted }
}
