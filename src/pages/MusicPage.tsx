import { useState, useEffect, useCallback } from 'react'
import { Search, Play, Music, Loader2, ChevronLeft, ListMusic, Sparkles, Heart, RefreshCw } from 'lucide-react'
import { Header } from '@/components/Header'
import {
  searchSongs,
  getTopPlaylists,
  getPlaylistDetail,
  getSongDetail,
  formatPlayCount,
  formatDuration,
  type NetSong,
  type NetPlaylist,
} from '@/services/neteaseMusic'
import { useMusicStore } from '@/stores/musicStore'
import { cn } from '@/lib/utils'

const SCENE_TAGS = [
  { label: '专注编程', query: 'lofi 编程' },
  { label: '学习阅读', query: '轻音乐 学习' },
  { label: '运动健身', query: '运动 电子' },
  { label: '放松冥想', query: '冥想 放松' },
  { label: '深度工作', query: '白噪音 专注' },
  { label: '通勤路上', query: '流行 华语' },
]

/**
 * 基于当前日期（年月日）生成一个稳定的随机种子数字，
 * 确保同一天内推荐结果一致，第二天变化。
 */
function getDailySeed(): number {
  const now = new Date()
  const dateStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
  let hash = 0
  for (let i = 0; i < dateStr.length; i++) {
    const char = dateStr.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // 转换为 32 位整数
  }
  return Math.abs(hash)
}

/**
 * 基于种子的伪随机数生成器（mulberry32）
 */
