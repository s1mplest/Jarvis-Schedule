/**
 * 音乐 API 封装（多源）
 * 搜索：优先通过 Electron IPC 多源搜索（网易云 + 酷我），浏览器回退网易云公开接口
 * 播放地址：通过 Electron IPC 多源回退（网易云多音质 + 外链 + 酷我）
 */

const BASE_URL = 'https://apis.netstart.cn/music'

export interface NetSong {
  id: number
  name: string
  artist: string
  album: string
  picUrl: string
  duration: number
  /** 音乐来源：'netease' | 'kuwo'，用于获取播放地址时选择优先音源 */
  source?: string
}

export interface NetPlaylist {
  id: number
  name: string
  description: string
  picUrl: string
  trackCount: number
  playCount: number
}

/** 搜索歌曲（多源：网易云 + 酷我） */
export async function searchSongs(keywords: string, limit = 30): Promise<NetSong[]> {
  // Electron 桌面端：通过 IPC 进行多源搜索（避免 CORS）
  if (window.electronAPI?.searchSongs) {
    try {
      const result = await window.electronAPI.searchSongs(keywords, limit)
      if (result && result.songs && result.songs.length > 0) {
        return result.songs
      }
    } catch (err) {
      console.warn('[Electron IPC] 搜索失败:', err)
    }
  }

  // 浏览器回退：网易云公开 API
  try {
    const url = `${BASE_URL}/search?keywords=${encodeURIComponent(keywords)}&type=1&limit=${limit}`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`搜索失败: ${res.status}`)
    const data = await res.json()
    const songs = data?.result?.songs
    if (!Array.isArray(songs)) return []

    return songs.map((s: any) => ({
      id: s.id,
      name: s.name,
      artist: (s.artists || []).map((a: any) => a.name).join(' / ') || '未知',
      album: s.album?.name || '',
      picUrl: '',
      duration: s.duration || 0,
      source: 'netease',
    }))
  } catch {
    return []
  }
}

/** 获取歌曲播放地址（多源回退 + 跨源搜索） */
export async function getSongUrl(
  id: number,
  source?: string,
  name?: string,
  artist?: string
): Promise<string | null> {
  // Electron 桌面端：通过 IPC 调用多源回退（网易云多音质 + 外链 + 酷我跨源搜索）
  if (window.electronAPI?.getSongUrl) {
    try {
      const url = await window.electronAPI.getSongUrl(id, source, name, artist)
      if (url) return url
    } catch (err) {
      console.warn('[Electron IPC] 获取播放地址失败:', err)
    }
  }

  // 浏览器/PWA 端：尝试网易云公共 API（多音质回退）
  if (source !== 'kuwo') {
    const levels = ['exhigh', 'higher', 'standard', 'lossless']
    for (const level of levels) {
      try {
        const url = `https://apis.netstart.cn/music/song/url/v1?id=${id}&level=${level}`
        const res = await fetch(url)
        if (res.ok) {
          const data = await res.json()
          const playUrl = data?.data?.[0]?.url
          if (playUrl) return playUrl
        }
      } catch (err) {
        console.warn(`[Music] 公共API(level=${level})获取播放地址失败:`, err)
      }
    }

    // 网易云外链回退
    const outerUrl = `https://music.163.com/song/media/outer/url?id=${id}.mp3`
    try {
      const res = await fetch(outerUrl, {
        method: 'GET',
        headers: { Range: 'bytes=0-0' },
        redirect: 'follow',
      })
      const contentType = res.headers.get('content-type') || ''
      if (res.ok && (contentType.startsWith('audio/') || contentType.includes('octet-stream'))) {
        return outerUrl
      }
      if (res.status === 206) {
        return outerUrl
      }
    } catch {
      // 忽略
    }
  }

  // 跨源回退：通过歌曲名+歌手在酷我搜索播放地址（浏览器端）
  if (name) {
    try {
      const kuwoUrl = await getKuwoUrlByName(name, artist || '')
      if (kuwoUrl) return kuwoUrl
    } catch (err) {
      console.warn('[Music] 酷我跨源搜索失败:', err)
    }
  }

  console.warn(`[Music] 无法获取播放地址: ${id} (${name} - ${artist})`)
  return null
}

/**
 * 通过歌曲名+歌手在酷我搜索并获取播放地址（浏览器端跨源回退）
 */
async function getKuwoUrlByName(name: string, artist: string): Promise<string | null> {
  try {
    const searchUrl = `http://search.kuwo.cn/r.s?all=${encodeURIComponent(name + ' ' + artist)}&ft=music&itemset=web_2013&client=kt&pn=0&rn=1&rformat=json&encoding=utf8`
    const searchRes = await fetch(searchUrl)
    if (!searchRes.ok) return null
    const searchData = await searchRes.json()
    const list = searchData?.abslist
    if (!Array.isArray(list) || list.length === 0) return null

    const item = list[0]
    const musicrid = item.MUSICRID || item.musicrid || ''
    const kuwoId = Number(String(musicrid).replace(/^music_/, '')) || 0
    if (kuwoId === 0) return null

    // 获取酷我播放地址
    const playUrl = `https://www.kuwo.cn/api/v1/www/music/playUrl?mid=${kuwoId}&type=music&br=128kmp3`
    const playRes = await fetch(playUrl, {
      headers: { Referer: 'https://www.kuwo.cn/' },
    })
    if (!playRes.ok) return null
    const playData = await playRes.json()
    return playData?.data?.url || null
  } catch {
    return null
  }
}

