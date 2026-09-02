import { memo } from 'react'
import { Bot, CheckCircle2, Calendar, Clock, Music, Lightbulb, AlertCircle, Play } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMusicStore } from '@/stores/musicStore'
import { getSongUrl } from '@/services/neteaseMusic'
import { renderMarkdown } from '@/utils/markdown'
import type { Message } from '@/types/message'

interface ChatBubbleProps {
  message: Message
}

function TaskCard({ message }: { message: Message }) {
  return (
    <div className="liquid-glass-card rounded-bl-sm border-l-2 border-blue-400/60">
      <div className="px-3.5 py-2.5 relative z-10">
        <div className="flex items-center gap-2 mb-1.5">
          <CheckCircle2 size={14} className="text-blue-400" />
          <span className="text-xs font-medium text-blue-300">日程已创建</span>
        </div>
        <div className="text-sm leading-relaxed">{renderMarkdown(message.content)}</div>
        {message.metadata?.task_id && (
          <div className="mt-2 text-[10px] text-jarvis-text-muted font-mono">
            ID: {message.metadata.task_id.slice(0, 8)}...
          </div>
        )}
      </div>
    </div>
  )
}

export const ChatBubble = memo(function ChatBubble({ message }: ChatBubbleProps) {
  const isUser = message.role === 'user'
  const { playSong } = useMusicStore()
  const songs = message.metadata?.music_songs

  const renderBubble = () => {
    if (message.type === 'task_card') {
      return <TaskCard message={message} />
    }

    return (
      <div
        className={cn(
          'px-3.5 py-2.5 text-sm leading-relaxed relative z-10',
          isUser
            ? 'liquid-glass-bubble-user text-white'
            : 'liquid-glass-bubble-ai text-jarvis-text'
        )}
      >
        <div className="relative z-10">
          {isUser ? message.content : renderMarkdown(message.content)}
        </div>
      </div>
    )
  }

  const renderIcon = () => {
    if (isUser) return null
    switch (message.type) {
      case 'task_card':
        return <CheckCircle2 size={14} className="text-white" />
      case 'schedule_card':
        return <Calendar size={14} className="text-white" />
      case 'achievement':
        return <AlertCircle size={14} className="text-white" />
      default:
        return <Bot size={14} className="text-white" />
    }
  }

  /** 点击歌曲列表中的某首歌直接播放 */
  const handlePlaySong = async (songId: number) => {
    if (!songs || songs.length === 0) return
    const song = songs.find((s) => s.id === songId)
    if (!song) return

    // 先获取播放地址，再传给 store，避免重复请求
    try {
      const url = await getSongUrl(song.id, song.source, song.name, song.artist)
      playSong(song, songs, url)
    } catch {
      // 获取失败仍然尝试播放（MusicPlayer 会重新请求）
      playSong(song, songs)
    }
  }

  /** 播放全部（从第一首开始） */
  const handlePlayAll = () => {
    if (!songs || songs.length === 0) return
    handlePlaySong(songs[0].id)
  }

  return (
    <div
      className={cn(
        'flex gap-2 max-w-[90%]',
        isUser ? 'self-end flex-row-reverse' : 'self-start'
      )}
    >
      {!isUser && (
        <div className="w-7 h-7 min-w-[28px] rounded-full bg-jarvis-gradient flex items-center justify-center shadow-[0_0_10px_rgba(59,130,246,0.25)]">
          {renderIcon()}
        </div>
      )}
      <div className="flex flex-col gap-1">
        {renderBubble()}

        {/* 音乐歌曲列表 - 可点击单首播放 */}
        {songs && songs.length > 0 && (
          <div className="liquid-glass-card rounded-xl p-2 space-y-0.5 max-w-[280px]">
            {/* 播放全部按钮 */}
            <button
              onClick={handlePlayAll}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] rounded-full bg-jarvis-gradient text-white self-start shadow-[0_2px_8px_rgba(59,130,246,0.3)] hover:shadow-[0_2px_12px_rgba(59,130,246,0.5)] transition-shadow mb-1.5"
            >
              <Play size={10} fill="white" /> 播放全部
            </button>

            {/* 歌曲列表 */}
            {songs.map((song, idx) => (
              <button
                key={song.id}
                onClick={() => handlePlaySong(song.id)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 transition-colors text-left group"
              >
                <span className="text-[10px] text-jarvis-text-muted w-4 text-center flex-shrink-0">
                  {idx + 1}
                </span>
                {song.picUrl ? (
                  <img src={song.picUrl} alt="" className="w-7 h-7 rounded object-cover flex-shrink-0" />
                ) : (
                  <div className="w-7 h-7 rounded bg-jarvis-bg-tertiary flex items-center justify-center flex-shrink-0">
                    <Music size={10} className="text-jarvis-text-muted" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] text-jarvis-text truncate group-hover:text-jarvis-primary transition-colors">
                    {song.name}
                  </div>
                  <div className="text-[9px] text-jarvis-text-muted truncate">
                    {song.artist}
                  </div>
                </div>
                <Play
                  size={10}
                  className="text-jarvis-text-muted opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                  fill="currentColor"
                />
              </button>
            ))}
          </div>
        )}

        {message.metadata?.suggested_actions && message.metadata.suggested_actions.length > 0 && (
          <div className={cn('flex flex-wrap gap-1.5 mt-1', isUser ? 'justify-end' : 'justify-start')}>
            {message.metadata.suggested_actions.map((action, idx) => (
              <button
              key={idx}
              className="liquid-glass-chip px-2.5 py-1 text-[11px] text-blue-300 hover:text-blue-200"
            >
              {action}
            </button>
            ))}
          </div>
        )}
        <div
          className={cn(
            'text-[10px] text-jarvis-text-muted mt-0.5 px-1',
            isUser ? 'text-right' : 'text-left'
          )}
        >
          {new Date(message.created_at).toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </div>
      </div>
    </div>
  )
})
