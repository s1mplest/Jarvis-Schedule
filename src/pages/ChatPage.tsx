import { useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Header } from '@/components/Header'
import { InputBar } from '@/components/InputBar'
import { ChatBubble } from '@/components/ChatBubble'
import { useChatStore } from '@/stores/chatStore'
import { useTaskStore } from '@/stores/taskStore'
import { useMusicStore } from '@/stores/musicStore'
import { useFlowStateStore } from '@/stores/flowStateStore'
import { parseIntent } from '@/services/intentParser'
import { chatWithAI, parseIntentWithLLM, type LLMIntentResult } from '@/services/ai'
import { getMusicRecommendation } from '@/services/music'
import { searchSongs, getSongDetail, findFirstPlayableSong, type NetSong } from '@/services/neteaseMusic'
import { playMessageSound, playTaskSound, playErrorSound } from '@/services/sound'
import { showNotification, requestNotificationPermission } from '@/services/notification'
import type { Message } from '@/types/message'
import type { CreateTaskInput } from '@/types/task'

export default function ChatPage() {
  const { messages, addMessage, generateId, setLoading, isLoading } = useChatStore()
  const taskStore = useTaskStore()
  const musicStore = useMusicStore()
  const flowStateStore = useFlowStateStore()
  const navigate = useNavigate()
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // 首次用户交互时请求通知权限
  useEffect(() => {
    const handleFirstInteraction = () => {
      requestNotificationPermission()
      document.removeEventListener('click', handleFirstInteraction)
      document.removeEventListener('keydown', handleFirstInteraction)
    }
    document.addEventListener('click', handleFirstInteraction, { once: true })
    document.addEventListener('keydown', handleFirstInteraction, { once: true })
    return () => {
      document.removeEventListener('click', handleFirstInteraction)
      document.removeEventListener('keydown', handleFirstInteraction)
    }
  }, [])

  const addAssistantMessage = (content: string, metadata?: Message['metadata']) => {
    const msg: Message = {
      id: generateId(),
      user_id: 'system',
      role: 'assistant',
      content,
      type: 'text',
      metadata,
      conversation_id: 'default',
      created_at: new Date().toISOString(),
    }
    addMessage(msg)
    // 播放提示音
    if (metadata?.task_id) {
      playTaskSound()
    } else {
      playMessageSound()
    }
  }

  /** 搜索歌曲并自动播放第一首可播放的歌曲 */
  const searchAndPlayMusic = async (query: string): Promise<{ songs: NetSong[]; played: boolean; songName?: string }> => {
    const searchResults = await searchSongs(query, 8)
    if (searchResults.length === 0) {
      return { songs: [], played: false }
    }

    // 获取封面等详情
    const ids = searchResults.map((s) => s.id)
    let details: NetSong[] = []
    try {
      details = await getSongDetail(ids)
    } catch {
      // 详情获取失败不影响播放
    }
    const songs: NetSong[] = searchResults.map((s) => {
      const d = details.find((d) => d.id === s.id)
      return d ? { ...s, picUrl: d.picUrl, album: d.album } : s
    })

    // 尝试找到第一首可播放的歌曲并自动播放
    try {
      const playable = await findFirstPlayableSong(songs)
      if (playable) {
        // 将已获取的播放地址直接传给 store，避免 MusicPlayer 重复请求
        musicStore.playSong(playable.song, songs, playable.url)
        return { songs, played: true, songName: playable.song.name }
      }
    } catch {
      // 自动播放失败，仍然返回歌曲列表供手动播放
    }

    return { songs, played: false }
  }

  const handleSend = async (text: string) => {
    const userMsg: Message = {
      id: generateId(),
      user_id: 'local',
      role: 'user',
      content: text,
      type: 'text',
      conversation_id: 'default',
      created_at: new Date().toISOString(),
    }
    addMessage(userMsg)
    setLoading(true)

    let aiContext = ''
    let localReply = ''
    let replyMetadata: Message['metadata'] = undefined

    try {
      const intent = parseIntent(text)

      switch (intent.type) {
        case 'create_task': {
          const { title, due_date, due_time, estimated_hours, importance } = intent.extracted ?? {}
          if (!title) {
            aiContext = '用户想要创建日程，但没有提供明确的日程名称。请友好地询问日程的具体内容。'
            break
          }

          // 如果缺少截止日期或重要度，先让 AI 主动询问补充信息
          if (!due_date) {
            aiContext = `用户想要创建日程"${title}"，但没有提供截止日期/时间。请友好地询问用户这个日程什么时候需要完成或参加。回复要简短自然，像朋友聊天一样。当前时间：${new Date().toLocaleString('zh-CN')}。`
            break
          }

          // 组合日期和时间
          const fullDueDate = due_date
            ? `${due_date}T${due_time || '23:59'}:59`
            : undefined

          const taskInput: CreateTaskInput = {
            title: title.trim(),
            status: 'pending',
            due_date: fullDueDate,
            estimated_hours,
            importance: (importance ?? 3) as 1 | 2 | 3 | 4 | 5,
            urgency: 3,
            tags: [],
            subtasks: [],
          }

          try {
            const newTask = await taskStore.createTask(taskInput)
            const dateDesc = newTask.due_date
              ? `，时间：${new Date(newTask.due_date).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}${due_time ? ' ' + due_time : ''}`
              : ''
            // 如果用户未指定重要度，AI 提醒可以后续调整
            const importanceNote = !importance ? '（重要度默认为中等，可随时调整）' : ''
            aiContext = `用户刚创建了日程："${newTask.title}"${dateDesc}${newTask.estimated_hours ? '，预计耗时：' + newTask.estimated_hours + '小时' : ''}${importanceNote}。请用友好、简短的中文确认日程已创建，并给出一句鼓励。`
            replyMetadata = { task_id: newTask.id }
            // 系统通知
            showNotification('贾维斯 · 日程已创建', `${newTask.title}${dateDesc || ''}`, 'task')
          } catch {
            const localTask = taskStore.createLocalTask(taskInput)
            const dateDesc = localTask.due_date
              ? `，时间：${new Date(localTask.due_date).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}${due_time ? ' ' + due_time : ''}`
              : ''
            aiContext = `用户刚在本地模式创建了日程："${localTask.title}"${dateDesc}${localTask.estimated_hours ? '，预计耗时：' + localTask.estimated_hours + '小时' : ''}。请友好地确认，并提醒用户当前为离线模式，数据仅保存在本地浏览器。`
            replyMetadata = { task_id: localTask.id }
            // 系统通知
            showNotification('贾维斯 · 日程已创建', `${localTask.title}${dateDesc || ''}`, 'task')
          }
          break
        }

        case 'query_schedule': {
          const tasks = taskStore.getTodayTasks()
          if (tasks.length === 0) {
            aiContext = '用户查询今天的日程。今天暂时没有安排。请友好地回复，并询问是否需要帮忙规划。'
          } else {
            const taskDesc = tasks
              .map((t, i) => `${i + 1}. ${t.title}${t.estimated_hours ? `（约${t.estimated_hours}小时）` : ''}`)
              .join('\n')
            aiContext = `用户查询今天的日程。今天有${tasks.length}项日程：\n${taskDesc}\n\n请用友好、简短的中文总结今天的安排，并给出一句鼓励。`
          }
          break
        }

        case 'list_tasks': {
          const allTasks = taskStore.tasks
          const activeTasks = allTasks.filter(
            (t) => t.status !== 'completed' && t.status !== 'cancelled'
          )
          if (activeTasks.length === 0) {
            localReply = '目前没有任何未完成的日程。你可以告诉我「创建一个新日程」来开始。'
          } else {
            const taskList = activeTasks
              .map((t, i) => {
                const due = t.due_date ? `（截止：${t.due_date.split('T')[0]}）` : ''
                const imp = t.importance >= 5 ? ' ⭐' : t.importance >= 4 ? ' 🔹' : ''
                return `${i + 1}. ${t.title}${due}${imp}`
              })
              .join('\n')
            localReply = `📋 你目前有 ${activeTasks.length} 个未完成日程：\n\n${taskList}`
          }
          break
        }

        case 'delete_all_tasks': {
          try {
            const count = await taskStore.deleteAllTasks()
            if (count === 0) {
              localReply = '目前没有需要删除的日程。'
            } else {
              localReply = `已清空所有未完成日程，共删除 ${count} 个。已完成的日程保留在历史记录中。`
            }
          } catch {
            localReply = '批量删除日程时出错了，请稍后再试。'
          }
          break
        }

        case 'complete_all_tasks': {
          try {
            const count = await taskStore.completeAllTasks()
            if (count === 0) {
              localReply = '目前没有需要完成的日程。'
            } else {
              localReply = `太棒了！已将 ${count} 个日程全部标记为完成。高效的一天！🎉`
            }
          } catch {
            localReply = '批量完成日程时出错了，请稍后再试。'
          }
          break
        }

        case 'recommend_music':
        case 'search_music': {
          const keywords = intent.extracted?.keywords ?? ['focus']
          const scene = intent.extracted?.scene || keywords.join(' ') || '专注工作'
          // 获取用户的播放历史和偏好流派，用于智能推荐
          const playHistory = musicStore.playHistory
          const preferredGenres = musicStore.getPreferredGenres()
          // 从网易云音乐 API 搜索真实歌曲
          try {
            const { songs, played, songName } = await searchAndPlayMusic(scene)
            if (songs.length > 0) {
              const songList = songs
                .map((s, i) => `${i + 1}. ${s.name} - ${s.artist}`)
                .join('\n')
              if (played && songName) {
                localReply = `🎵 为你找到适合「${intent.extracted?.scene || '当前场景'}」的音乐，正在播放「${songName}」：\n\n${songList}\n\n如需切换，点击下方按钮或告诉我「换一首」。`
              } else {
                localReply = `🎵 为你找到适合「${intent.extracted?.scene || '当前场景'}」的音乐：\n\n${songList}\n\n点击下方按钮即可播放。`
              }
              replyMetadata = {
                music_songs: songs.map((s) => ({ id: s.id, name: s.name, artist: s.artist, picUrl: s.picUrl, album: s.album, duration: s.duration, source: s.source })),
              }
            } else {
              localReply = await getMusicRecommendation(scene, keywords, { playHistory, preferredGenres })
            }
          } catch {
            // 网易云 API 失败，回退到 AI 推荐
            try {
              localReply = await getMusicRecommendation(scene, keywords, { playHistory, preferredGenres })
            } catch {
              // 都失败，静默处理
            }
          }
          break
        }

        case 'play_music': {
          // 直接播放指定歌曲/歌手
          const query = intent.extracted?.music_query || text.replace(/^(?:播放|放|帮我放|给我放|来一首|来首|听一?首|我想听|我要听|想听|要听)/, '').trim() || '热门歌曲'
          try {
            const { songs, played, songName } = await searchAndPlayMusic(query)
            if (songs.length === 0) {
              localReply = `没有找到「${query}」相关的歌曲，换个关键词试试？`
            } else if (played && songName) {
              const songList = songs
                .map((s, i) => `${i + 1}. ${s.name} - ${s.artist}`)
                .join('\n')
              localReply = `🎵 正在为你播放「${songName}」：\n\n${songList}\n\n告诉我「换一首」可切换下一首。`
              replyMetadata = {
                music_songs: songs.map((s) => ({ id: s.id, name: s.name, artist: s.artist, picUrl: s.picUrl, album: s.album, duration: s.duration, source: s.source })),
              }
            } else {
              const songList = songs
                .map((s, i) => `${i + 1}. ${s.name} - ${s.artist}`)
                .join('\n')
              localReply = `🎵 找到「${query}」相关歌曲：\n\n${songList}\n\n点击下方按钮播放。`
              replyMetadata = {
                music_songs: songs.map((s) => ({ id: s.id, name: s.name, artist: s.artist, picUrl: s.picUrl, album: s.album, duration: s.duration, source: s.source })),
              }
            }
          } catch {
            localReply = `搜索「${query}」时出错了，请稍后再试。`
          }
          break
        }

        // 用户喜欢当前播放的歌曲 / 收藏标签
        case 'like_music': {
          const currentSong = musicStore.currentSong
          if (currentSong) {
            // 将当前歌曲加入播放历史
            musicStore.addPlayHistory({
              songId: currentSong.id,
              name: currentSong.name,
              artist: currentSong.artist,
            })
            localReply = `👍 已记录你喜欢「${currentSong.name} - ${currentSong.artist}」，后续推荐会参考你的偏好。`
          } else {
            localReply = '当前没有正在播放的歌曲哦，先播放一首再告诉我你喜不喜欢吧。'
          }
          break
        }

        // 用户不喜欢当前歌曲，自动跳到下一首
        case 'dislike_music': {
          musicStore.playNext()
          localReply = '已为你切换到下一首，希望这首你会喜欢。'
          break
        }

        // 播放列表中的第N首
        case 'play_music_by_index': {
          const index = intent.extracted?.music_index
          if (!index || index < 1) {
            localReply = '请告诉我你想播放第几首，比如「播放第3首」。'
            break
          }
          const playlist = musicStore.playlist
          if (playlist.length === 0) {
            localReply = '当前没有播放列表哦，先告诉我「播放音乐」或「推荐一些歌」。'
            break
          }
          if (index > playlist.length) {
            localReply = `播放列表一共只有 ${playlist.length} 首，没有第 ${index} 首哦。`
            break
          }
          const song = playlist[index - 1]
          try {
            const playable = await findFirstPlayableSong([song])
            if (playable) {
              musicStore.playSong(playable.song, playlist, playable.url)
              localReply = `🎵 正在播放第 ${index} 首：「${song.name} - ${song.artist}」。`
            } else {
              localReply = `第 ${index} 首「${song.name}」暂时无法播放，试试其他首？`
            }
          } catch {
            musicStore.playSong(song, playlist)
            localReply = `🎵 正在播放第 ${index} 首：「${song.name} - ${song.artist}」。`
          }
          break
        }

        // 心流状态 / 番茄钟
        case 'start_flow': {
          const duration = intent.extracted?.flow_duration
          if (duration) {
            flowStateStore.setDuration(duration)
          }
          flowStateStore.startFlow()
          localReply = `🌀 已进入心流状态${duration ? `，时长 ${duration} 分钟` : ''}。专注当下，效率加倍！点击心流页面可查看倒计时。`
          // 跳转到心流页面
          navigate('/flow')
          break
        }

        // 查询当前时间
        case 'query_time': {
          const now = new Date()
          const timeStr = now.toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          })
          const dateStr = now.toLocaleDateString('zh-CN', {
            month: 'long',
            day: 'numeric',
            weekday: 'long',
          })
          const hour = now.getHours()
          let greeting = ''
          if (hour < 6) greeting = '夜深了，注意休息'
          else if (hour < 9) greeting = '早上好，开启元气满满的一天'
          else if (hour < 12) greeting = '上午好，保持高效'
          else if (hour < 14) greeting = '中午好，记得适当休息'
          else if (hour < 18) greeting = '下午好，继续加油'
          else if (hour < 22) greeting = '晚上好，放松一下'
          else greeting = '夜深了，早点休息'
          localReply = `🕐 现在是 ${timeStr}，${dateStr}。${greeting}！`
          break
        }

        case 'update_task': {
          const { task_keywords, new_due_date, new_importance } = intent.extracted ?? {}

          if (!task_keywords) {
            // 没有提取到关键词，可能是对话补充信息，回退到 AI 对话
            break
          }

          const matchedTasks = taskStore.findTasksByKeywords(task_keywords)

          if (matchedTasks.length === 0) {
            // 正则匹配失败，尝试 LLM 解析
            const taskSummaries = taskStore.tasks
              .filter((t) => t.status !== 'completed' && t.status !== 'cancelled')
              .map((t) => t.title)
            const llmResult = await parseIntentWithLLM(text, taskSummaries)
            if (llmResult && llmResult.action !== 'chat') {
              // 交给统一的 LLM 意图处理函数
              const llmReply = await handleLLMIntent(llmResult, text, taskStore)
              if (llmReply) {
                localReply = llmReply
                break
              }
            }
            // LLM 也无法匹配任务，回退到 AI 对话（保留上下文）
            break
          }

          if (matchedTasks.length > 1) {
            const taskList = matchedTasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n')
            localReply = `找到多个匹配的日程：\n${taskList}\n\n请告诉我你想修改哪一个，或者用更精确的名称。`
            break
          }

          const task = matchedTasks[0]
          const updates: Record<string, unknown> = {}

          if (new_due_date) {
            updates.due_date = new_due_date + 'T23:59:59'
          }
          if (new_importance !== undefined) {
            updates.importance = new_importance
          }

          if (Object.keys(updates).length === 0) {
            localReply = `找到了日程「${task.title}」，但我不太确定你想怎么修改。你可以说「把${task.title}推迟到明天」或「把${task.title}改为高优先级」。`
            break
          }

          try {
            await taskStore.updateTask(task.id, updates as never)
            const changes: string[] = []
            if (new_due_date) changes.push(`截止日期改为${new_due_date}`)
            if (new_importance !== undefined) changes.push(`重要度改为${new_importance}`)
            localReply = `已将日程「${task.title}」的${changes.join('，')}。`
          } catch {
            localReply = `修改日程「${task.title}」时出错了，请稍后再试。`
          }
          break
        }

        case 'complete_task': {
          const { task_keywords } = intent.extracted ?? {}

          if (!task_keywords) {
            // 没有提取到关键词，回退到 AI 对话
            break
          }

          const matchedTasks = taskStore.findTasksByKeywords(task_keywords)

          if (matchedTasks.length === 0) {
            // 正则匹配失败，尝试 LLM 解析
            const taskSummaries = taskStore.tasks
              .filter((t) => t.status !== 'completed' && t.status !== 'cancelled')
              .map((t) => t.title)
            const llmResult = await parseIntentWithLLM(text, taskSummaries)
            if (llmResult && llmResult.action !== 'chat') {
              const llmReply = await handleLLMIntent(llmResult, text, taskStore)
              if (llmReply) {
                localReply = llmReply
                break
              }
            }
            // LLM 也无法匹配，回退到 AI 对话（保留上下文）
            break
          }

          if (matchedTasks.length > 1) {
            const taskList = matchedTasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n')
            localReply = `找到多个匹配的日程：\n${taskList}\n\n请告诉我你完成了哪一个？`
            break
          }

          const task = matchedTasks[0]
          try {
            await taskStore.completeTask(task.id)
            localReply = `太棒了！已将日程「${task.title}」标记为完成。继续保持！`
          } catch {
            localReply = `标记日程「${task.title}」完成时出错了，请稍后再试。`
          }
          break
        }

        case 'delete_task': {
          const { task_keywords } = intent.extracted ?? {}

          if (!task_keywords) {
            // 没有提取到关键词，回退到 AI 对话
            break
          }

          const matchedTasks = taskStore.findTasksByKeywords(task_keywords)

          if (matchedTasks.length === 0) {
            // 正则提取的关键词没匹配到，尝试 LLM 解析
            const taskSummaries = taskStore.tasks
              .filter((t) => t.status !== 'completed' && t.status !== 'cancelled')
              .map((t) => t.title)
            const llmResult = await parseIntentWithLLM(text, taskSummaries)
            if (llmResult && llmResult.action !== 'chat') {
              // 交给统一的 LLM 意图处理函数
              const llmReply = await handleLLMIntent(llmResult, text, taskStore)
              if (llmReply) {
                localReply = llmReply
                break
              }
            }
            // LLM 也无法匹配，回退到 AI 对话（保留上下文）
            break
          }

          if (matchedTasks.length > 1) {
            const taskList = matchedTasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n')
            localReply = `找到多个匹配的日程：\n${taskList}\n\n请告诉我你想删除哪一个？`
            break
          }

          const task = matchedTasks[0]
          try {
            await taskStore.deleteTask(task.id)
            localReply = `已删除日程「${task.title}」。`
          } catch {
            localReply = `删除日程「${task.title}」时出错了，请稍后再试。`
          }
          break
        }

        case 'get_advice': {
          aiContext = '用户寻求时间管理建议。请给出2-3条实用的时间管理技巧，保持简短（150字以内）。'
          break
        }

        case 'unknown':
        default: {
          // 正则未匹配到任务操作意图，尝试 LLM 解析是否为任务操作
          // 放宽触发条件：只要包含任务操作关键词就尝试 LLM
          if (/删除|清空|完成|推迟|修改|调整|取消|标记|搞定|做完|挪|延|提前|全部|所有/.test(text)) {
            const taskSummaries = taskStore.tasks
              .filter((t) => t.status !== 'completed' && t.status !== 'cancelled')
              .map((t) => t.title)
            const llmResult = await parseIntentWithLLM(text, taskSummaries)
            if (llmResult && llmResult.action !== 'chat') {
              const llmReply = await handleLLMIntent(llmResult, text, taskStore)
              if (llmReply) {
                localReply = llmReply
                break
              }
            }
          }
          // 无特殊上下文，让 AI 自由回复（保留对话上下文）
          break
        }
      }

      if (localReply) {
        addAssistantMessage(localReply, replyMetadata)
      } else {
        // 构建 AI 对话历史（最近 6 条，排除 welcome）
        const history = messages
          .filter((m) => m.id !== 'welcome')
          .slice(-6)
          .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

        const aiMessages = [
          ...history,
          ...(aiContext ? [{ role: 'system' as const, content: aiContext }] : []),
          { role: 'user' as const, content: text },
        ]

        const reply = await chatWithAI(aiMessages)
        addAssistantMessage(reply, replyMetadata)
      }
    } catch (error) {
      console.error('Chat error:', error)
      playErrorSound()
      addAssistantMessage('抱歉，我暂时无法连接智能服务。你可以先尝试其他功能，或者稍后再试。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-jarvis-bg">
      <Header />
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 flex flex-col">
        {messages.map((msg) => (
          <ChatBubble key={msg.id} message={msg} />
        ))}
        {isLoading && (
          <div className="flex gap-2 self-start max-w-[90%]">
            <div className="w-7 h-7 min-w-[28px] rounded-full bg-jarvis-gradient flex items-center justify-center shadow-[0_0_10px_rgba(59,130,246,0.25)] animate-breathe">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2a4 4 0 0 0-4 4v2a4 4 0 0 0 8 0V6a4 4 0 0 0-4-4Z" />
                <path d="M6 14h12" />
                <path d="M8 18h8" />
                <path d="M10 22h4" />
              </svg>
            </div>
            <div className="liquid-glass-bubble-ai px-4 py-3">
              <div className="flex gap-1.5 relative z-10">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="glow-divider mx-3" />
      <InputBar onSend={handleSend} disabled={isLoading} />
    </div>
  )
}

/**
 * 处理 LLM 解析出的意图，返回回复文本（如果不涉及日程操作则返回 null）
 */
async function handleLLMIntent(
  llmResult: LLMIntentResult | null,
  originalText: string,
  taskStore: ReturnType<typeof useTaskStore.getState>
): Promise<string | null> {
  if (!llmResult) return null

  switch (llmResult.action) {
    case 'delete_all': {
      const count = await taskStore.deleteAllTasks()
      return count > 0
        ? `已清空所有未完成日程，共删除 ${count} 个。`
        : '目前没有需要删除的日程。'
    }
    case 'complete_all': {
      const count = await taskStore.completeAllTasks()
      return count > 0
        ? `太棒了！已将 ${count} 个日程全部标记为完成。🎉`
        : '目前没有需要完成的日程。'
    }
    case 'update_all': {
      // 批量修改所有日程（如推迟所有日程到某天）
      const updates: { due_date?: string; importance?: number } = {}
      if (llmResult.changes?.due_date) updates.due_date = llmResult.changes.due_date + 'T23:59:59'
      if (llmResult.changes?.importance) updates.importance = llmResult.changes.importance
      if (Object.keys(updates).length === 0) {
        return `你想对所有日程做什么修改呢？比如「把所有日程推迟到明天」。`
      }
      const count = await taskStore.updateAllTasks(updates)
      if (count === 0) return '目前没有需要修改的日程。'
      const changes: string[] = []
      if (llmResult.changes?.due_date) changes.push(`截止日期改为${llmResult.changes.due_date}`)
      if (llmResult.changes?.importance) changes.push(`重要度改为${llmResult.changes.importance}`)
      return `已将全部 ${count} 个日程的${changes.join('，')}。`
    }
    case 'delete': {
      if (!llmResult.target || llmResult.target === 'all') {
        // target 为 all 但 action 是 delete，当作 delete_all 处理
        const count = await taskStore.deleteAllTasks()
        return count > 0
          ? `已清空所有未完成日程，共删除 ${count} 个。`
          : '目前没有需要删除的日程。'
      }
      const matched = taskStore.findTasksByKeywords(llmResult.target)
      if (matched.length === 0) return null  // 找不到日程，回退到 AI 对话
      if (matched.length > 1) {
        const list = matched.map((t, i) => `${i + 1}. ${t.title}`).join('\n')
        return `找到多个匹配的日程：\n${list}\n\n请告诉我你想删除哪一个？`
      }
      await taskStore.deleteTask(matched[0].id)
      return `已删除日程「${matched[0].title}」。`
    }
    case 'complete': {
      if (!llmResult.target || llmResult.target === 'all') {
        const count = await taskStore.completeAllTasks()
        return count > 0
          ? `太棒了！已将 ${count} 个日程全部标记为完成。🎉`
          : '目前没有需要完成的日程。'
      }
      const matched = taskStore.findTasksByKeywords(llmResult.target)
      if (matched.length === 0) return null  // 找不到日程，回退到 AI 对话
      if (matched.length > 1) {
        const list = matched.map((t, i) => `${i + 1}. ${t.title}`).join('\n')
        return `找到多个匹配的日程：\n${list}\n\n请告诉我你完成了哪一个？`
      }
      await taskStore.completeTask(matched[0].id)
      return `太棒了！已将日程「${matched[0].title}」标记为完成。`
    }
    case 'update': {
      if (!llmResult.target || llmResult.target === 'all') {
        // target 为 all 但 action 是 update，当作 update_all 处理
        const updates: { due_date?: string; importance?: number } = {}
        if (llmResult.changes?.due_date) updates.due_date = llmResult.changes.due_date + 'T23:59:59'
        if (llmResult.changes?.importance) updates.importance = llmResult.changes.importance
        if (Object.keys(updates).length === 0) return null
        const count = await taskStore.updateAllTasks(updates)
        if (count === 0) return '目前没有需要修改的日程。'
        const changes: string[] = []
        if (llmResult.changes?.due_date) changes.push(`截止日期改为${llmResult.changes.due_date}`)
        if (llmResult.changes?.importance) changes.push(`重要度改为${llmResult.changes.importance}`)
        return `已将全部 ${count} 个日程的${changes.join('，')}。`
      }
      const matched = taskStore.findTasksByKeywords(llmResult.target)
      if (matched.length === 0) return null  // 找不到日程，回退到 AI 对话
      if (matched.length > 1) {
        const list = matched.map((t, i) => `${i + 1}. ${t.title}`).join('\n')
        return `找到多个匹配的日程：\n${list}\n\n请告诉我你想修改哪一个？`
      }
      const task = matched[0]
      const updates: Record<string, unknown> = {}
      if (llmResult.changes?.due_date) updates.due_date = llmResult.changes.due_date + 'T23:59:59'
      if (llmResult.changes?.importance) updates.importance = llmResult.changes.importance
      if (Object.keys(updates).length === 0) return null
      await taskStore.updateTask(task.id, updates as never)
      const changes: string[] = []
      if (llmResult.changes?.due_date) changes.push(`截止日期改为${llmResult.changes.due_date}`)
      if (llmResult.changes?.importance) changes.push(`重要度改为${llmResult.changes.importance}`)
      return `已将日程「${task.title}」的${changes.join('，')}。`
    }
    case 'list': {
      const activeTasks = taskStore.tasks.filter(
        (t) => t.status !== 'completed' && t.status !== 'cancelled'
      )
      if (activeTasks.length === 0) return '目前没有任何未完成的日程。'
      const list = activeTasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n')
      return `📋 你目前有 ${activeTasks.length} 个未完成日程：\n\n${list}`
    }
    default:
      return null
  }
}