/**
 * 批量获取播放地址，返回第一首可播放的歌曲及其 URL
 * 使用并发请求加速（前 3 首同时请求），跳过无播放源的歌曲
 * @returns { song, url } 第一首可播放的歌曲和地址，全部无源则返回 null
 */
export async function findFirstPlayableSong(
  songs: NetSong[]
): Promise<{ song: NetSong; url: string } | null> {
  if (songs.length === 0) return null

  // 前 3 首并发请求，提高首播成功率
  const batchSize = Math.min(3, songs.length)
  const firstBatch = songs.slice(0, batchSize)

  const results = await Promise.all(
    firstBatch.map(async (song) => ({
      song,
      url: await getSongUrl(song.id, song.source, song.name, song.artist),
    }))
  )

  // 找到第一个有播放地址的
  const playable = results.find((r) => r.url !== null)
  if (playable && playable.url) return { song: playable.song, url: playable.url }

  // 前 3 首都无源，继续串行尝试剩余的
  for (let i = batchSize; i < songs.length; i++) {
    const url = await getSongUrl(songs[i].id, songs[i].source, songs[i].name, songs[i].artist)
    if (url) return { song: songs[i], url }
  }

  return null
}

/** 获取歌曲详情（含封面图） */
export async function getSongDetail(ids: number | number[]): Promise<NetSong[]> {
  const idStr = Array.isArray(ids) ? ids.join(',') : String(ids)
  const url = `${BASE_URL}/song/detail?ids=${idStr}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`获取歌曲详情失败: ${res.status}`)
  const data = await res.json()
  const songs = data?.songs
  if (!Array.isArray(songs)) return []

  return songs.map((s: any) => ({
    id: s.id,
    name: s.name,
    artist: (s.ar || []).map((a: any) => a.name).join(' / ') || '未知',
    album: s.al?.name || '',
    picUrl: s.al?.picUrl || '',
    duration: s.dt || 0,
    source: 'netease',
  }))
}

/** 获取精品歌单列表 */
export async function getTopPlaylists(limit = 10): Promise<NetPlaylist[]> {
  const url = `${BASE_URL}/top/playlist?limit=${limit}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`获取精品歌单失败: ${res.status}`)
  const data = await res.json()
  const playlists = data?.playlists
  if (!Array.isArray(playlists)) return []

  return playlists.map((p: any) => ({
    id: p.id,
    name: p.name,
    description: p.description || p.copywriter || '',
    picUrl: p.picUrl || p.coverImgUrl || '',
    trackCount: p.trackCount || 0,
    playCount: p.playCount || 0,
  }))
}

/** 获取歌单详情（含歌曲列表） */
export async function getPlaylistDetail(id: number): Promise<{ info: NetPlaylist | null; songs: NetSong[] }> {
  const url = `${BASE_URL}/playlist/detail?id=${id}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`获取歌单详情失败: ${res.status}`)
  const data = await res.json()
  const pl = data?.playlist
  if (!pl) return { info: null, songs: [] }

  const info: NetPlaylist = {
    id: pl.id,
    name: pl.name,
    description: pl.description || '',
    picUrl: pl.picUrl || pl.coverImgUrl || '',
    trackCount: pl.trackCount || 0,
    playCount: pl.playCount || 0,
  }

  const tracks = pl.tracks || []
  const songs: NetSong[] = tracks.map((s: any) => ({
    id: s.id,
    name: s.name,
    artist: (s.ar || []).map((a: any) => a.name).join(' / ') || '未知',
    album: s.al?.name || '',
    picUrl: s.al?.picUrl || '',
    duration: s.dt || 0,
    source: 'netease',
  }))

  return { info, songs }
}

/** 根据场景关键词搜索并返回推荐歌曲 */
export async function getSceneRecommendation(scene: string, limit = 10): Promise<NetSong[]> {
  return searchSongs(scene, limit)
}

/** 获取推荐歌单（每日推荐歌单） */
export async function getPersonalizedPlaylists(limit = 10): Promise<NetPlaylist[]> {
  const url = `${BASE_URL}/personalized?limit=${limit}`
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    const data = await res.json()
    const result = data?.result
    if (!Array.isArray(result)) return getTopPlaylists(limit)
    return result.map((p: any) => ({
      id: p.id,
      name: p.name,
      description: p.copywriter || p.description || '',
      picUrl: p.picUrl || '',
      trackCount: p.trackCount || 0,
      playCount: p.playcount || 0,
    }))
  } catch {
    return getTopPlaylists(limit)
  }
}

/** 格式化播放次数 */
export function formatPlayCount(n: number): string {
  if (n >= 100000000) return `${(n / 100000000).toFixed(1)}亿`
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`
  return String(n)
}

/** 格式化时长（毫秒 -> mm:ss） */
export function formatDuration(ms: number): string {
  if (!ms) return '0:00'
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${String(sec).padStart(2, '0')}`
}
