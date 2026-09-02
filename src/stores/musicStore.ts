import { create } from 'zustand'
import type { NetSong } from '@/services/neteaseMusic'
import { getStorageUserId } from '@/services/userStorage'

/** 播放历史记录条目 */
export interface PlayHistoryItem {
  songId: number
  name: string
  artist: string
  timestamp: number
}

/** localStorage 持久化数据结构 */
interface MusicPersistData {
  playHistory: PlayHistoryItem[]
  favoriteTags: string[]
  favorites: NetSong[]
}

const STORAGE_KEY = 'jarvis-music-history'

/** 从 localStorage 加载持久化数据（用户隔离） */
function loadPersisted(): MusicPersistData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const all = JSON.parse(raw) as Record<string, MusicPersistData>
      const userId = getStorageUserId()
      const data = all[userId]
      if (data) {
        if (!data.favorites) data.favorites = []
        return data
      }
    }
  } catch {
    // 解析失败，忽略
  }
  return { playHistory: [], favoriteTags: [], favorites: [] }
}

/** 将持久化数据保存到 localStorage（用户隔离） */
function savePersisted(data: MusicPersistData) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    let all: Record<string, MusicPersistData> = {}
    if (raw) {
      try { all = JSON.parse(raw) } catch { /* ignore */ }
    }
    const userId = getStorageUserId()
    all[userId] = data
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // 存储满或不可用，忽略
  }
}

interface MusicState {
  currentSong: NetSong | null
  playlist: NetSong[]
  currentIndex: number
  isPlaying: boolean
  volume: number
  audioUrl: string | null
  isLoadingUrl: boolean
  error: string | null
  showPlayer: boolean

  // 播放历史记录（最多保留 100 条）
  playHistory: PlayHistoryItem[]
  // 用户喜欢的音乐标签/风格
  favoriteTags: string[]
  // 用户收藏的歌曲列表（My List）
  favorites: NetSong[]

  playSong: (song: NetSong, list?: NetSong[], audioUrl?: string | null) => void
  playNext: () => void
  playPrev: () => void
  togglePlay: () => void
  setPlaying: (playing: boolean) => void
  setVolume: (vol: number) => void
  setAudioUrl: (url: string | null) => void
  setLoadingUrl: (loading: boolean) => void
  setError: (err: string | null) => void
  closePlayer: () => void

  /** 记录播放历史（最多保留 100 条，自动持久化） */
  addPlayHistory: (song: { songId: number; name: string; artist: string }) => void
  /** 添加用户喜欢的音乐标签 */
  addFavoriteTag: (tag: string) => void
  /** 根据播放历史统计用户偏好的音乐类型/标签 */
  getPreferredGenres: () => string[]

  /** 收藏/取消收藏歌曲 */
  toggleFavorite: (song: NetSong) => void
  /** 检查歌曲是否已收藏 */
  isFavorite: (songId: number) => boolean
  /** 从收藏列表播放 */
  playFavorites: () => void
}

const persisted = loadPersisted()

export const useMusicStore = create<MusicState>((set, get) => ({
  currentSong: null,
  playlist: [],
  currentIndex: -1,
  isPlaying: false,
  volume: 0.7,
  audioUrl: null,
  isLoadingUrl: false,
  error: null,
  showPlayer: false,

  // 从 localStorage 恢复持久化数据
  playHistory: persisted.playHistory,
  favoriteTags: persisted.favoriteTags,
  favorites: persisted.favorites,

  playSong: (song, list, audioUrl) => {
    const playlist = list || [song]
    const currentIndex = playlist.findIndex((s) => s.id === song.id)
    set({
      currentSong: song,
      playlist,
      currentIndex: currentIndex >= 0 ? currentIndex : 0,
      isPlaying: true,
      showPlayer: true,
      // 如果已预获取播放地址，直接使用，避免重复请求
      audioUrl: audioUrl ?? null,
      // 关键修复：有 URL 时重置 loading 状态，避免卡在加载中
      isLoadingUrl: audioUrl ? false : get().isLoadingUrl,
      error: null,
    })
  },

  playNext: () => {
    const { playlist, currentIndex } = get()
    if (playlist.length === 0) return
    const nextIndex = (currentIndex + 1) % playlist.length
    set({
      currentIndex: nextIndex,
      currentSong: playlist[nextIndex],
      isPlaying: true,
      audioUrl: null,
      error: null,
    })
  },

  playPrev: () => {
    const { playlist, currentIndex } = get()
    if (playlist.length === 0) return
    const prevIndex = (currentIndex - 1 + playlist.length) % playlist.length
    set({
      currentIndex: prevIndex,
      currentSong: playlist[prevIndex],
      isPlaying: true,
      audioUrl: null,
      error: null,
    })
  },

  togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
  setPlaying: (playing) => set({ isPlaying: playing }),
  setVolume: (vol) => set({ volume: vol }),
  setAudioUrl: (url) => set({ audioUrl: url }),
  setLoadingUrl: (loading) => set({ isLoadingUrl: loading }),
  setError: (err) => set({ error: err }),
  closePlayer: () => set({ showPlayer: false, isPlaying: false }),

  /** 记录一条播放历史，最多保留 100 条 */
  addPlayHistory: (song) => {
    set((state) => {
      const newItem: PlayHistoryItem = {
        ...song,
        timestamp: Date.now(),
      }
      const updated = [newItem, ...state.playHistory].slice(0, 100)
      savePersisted({ playHistory: updated, favoriteTags: state.favoriteTags, favorites: state.favorites })
      return { playHistory: updated }
    })
  },

  /** 添加用户喜欢的音乐标签（去重） */
  addFavoriteTag: (tag) => {
    set((state) => {
      const normalized = tag.trim()
      if (!normalized || state.favoriteTags.includes(normalized)) return state
      const updated = [...state.favoriteTags, normalized]
      savePersisted({ playHistory: state.playHistory, favoriteTags: updated, favorites: state.favorites })
      return { favoriteTags: updated }
    })
  },

  /**
   * 根据播放历史统计用户偏好的音乐类型/标签
   * 返回出现频率最高的歌手/歌曲关键词作为偏好标签
   */
  getPreferredGenres: () => {
    const { playHistory, favoriteTags } = get()

    // 统计歌手出现频率
    const artistCount: Record<string, number> = {}
    for (const item of playHistory) {
      const artist = item.artist.trim()
      if (artist) {
        artistCount[artist] = (artistCount[artist] || 0) + 1
      }
    }

    // 取出现频率最高的 5 位歌手
    const topArtists = Object.entries(artistCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => name)

    // 合并用户手动添加的喜欢标签
    return [...topArtists, ...favoriteTags]
  },

  /** 收藏/取消收藏歌曲 */
  toggleFavorite: (song) => {
    set((state) => {
      const exists = state.favorites.some((s) => s.id === song.id)
      let updated: NetSong[]
      if (exists) {
        updated = state.favorites.filter((s) => s.id !== song.id)
      } else {
        updated = [song, ...state.favorites]
      }
      savePersisted({ playHistory: state.playHistory, favoriteTags: state.favoriteTags, favorites: updated })
      return { favorites: updated }
    })
  },

  /** 检查歌曲是否已收藏 */
  isFavorite: (songId) => {
    return get().favorites.some((s) => s.id === songId)
  },

  /** 从收藏列表播放 */
  playFavorites: () => {
    const { favorites } = get()
    if (favorites.length > 0) {
      get().playSong(favorites[0], favorites)
    }
  },
}))
