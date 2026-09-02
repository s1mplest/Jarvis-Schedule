import { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import { Play, Pause, SkipForward, SkipBack, X, Volume2, ChevronDown, Loader2, Music as MusicIcon, Heart } from 'lucide-react'
import { useMusicStore } from '@/stores/musicStore'
import { getSongUrl, formatDuration } from '@/services/neteaseMusic'
import { cn } from '@/lib/utils'

const BALL_SIZE = 48
const BALL_MARGIN = 16
const BOTTOM_NAV_HEIGHT = 64
const PANEL_WIDTH = 280
const PANEL_HEIGHT_ESTIMATE = 180
const PANEL_GAP = 8
const DRAG_THRESHOLD = 4

export function MusicPlayer() {
  const {
    currentSong,
    playlist,
    isPlaying,
    volume,
    audioUrl,
    isLoadingUrl,
    error,
    showPlayer,
    togglePlay,
    playNext,
    playPrev,
    setPlaying,
    setVolume,
    setAudioUrl,
    setLoadingUrl,
    setError,
    closePlayer,
    addPlayHistory,
    toggleFavorite,
    isFavorite,
  } = useMusicStore()

  const audioRef = useRef<HTMLAudioElement>(null)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const skipRetryCount = useRef(0)

  // ====== 拖动位置状态 ======
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [positionReady, setPositionReady] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const dragRef = useRef({
    isDragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    hasMoved: false,
  })

  // 初始化位置到右下角
  useEffect(() => {
    if (!positionReady && typeof window !== 'undefined') {
      setPosition({
        x: window.innerWidth - BALL_SIZE - BALL_MARGIN,
        y: window.innerHeight - BALL_SIZE - BOTTOM_NAV_HEIGHT,
      })
      setPositionReady(true)
    }
  }, [positionReady])

  // 窗口大小变化时保持浮球在可视范围内
  useEffect(() => {
    if (!positionReady) return
    const handleResize = () => {
      setPosition((prev) => ({
        x: Math.max(0, Math.min(prev.x, window.innerWidth - BALL_SIZE)),
        y: Math.max(0, Math.min(prev.y, window.innerHeight - BALL_SIZE)),
      }))
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [positionReady])

  // ====== 获取播放地址 ======
  useEffect(() => {
    if (!currentSong || audioUrl) return
    let cancelled = false
    setLoadingUrl(true)
    setError(null)
    getSongUrl(currentSong.id, currentSong.source, currentSong.name, currentSong.artist)
      .then((url) => {
        if (cancelled) return
        if (url) {
          setAudioUrl(url)
          skipRetryCount.current = 0
        } else {
          const maxRetry = Math.min(playlist.length, 5)
          if (skipRetryCount.current < maxRetry && playlist.length > 1) {
            skipRetryCount.current += 1
            setTimeout(() => {
              if (!cancelled) playNext()
            }, 500)
          } else {
            setError(playlist.length > 1 ? '播放列表中的歌曲均无播放源' : '该歌曲暂无播放源')
            setPlaying(false)
            skipRetryCount.current = 0
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('获取播放地址失败')
          setPlaying(false)
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingUrl(false)
      })
    return () => {
      cancelled = true
    }
  }, [currentSong, audioUrl, playlist.length, playNext, setAudioUrl, setError, setLoadingUrl, setPlaying])

  // ====== 播放/暂停控制 ======
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (isPlaying && audioUrl) {
      audio.play().catch(() => setPlaying(false))
    } else {
      audio.pause()
    }
  }, [isPlaying, audioUrl])

  // ====== 音量控制 ======
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  /** 歌曲播放结束时记录历史并播放下一首 */
  const handleSongEnd = useCallback(() => {
    if (currentSong) {
      addPlayHistory({
        songId: currentSong.id,
        name: currentSong.name,
        artist: currentSong.artist,
      })
    }
    playNext()
  }, [currentSong, playNext, addPlayHistory])

  // ====== 拖动逻辑 ======
  const onPointerDown = useCallback((clientX: number, clientY: number) => {
    dragRef.current = {
      isDragging: true,
      startX: clientX,
      startY: clientY,
      originX: position.x,
      originY: position.y,
      hasMoved: false,
    }
    setIsDragging(false)
  }, [position])

  const onPointerMove = useCallback((clientX: number, clientY: number) => {
    const d = dragRef.current
    if (!d.isDragging) return
    const dx = clientX - d.startX
    const dy = clientY - d.startY
    if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) {
      d.hasMoved = true
      setIsDragging(true)
    }
    if (!d.hasMoved) return
    const newX = Math.max(0, Math.min(window.innerWidth - BALL_SIZE, d.originX + dx))
    const newY = Math.max(0, Math.min(window.innerHeight - BALL_SIZE, d.originY + dy))
    setPosition({ x: newX, y: newY })
  }, [])

  const onPointerUp = useCallback(() => {
    const d = dragRef.current
    if (!d.isDragging) return
    d.isDragging = false
    setIsDragging(false)
    // 点击展开/收起交给 onClick 处理，避免 preventDefault 阻止 click 事件
  }, [])

  // 鼠标拖动（不阻止默认行为，确保 click 事件能正常触发）
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    onPointerDown(e.clientX, e.clientY)
    const move = (ev: MouseEvent) => onPointerMove(ev.clientX, ev.clientY)
    const up = () => {
      onPointerUp()
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', up)
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
  }, [onPointerDown, onPointerMove, onPointerUp])

  // 触摸拖动（移动端支持）
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0]
    onPointerDown(t.clientX, t.clientY)
    const move = (ev: TouchEvent) => {
      ev.preventDefault()
      const t = ev.touches[0]
      onPointerMove(t.clientX, t.clientY)
    }
    const up = () => {
      onPointerUp()
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', up)
    }
    document.addEventListener('touchmove', move, { passive: false })
    document.addEventListener('touchend', up)
  }, [onPointerDown, onPointerMove, onPointerUp])

  // ====== 计算展开面板位置（跟随浮球，自动避免遮挡） ======
  const panelStyle = useMemo<React.CSSProperties>(() => {
    if (!positionReady) return { display: 'none' }
    const vw = window.innerWidth
    const vh = window.innerHeight
    const centerX = position.x + BALL_SIZE / 2
    const centerY = position.y + BALL_SIZE / 2
    const isRightSide = centerX > vw / 2
    const isBottomSide = centerY > vh / 2

    // 计算面板理想位置（紧邻浮球）
    let left: number
    let top: number

    if (isRightSide) {
      // 面板在浮球左侧，右边缘对齐浮球左边缘
      left = position.x - PANEL_WIDTH - PANEL_GAP
    } else {
      // 面板在浮球右侧，左边缘对齐浮球右边缘
      left = position.x + BALL_SIZE + PANEL_GAP
    }

    if (isBottomSide) {
      // 面板在浮球上方，底边缘对齐浮球顶边缘
      top = position.y - PANEL_HEIGHT_ESTIMATE - PANEL_GAP
    } else {
      // 面板在浮球下方，顶边缘对齐浮球底边缘
      top = position.y + BALL_SIZE + PANEL_GAP
    }

    // 边界约束：确保面板完全在可视区域内
    left = Math.max(8, Math.min(left, vw - PANEL_WIDTH - 8))
    top = Math.max(8, Math.min(top, vh - PANEL_HEIGHT_ESTIMATE - 8))

    return {
      width: `${PANEL_WIDTH}px`,
      maxWidth: `${vw - 16}px`,
      left: `${left}px`,
      top: `${top}px`,
    }
  }, [position, positionReady])

  if (!showPlayer || !currentSong) return null

  const isFav = isFavorite(currentSong.id)

  return (
    /*
     * 固定定位容器：不参与 flex 布局，彻底避免展开面板时产生黑框/空隙。
     * pointer-events: none 让点击穿透，子元素单独开启 pointer-events: auto。
     */
    <div style={{ position: 'fixed', top: 0, left: 0, width: 0, height: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 60 }}>
      {/* 隐藏的 audio 元素 */}
      <audio
        ref={audioRef}
        src={audioUrl || undefined}
        style={{ display: 'none' }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime)
          if (duration > 0) setProgress((e.currentTarget.currentTime / duration) * 100)
        }}
        onEnded={handleSongEnd}
        /* 关键修复：音频实际开始播放时清除 loading 状态 */
        onPlaying={() => { if (isLoadingUrl) setLoadingUrl(false) }}
        onCanPlay={() => { if (isLoadingUrl) setLoadingUrl(false) }}
        onError={() => {
          setError('播放失败，请尝试下一首')
          setPlaying(false)
        }}
      />

      {/* ====== 展开面板 ====== */}
      {expanded && positionReady && (
        <div
          className="fixed liquid-glass-panel rounded-2xl overflow-hidden shadow-2xl"
          style={{
            ...panelStyle,
            pointerEvents: 'auto',
            animation: 'slideUp 0.2s ease-out',
          }}
        >
          {/* 标题栏：点击折叠 */}
          <div
            className="flex items-center gap-2.5 px-3 pt-3 cursor-pointer"
            onClick={() => setExpanded(false)}
          >
            {/* 封面 */}
            <div className="w-12 h-12 rounded-lg bg-jarvis-bg-tertiary flex items-center justify-center flex-shrink-0 overflow-hidden">
              {currentSong.picUrl ? (
                <img src={currentSong.picUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <MusicIcon size={18} className="text-jarvis-primary" />
              )}
            </div>

            {/* 歌曲信息 */}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-jarvis-text truncate">{currentSong.name}</div>
              <div className="text-[10px] text-jarvis-text-tertiary truncate">{currentSong.artist}</div>
              {error && <div className="text-[10px] text-red-400 truncate">{error}</div>}
              {isLoadingUrl && !error && (
                <div className="text-[10px] text-jarvis-text-tertiary flex items-center gap-1">
                  <Loader2 size={10} className="animate-spin" /> 加载中...
                </div>
              )}
            </div>

            {/* 收藏按钮 */}
            <button
              onClick={(e) => { e.stopPropagation(); toggleFavorite(currentSong) }}
              className={cn(
                'p-1.5 transition-colors flex-shrink-0',
                isFav ? 'text-red-400' : 'text-jarvis-text-tertiary hover:text-jarvis-text'
              )}
            >
              <Heart size={16} fill={isFav ? 'currentColor' : 'none'} />
            </button>

            {/* 折叠按钮 */}
            <ChevronDown size={16} className="text-jarvis-text-tertiary flex-shrink-0" />
          </div>

          {/* 进度条 */}
          <div className="mt-2 px-3">
            <div
              className="h-1 bg-jarvis-bg-tertiary rounded-full relative cursor-pointer"
              onClick={(e) => {
                if (!audioRef.current || !duration) return
                const rect = e.currentTarget.getBoundingClientRect()
                const ratio = (e.clientX - rect.left) / rect.width
                audioRef.current.currentTime = ratio * duration
              }}
            >
              <div
                className="h-full bg-jarvis-gradient rounded-full transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex justify-between mt-1 text-[9px] text-jarvis-text-muted tabular-nums">
              <span>{formatDuration(currentTime * 1000)}</span>
              <span>{formatDuration(duration * 1000)}</span>
            </div>
          </div>

          {/* 控制按钮 */}
          <div className="flex items-center justify-center gap-3 px-3 py-2.5 relative z-10">
            <button onClick={playPrev} className="p-1.5 rounded-full liquid-glass-btn text-jarvis-text-secondary hover:text-jarvis-text transition-colors">
              <SkipBack size={16} fill="currentColor" />
            </button>
            <button
              onClick={togglePlay}
              disabled={!!error}
              className={cn(
                'w-10 h-10 rounded-full liquid-glass-bubble-user flex items-center justify-center transition-opacity',
                error && 'opacity-40 cursor-not-allowed'
              )}
            >
              <div className="relative z-10">
                {isPlaying ? (
                  <Pause size={16} className="text-white fill-white" />
                ) : (
                  <Play size={16} className="text-white fill-white ml-0.5" />
                )}
              </div>
            </button>
            <button onClick={playNext} className="p-1.5 rounded-full liquid-glass-btn text-jarvis-text-secondary hover:text-jarvis-text transition-colors">
              <SkipForward size={16} fill="currentColor" />
            </button>
          </div>

          {/* 音量条 */}
          <div className="flex items-center gap-2 px-3 pb-3">
            <Volume2 size={12} className="text-jarvis-text-tertiary flex-shrink-0" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="flex-1 h-1 rounded-full appearance-none cursor-pointer bg-jarvis-bg-tertiary
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-jarvis-primary
                [&::-webkit-slider-thumb]:shadow-[0_0_6px_rgba(59,130,246,0.5)]"
              style={{
                background: `linear-gradient(to right, var(--primary) ${volume * 100}%, var(--bg-tertiary) ${volume * 100}%)`,
              }}
            />
            <button onClick={closePlayer} className="p-1 text-jarvis-text-muted hover:text-red-400 transition-colors">
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* ====== 悬浮球（可拖动） ====== */}
      {positionReady && (
        <div
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          onClick={() => {
            // 仅在未拖动时切换展开状态
            if (!dragRef.current.hasMoved) {
              setExpanded((prev) => !prev)
            }
          }}
          className="fixed select-none group"
          style={{
            left: `${position.x}px`,
            top: `${position.y}px`,
            width: `${BALL_SIZE}px`,
            height: `${BALL_SIZE}px`,
            pointerEvents: 'auto',
            touchAction: 'none',
            cursor: isDragging ? 'grabbing' : 'grab',
          }}
        >
          <div
            className={cn(
              'w-full h-full rounded-full liquid-glass-card flex items-center justify-center overflow-hidden relative',
              'shadow-[0_4px_20px_rgba(0,0,0,0.4)] transition-transform',
              !isDragging && 'hover:scale-105 active:scale-95',
              isPlaying && 'ring-2 ring-jarvis-primary/40'
            )}
          >
            {/* 封面或图标 */}
            {currentSong.picUrl ? (
              <img src={currentSong.picUrl} alt="" className="w-full h-full object-cover pointer-events-none" draggable={false} />
            ) : (
              <div className="w-full h-full bg-jarvis-gradient flex items-center justify-center">
                <MusicIcon size={18} className="text-white pointer-events-none" />
              </div>
            )}

            {/* 播放/暂停指示器 */}
            <div
              className={cn(
                'absolute inset-0 flex items-center justify-center bg-black/40 transition-opacity pointer-events-none',
                expanded ? 'opacity-0' : 'opacity-0 group-hover:opacity-100'
              )}
            >
              {isPlaying ? (
                <Pause size={16} className="text-white fill-white" />
              ) : (
                <Play size={16} className="text-white fill-white ml-0.5" />
              )}
            </div>

            {/* 播放中旋转动画 */}
            {isPlaying && !expanded && (
              <div className="absolute -inset-0.5 rounded-full border-2 border-jarvis-primary/30 animate-spin-slow pointer-events-none" />
            )}

            {/* 加载中 */}
            {isLoadingUrl && !expanded && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 pointer-events-none">
                <Loader2 size={16} className="text-white animate-spin" />
              </div>
            )}

            {/* 错误指示 */}
            {error && !expanded && (
              <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border border-jarvis-bg pointer-events-none" />
            )}

            {/* 收藏指示 */}
            {isFav && !expanded && (
              <div className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full bg-red-500/90 flex items-center justify-center pointer-events-none border border-jarvis-bg">
                <Heart size={7} className="text-white fill-white" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
