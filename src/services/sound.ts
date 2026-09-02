/**
 * 音效工具 - 基于 Web Audio API 实时合成简短提示音
 * 无需任何音频文件，使用 OscillatorNode 生成纯音
 *
 * 设计要点：
 * - 模块级单例 AudioContext，多次调用复用同一上下文
 * - 每个音调用 GainNode 实现平滑包络（淡入淡出），避免爆音
 * - 对不支持 Web Audio 的浏览器静默降级，不抛错
 */

/** 共享的 AudioContext 实例，避免反复创建/销毁 */
let audioContext: AudioContext | null = null

/**
 * 获取（或惰性创建）共享的 AudioContext 实例
 * 兼容旧版 Safari 的 webkitAudioContext 前缀
 *
 * @returns 可用的 AudioContext，若浏览器不支持则返回 null
 */
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null

  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext

  if (!AudioContextClass) return null

  if (!audioContext) {
    try {
      audioContext = new AudioContextClass()
    } catch {
      // 创建失败（极少见），静默降级
      return null
    }
  }

  // 某些浏览器会以 suspended 状态启动，需要手动恢复
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {
      // 恢复失败也不影响后续逻辑
    })
  }

  return audioContext
}

interface ToneOptions {
  /** 频率（Hz） */
  frequency: number
  /** 相对当前时间的开始偏移（ms） */
  startTime?: number
  /** 持续时间（ms） */
  duration?: number
  /** 峰值音量（0-1） */
  volume?: number
  /** 波形类型，默认 sine */
  type?: OscillatorType
}

/** 默认单音持续时长（ms） */
const DEFAULT_TONE_DURATION = 150
/** 默认峰值音量 */
const DEFAULT_TONE_VOLUME = 0.15

/**
 * 播放一个单独的音调
 * 使用 GainNode 的线性斜坡实现平滑包络：
 * 快速淡入 -> 短暂保持 -> 线性淡出，消除首尾咔哒声
 *
 * @param context 当前 AudioContext
 * @param options 音调参数
 */
function playTone(context: AudioContext, options: ToneOptions): void {
  const {
    frequency,
    startTime = 0,
    duration = DEFAULT_TONE_DURATION,
    volume = DEFAULT_TONE_VOLUME,
    type = 'sine',
  } = options

  const osc = context.createOscillator()
  const gain = context.createGain()

  osc.type = type
  osc.frequency.value = frequency

  const now = context.currentTime + startTime / 1000
  const durationSec = duration / 1000

  // 平滑包络：10ms 淡入 -> 中段保持 70% -> 末尾淡出
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(volume, now + 0.01)
  gain.gain.linearRampToValueAtTime(volume * 0.7, now + durationSec * 0.5)
  gain.gain.linearRampToValueAtTime(0, now + durationSec)

  osc.connect(gain)
  gain.connect(context.destination)

  osc.start(now)
  osc.stop(now + durationSec + 0.02)
}

/**
 * 依次播放一组音调
 * 通过 startTime 偏移实现音调的先后衔接
 *
 * @param tones 音调序列
 */
function playSequence(tones: ToneOptions[]): void {
  const context = getAudioContext()
  if (!context) return

  tones.forEach((tone) => playTone(context, tone))
}

/**
 * 消息提示音 - 轻柔的双音"叮咚"（类似通知音）
 * A5 -> D6，两个短促悦耳的音调
 */
export function playMessageSound(): void {
  playSequence([
    { frequency: 880, startTime: 0, duration: 120, volume: 0.12 }, // A5
    { frequency: 1174.7, startTime: 110, duration: 160, volume: 0.12 }, // D6
  ])
}

/**
 * 任务提示音 - 上升的三音阶（有推进感）
 * C5 -> E5 -> G5
 */
export function playTaskSound(): void {
  playSequence([
    { frequency: 523.25, startTime: 0, duration: 120, volume: 0.13 }, // C5
    { frequency: 659.25, startTime: 110, duration: 120, volume: 0.13 }, // E5
    { frequency: 783.99, startTime: 220, duration: 180, volume: 0.14 }, // G5
  ])
}

/**
 * 错误提示音 - 低沉下降的嗡鸣（警示感）
 * E4 -> B3，使用锯齿波增加粗糙质感
 */
export function playErrorSound(): void {
  playSequence([
    { frequency: 329.63, startTime: 0, duration: 140, volume: 0.14, type: 'sawtooth' }, // E4
    { frequency: 246.94, startTime: 120, duration: 220, volume: 0.13, type: 'sawtooth' }, // B3
  ])
}

/**
 * 成功提示音 - 明亮的上升琶音（愉悦的完成感）
 * C5 -> E5 -> G5 -> C6（大三和弦琶音）
 */
export function playSuccessSound(): void {
  playSequence([
    { frequency: 523.25, startTime: 0, duration: 100, volume: 0.12 }, // C5
    { frequency: 659.25, startTime: 90, duration: 100, volume: 0.12 }, // E5
    { frequency: 783.99, startTime: 180, duration: 100, volume: 0.12 }, // G5
    { frequency: 1046.5, startTime: 270, duration: 200, volume: 0.14 }, // C6
  ])
}
