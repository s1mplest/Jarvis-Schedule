import { chatWithAI } from './ai'
import type { PlayHistoryItem } from '@/stores/musicStore'

export interface MusicRecommendation {
  scene: string
  description: string
  tracks: { name: string; artist?: string; reason?: string }[]
  playlists?: { name: string; platform: string }[]
}

/** 音乐推荐的额外上下文参数 */
export interface MusicContext {
  playHistory: PlayHistoryItem[]
  preferredGenres: string[]
}

const MUSIC_SYSTEM_PROMPT = `你是一位音乐推荐专家。根据用户的工作/活动场景，推荐合适的背景音乐。

要求：
1. 推荐 3-5 首具体的歌曲（包含歌名和歌手）
2. 简要说明为什么这些音乐适合当前场景
3. 推荐 1-2 个适合的歌单/播放列表名称（可选）
4. 回复格式使用 Markdown，保持简洁

格式示例：
🎵 **场景：专注编程**

为你推荐以下音乐：

1. **歌名** - 歌手
   适合原因...
2. **歌名** - 歌手
   ...

📀 推荐歌单：
- 歌单名称（平台）
`;

/**
 * 使用 AI 生成个性化音乐推荐（支持用户偏好上下文）
 * @param scene 场景描述
 * @param context 可选的用户偏好上下文（播放历史、偏好标签）
 */
export async function getAIRecommendation(
  scene: string,
  context?: MusicContext
): Promise<string> {
  // 根据用户偏好构建额外的上下文信息
  let preferenceHint = ''
  if (context) {
    const { playHistory, preferredGenres } = context

    if (preferredGenres.length > 0) {
      preferenceHint += `\n\n用户偏好信息：用户最近常听的音乐风格/歌手包括 ${preferredGenres.join('、')}。`
    }

    if (playHistory.length > 0) {
      // 取最近 5 条播放记录作为参考
      const recent = playHistory.slice(0, 5)
      const recentDesc = recent.map((item) => `${item.name} - ${item.artist}`).join('、')
      preferenceHint += `\n用户最近的播放记录：${recentDesc}。请尽量推荐与用户偏好相关但适合"${scene}"场景的歌曲。`
    }
  }

  const messages = [
    { role: 'system' as const, content: MUSIC_SYSTEM_PROMPT + preferenceHint },
    { role: 'user' as const, content: `请为我推荐适合"${scene}"时听的音乐。` },
  ]
  return await chatWithAI(messages)
}

/**
 * 本地硬编码推荐（作为 AI 不可用时的后备）
 */
export function getLocalRecommendation(keywords: string[]): string {
  const kw = keywords.map((k) => k.toLowerCase())

  if (kw.includes('周杰伦')) {
    return '🎵 为你推荐周杰伦的经典歌曲：\n• 晴天\n• 稻香\n• 七里香\n\n这些歌曲旋律优美，适合工作或放松时聆听。'
  }
  if (kw.includes('林俊杰')) {
    return '🎵 为你推荐林俊杰的热门歌曲：\n• 江南\n• 曹操\n• 她说\n\n这些歌曲节奏舒缓，非常适合专注时播放。'
  }
  if (kw.some((k) => ['coding', 'focus', '代码', '编程', '写代码'].includes(k))) {
    return '🎵 为你推荐专注编程时的音乐：\n• Lofi Hip Hop（beats to relax/study to）\n• Synthwave 合成器浪潮\n• Hans Zimmer 电影原声\n\n这些音乐节奏稳定、没有歌词干扰，能帮助你保持心流状态。\n\n📀 推荐歌单：\n- Lofi Girl（YouTube/Spotify）\n- 编程专注音乐（网易云音乐）'
  }
  if (kw.some((k) => ['study', 'reading', '学习', '阅读', '看书'].includes(k))) {
    return '🎵 为你推荐学习阅读时的音乐：\n• 古典音乐：莫扎特、巴赫、维瓦尔第\n• 轻钢琴曲：久石让、Yiruma、Ludovico Einaudi\n• 自然白噪音：雨声、森林、海浪\n\n这些音乐有助于提升专注力和记忆力。\n\n📀 推荐歌单：\n- 深度学习背景音（网易云音乐）\n- Classical Focus（Spotify/Apple Music）'
  }
  if (kw.some((k) => ['relax', 'chill', '休息', '放松', '冥想'].includes(k))) {
    return '🎵 为你推荐放松时的音乐：\n• 轻音乐与自然白噪音\n• 咖啡馆环境音\n• 雨声 + 钢琴曲\n• ASMR / 冥想音乐\n\n让身心放松，恢复能量。\n\n📀 推荐歌单：\n- 放松时刻（网易云音乐）\n- Peaceful Piano（Spotify）'
  }
  if (kw.some((k) => ['sport', 'workout', '运动', '锻炼', '健身'].includes(k))) {
    return '🎵 为你推荐运动时的音乐：\n• 电子舞曲：Avicii, Martin Garrix, The Chainsmokers\n• 摇滚：Linkin Park, Imagine Dragons\n• 嘻哈：Eminem, Kanye West\n\n高 BPM 的音乐能提升运动表现和动力。\n\n📀 推荐歌单：\n- Beast Mode（Spotify/Apple Music）\n- 运动节奏（网易云音乐）'
  }
  if (kw.some((k) => ['write', 'writing', '写作', '写报告', '写文档'].includes(k))) {
    return '🎵 为你推荐写作时的音乐：\n• 电影原声：Hans Zimmer, John Williams\n• 后摇：Explosions in the Sky, Sigur Rós\n• 爵士：Miles Davis, Bill Evans\n\n富有情感但不抢注意力的音乐，能激发创作灵感。\n\n📀 推荐歌单：\n- 写作灵感（网易云音乐）\n- Deep Focus（Spotify）'
  }
  if (kw.some((k) => ['meeting', '会议', '开会', '讨论'].includes(k))) {
    return '🎵 会议前等待或短暂休息时的音乐：\n• 轻爵士：Chet Baker, Bossa Nova\n• 轻古典：德彪西、萨蒂\n• 氛围电子：Brian Eno\n\n轻松但不散漫，帮助保持清醒和专注。\n\n📀 推荐歌单：\n- 工作轻音乐（网易云音乐）\n- Focus Jazz（Spotify）'
  }

  // 默认推荐
  return '🎵 为你推荐一些适合专注的音乐：\n• Lofi Hip Hop - 放松身心，保持专注\n• 轻音乐与钢琴曲 - 无歌词干扰\n• 自然白噪音 - 雨声、森林、海浪\n\n你可以在音乐平台搜索以上关键词找到合适的歌单。\n\n📀 推荐歌单：\n- Deep Focus（Spotify）\n- 学习工作纯音乐（网易云音乐）'
}

/**
 * 获取音乐推荐（优先使用 AI，后备使用本地）
 * @param scene 场景描述
 * @param keywords 关键词
 * @param context 可选的用户偏好上下文
 */
export async function getMusicRecommendation(
  scene: string,
  keywords: string[],
  context?: MusicContext
): Promise<string> {
  try {
    return await getAIRecommendation(scene, context)
  } catch {
    return getLocalRecommendation(keywords)
  }
}