function seededRandom(seed: number): () => number {
  let t = seed
  return function () {
    t = (t + 0x6D2B79F5) >>> 0
    let r = t
    r = Math.imul(r ^ (r >>> 15), r | 1)
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Fisher-Yates 洗牌算法，基于种子随机打乱数组顺序。
 * 返回新数组，不修改原数组。
 */
function shuffleWithSeed<T>(array: T[], seed: number): T[] {
  const result = [...array]
  const random = seededRandom(seed)
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export default function MusicPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<NetSong[]>([])
  const [playlists, setPlaylists] = useState<NetPlaylist[]>([])
  const [playlistSongs, setPlaylistSongs] = useState<NetSong[]>([])
  const [currentPlaylist, setCurrentPlaylist] = useState<NetPlaylist | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [tab, setTab] = useState<'recommend' | 'search' | 'playlist' | 'favorites'>('recommend')

  const { playSong, favorites, playFavorites } = useMusicStore()

  // 加载推荐歌单（每日随机推荐）
  const loadRecommendations = useCallback(async () => {
    setRefreshing(true)
    try {
      const allPlaylists = await getTopPlaylists(30)
      // 刷新时使用当前时间戳作为种子，确保每次刷新结果不同
      const seed = Date.now()
      const shuffled = shuffleWithSeed(allPlaylists, seed)
      setPlaylists(shuffled.slice(0, 12))
    } catch {
      // 失败时保持现有数据
    } finally {
      setRefreshing(false)
    }
  }, [])

  // 加载推荐歌单（每日随机推荐）
  useEffect(() => {
    if (tab === 'recommend' && playlists.length === 0) {
      setLoading(true)
      getTopPlaylists(30)
        .then((allPlaylists) => {
          const seed = getDailySeed()
          const shuffled = shuffleWithSeed(allPlaylists, seed)
          setPlaylists(shuffled.slice(0, 12))
        })
        .catch(() => {})
        .finally(() => setLoading(false))
    }
  }, [tab])

  // 搜索
  const handleSearch = useCallback(async () => {
    const q = searchQuery.trim()
    if (!q) return
    setLoading(true)
    setTab('search')
    try {
      const results = await searchSongs(q, 30)
      // 补充封面图
      if (results.length > 0) {
        const details = await getSongDetail(results.map((s) => s.id))
        const merged = results.map((s) => {
          const d = details.find((d) => d.id === s.id)
          return d ? { ...s, picUrl: d.picUrl, album: d.album } : s
        })
        setSearchResults(merged)
      } else {
        setSearchResults(results)
      }
    } catch {
      setSearchResults([])
    } finally {
      setLoading(false)
    }
  }, [searchQuery])

  // 查看歌单详情
  const openPlaylist = async (pl: NetPlaylist) => {
    setLoading(true)
    setTab('playlist')
    try {
      const { info, songs } = await getPlaylistDetail(pl.id)
      setCurrentPlaylist(info || pl)
      setPlaylistSongs(songs)
    } catch {
      setPlaylistSongs([])
    } finally {
      setLoading(false)
    }
  }

  // 场景搜索
  const handleSceneSearch = (query: string) => {
    setSearchQuery(query)
    setTimeout(() => handleSearch(), 0)
  }

  return (
    <div className="flex flex-col h-full bg-jarvis-bg">
      <Header title="音乐" />

      {/* 搜索栏 */}
      <div className="px-3 py-2 flex gap-2">
        <div className="liquid-glass-input flex-1 flex items-center gap-2 px-3 py-2 rounded-lg">
          <Search size={14} className="text-jarvis-text-tertiary flex-shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="搜索歌曲、歌手..."
            className="flex-1 bg-transparent border-none outline-none text-sm text-jarvis-text placeholder-jarvis-text-muted"
          />
        </div>
      </div>

      {/* Tab 切换：推荐 / 我的收藏 */}
      {tab !== 'playlist' && (
        <div className="px-3 pb-2 flex gap-1.5">
          <button
            onClick={() => setTab('recommend')}
            className={cn(
              'px-3 py-1 text-[11px] rounded-full transition-all',
              tab === 'recommend'
                ? 'liquid-glass-badge text-jarvis-primary-light'
                : 'liquid-glass-btn text-jarvis-text-tertiary hover:text-jarvis-text'
            )}
          >
            推荐
          </button>
          <button
            onClick={() => setTab('favorites')}
            className={cn(
              'px-3 py-1 text-[11px] rounded-full transition-all flex items-center gap-1',
              tab === 'favorites'
                ? 'liquid-glass-badge text-jarvis-primary-light'
                : 'liquid-glass-btn text-jarvis-text-tertiary hover:text-jarvis-text'
            )}
          >
            <Heart size={10} fill={tab === 'favorites' ? 'currentColor' : 'none'} />
            我的收藏
            {favorites.length > 0 && (
              <span className="text-[9px] opacity-70">({favorites.length})</span>
            )}
          </button>
        </div>
      )}

      {/* 场景标签 */}
      {(tab === 'recommend' || tab === 'search') && (
        <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
          {SCENE_TAGS.map((s) => (
            <button
              key={s.label}
              onClick={() => handleSceneSearch(s.query)}
              className="liquid-glass-btn flex-shrink-0 px-2.5 py-1 text-[11px] rounded-full text-jarvis-text-tertiary hover:text-jarvis-primary-light transition-colors"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* 返回按钮 */}
      {tab === 'playlist' && currentPlaylist && (
        <button
          onClick={() => setTab('recommend')}
          className="px-3 py-1.5 flex items-center gap-1 text-xs text-jarvis-text-tertiary hover:text-jarvis-text transition-colors"
        >
          <ChevronLeft size={14} /> 返回歌单列表
        </button>
      )}

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto px-3 pb-32">
        {loading && (
          <div className="flex justify-center items-center py-12">
            <Loader2 size={24} className="animate-spin text-jarvis-primary" />
          </div>
        )}

        {/* 搜索结果 */}
        {!loading && tab === 'search' && (
          <div className="space-y-1">
            <div className="text-xs text-jarvis-text-tertiary py-1">
              共找到 {searchResults.length} 首
            </div>
            {searchResults.map((song) => (
              <SongItem key={song.id} song={song} onPlay={() => playSong(song, searchResults)} />
            ))}
            {searchResults.length === 0 && <EmptyState text="没有找到相关歌曲" />}
          </div>
        )}

        {/* 推荐歌单 */}
        {!loading && tab === 'recommend' && (
          <div>
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-1.5 text-xs text-jarvis-text-tertiary">
                <Sparkles size={12} className="text-jarvis-primary-light" /> 每日推荐
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-jarvis-primary/15 text-jarvis-primary-light text-[9px] font-medium">
                  每日更新
                </span>
              </div>
              <button
                onClick={loadRecommendations}
                disabled={refreshing}
                className="liquid-glass-btn rounded-full p-1.5 text-jarvis-text-tertiary hover:text-jarvis-primary-light transition-colors disabled:opacity-50"
                title="刷新推荐歌单"
              >
                <RefreshCw size={13} className={cn(refreshing && 'animate-spin')} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => openPlaylist(pl)}
                  className="text-left group"
                >
                  <div className="aspect-square rounded-lg overflow-hidden bg-jarvis-bg-tertiary mb-1 relative">
                    {pl.picUrl ? (
                      <img
                        src={pl.picUrl}
                        alt={pl.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ListMusic size={20} className="text-jarvis-text-tertiary" />
                      </div>
                    )}
                    <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/60 text-[9px] text-white">
                      {formatPlayCount(pl.playCount)}
                    </div>
                  </div>
                  <div className="text-[11px] text-jarvis-text line-clamp-2 leading-tight">{pl.name}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 歌单详情 */}
        {!loading && tab === 'playlist' && currentPlaylist && (
          <div>
            <div className="flex gap-3 py-3">
              <div className="w-20 h-20 rounded-lg overflow-hidden bg-jarvis-bg-tertiary flex-shrink-0">
                {currentPlaylist.picUrl && (
                  <img src={currentPlaylist.picUrl} alt="" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-jarvis-text line-clamp-2">{currentPlaylist.name}</div>
                <div className="text-[10px] text-jarvis-text-tertiary mt-1">
                  {currentPlaylist.trackCount} 首 · {formatPlayCount(currentPlaylist.playCount)}次播放
                </div>
                {currentPlaylist.description && (
                  <div className="text-[10px] text-jarvis-text-tertiary mt-1 line-clamp-2">
                    {currentPlaylist.description}
                  </div>
                )}
                <button
                    onClick={() => playlistSongs.length > 0 && playSong(playlistSongs[0], playlistSongs)}
                    className="mt-2 px-3 py-1 rounded-full liquid-glass-bubble-user text-white text-[11px] flex items-center gap-1 relative z-10"
                  >
                    <div className="relative z-10 flex items-center gap-1">
                      <Play size={10} fill="white" /> 播放全部
                    </div>
                  </button>
              </div>
            </div>
            <div className="space-y-1">
              {playlistSongs.map((song, idx) => (
                <SongItem
                  key={`${song.id}-${idx}`}
                  song={song}
                  index={idx + 1}
                  onPlay={() => playSong(song, playlistSongs)}
                />
              ))}
              {playlistSongs.length === 0 && <EmptyState text="歌单为空" />}
            </div>
          </div>
        )}

        {/* 我的收藏 */}
        {!loading && tab === 'favorites' && (
          <div>
            {favorites.length > 0 ? (
              <>
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-1.5 text-xs text-jarvis-text-tertiary">
                    <Heart size={12} className="text-red-400" fill="currentColor" />
                    共 {favorites.length} 首收藏
                  </div>
                  <button
                    onClick={playFavorites}
                    className="px-3 py-1 rounded-full liquid-glass-bubble-user text-white text-[11px] flex items-center gap-1 relative z-10"
                  >
                    <div className="relative z-10 flex items-center gap-1">
                      <Play size={10} fill="white" /> 播放全部
                    </div>
                  </button>
                </div>
                <div className="space-y-1">
                  {favorites.map((song, idx) => (
                    <SongItem
                      key={`fav-${song.id}-${idx}`}
                      song={song}
                      index={idx + 1}
                      onPlay={() => playSong(song, favorites)}
                    />
                  ))}
                </div>
              </>
            ) : (
              <EmptyState text="还没有收藏的歌曲，点击 ♥ 收藏喜欢的歌" />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function SongItem({ song, index, onPlay }: { song: NetSong; index?: number; onPlay: () => void }) {
  const { favorites, toggleFavorite } = useMusicStore()
  const isFav = favorites.some((s) => s.id === song.id)

  return (
    <div
      onClick={onPlay}
      className="w-full flex items-center gap-2.5 px-2 py-2 rounded-xl liquid-glass-btn text-left group cursor-pointer"
    >
      {index !== undefined && (
        <span className="w-5 text-center text-[11px] text-jarvis-text-tertiary tabular-nums flex-shrink-0">
          {index}
        </span>
      )}
      <div className="w-9 h-9 rounded-md bg-jarvis-bg-tertiary flex items-center justify-center flex-shrink-0 overflow-hidden">
        {song.picUrl ? (
          <img src={song.picUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <Music size={14} className="text-jarvis-text-tertiary" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-jarvis-text truncate">{song.name}</div>
        <div className="text-[10px] text-jarvis-text-tertiary truncate">
          {song.artist}
          {song.album && ` - ${song.album}`}
        </div>
      </div>
      {/* 收藏按钮 */}
      <button
        onClick={(e) => { e.stopPropagation(); toggleFavorite(song) }}
        className={cn(
          'p-1 flex-shrink-0 transition-colors',
          isFav
            ? 'text-red-400 opacity-100'
            : 'text-jarvis-text-muted hover:text-jarvis-text opacity-0 group-hover:opacity-100'
        )}
      >
        <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
      </button>
      <span className="text-[10px] text-jarvis-text-muted tabular-nums flex-shrink-0">
        {formatDuration(song.duration)}
      </span>
      <div className="w-6 h-6 rounded-full liquid-glass-bubble-user flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        <div className="relative z-10">
          <Play size={10} className="text-white fill-white ml-0.5" />
        </div>
      </div>
    </div>
  )
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 liquid-glass-card rounded-2xl mx-2">
      <Music size={32} className="mb-2 opacity-40" />
      <div className="text-xs text-jarvis-text-muted">{text}</div>
    </div>
  )
}
