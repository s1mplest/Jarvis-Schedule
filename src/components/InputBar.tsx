import { useState, useRef, useEffect, useCallback } from 'react'
import { Mic, MicOff, Send, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface InputBarProps {
  onSend: (text: string) => void
  disabled?: boolean
  placeholder?: string
}

// ============================================================
// WAV 编码工具
// ============================================================

/** 将 Float32Array PCM 数据编码为 WAV ArrayBuffer（16kHz/16bit/mono） */
function encodeWAV(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  // RIFF header
  writeString(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  writeString(8, 'WAVE')

  // fmt chunk
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true) // chunk size
  view.setUint16(20, 1, true) // audio format = PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample

  // data chunk
  writeString(36, 'data')
  view.setUint32(40, samples.length * 2, true)

  // 写入采样数据（float32 → int16）
  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    offset += 2
  }

  return buffer
}

/** ArrayBuffer 转 base64 字符串 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000 // 32KB chunks to avoid call stack overflow
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode.apply(null, Array.from(chunk))
  }
  return btoa(binary)
}

// ============================================================
// SpeechRecognition 类型定义（浏览器原生 API，TS 未内置）
// ============================================================
interface SpeechRecognitionInstance extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: any) => void) | null
  onerror: ((event: any) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}

// 跨浏览器 SpeechRecognition 封装（用于开发环境）
const WebSpeechRecognition: (new () => SpeechRecognitionInstance) | null =
  typeof window !== 'undefined'
    ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) || null
    : null

// ============================================================
// InputBar 组件
// ============================================================
export function InputBar({ onSend, disabled = false, placeholder = '告诉贾维斯你今天要做什么...' }: InputBarProps) {
  const [text, setText] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isRecognizing, setIsRecognizing] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)

  // ====== 录音相关 refs ======
  const audioContextRef = useRef<AudioContext | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const chunksRef = useRef<Float32Array[]>([])
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)

  // ====== 检测可用的语音识别方式 ======
  const electronAPI = (window as any).electronAPI
  const hasElectronSpeech = !!electronAPI?.speechToText
  const hasWebSpeech = !!WebSpeechRecognition
  const isSupported = hasElectronSpeech || hasWebSpeech

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // ====== 停止录音（Electron 模式：编码 WAV 并发送到主进程识别） ======
  const stopAndRecognize = useCallback(async () => {
    const processor = processorRef.current
    const source = sourceRef.current
    const stream = mediaStreamRef.current
    const audioContext = audioContextRef.current

    // 断开音频处理链
    if (processor) processor.disconnect()
    if (source) source.disconnect()
    if (stream) stream.getTracks().forEach((t) => t.stop())

    setIsRecording(false)
    setIsRecognizing(true)

    try {
      const sampleRate = audioContext?.sampleRate || 16000
      const chunks = chunksRef.current

      // 合并所有音频块
      const totalLength = chunks.reduce((acc, c) => acc + c.length, 0)
      if (totalLength === 0) {
        console.warn('[Speech] 未录制到音频数据')
        return
      }

      const samples = new Float32Array(totalLength)
      let offset = 0
      for (const chunk of chunks) {
        samples.set(chunk, offset)
        offset += chunk.length
      }

      // 编码为 WAV 并转 base64
      const wavBuffer = encodeWAV(samples, sampleRate)
      const base64 = arrayBufferToBase64(wavBuffer)

      // 发送到主进程进行语音识别
      const result = await electronAPI.speechToText(base64)
      if (result && result.trim()) {
        onSend(result.trim())
      }
    } catch (err) {
      console.error('[Speech] 语音识别失败:', err)
    } finally {
      setIsRecognizing(false)
      // 清理资源
      if (audioContext) {
        try { await audioContext.close() } catch {}
      }
      audioContextRef.current = null
      mediaStreamRef.current = null
      sourceRef.current = null
      processorRef.current = null
      chunksRef.current = []
    }
  }, [electronAPI, onSend])

  // ====== 开始录音 ======
  const startRecording = useCallback(async () => {
    if (isRecording || isRecognizing || disabled) return

    if (hasElectronSpeech) {
      // ====== Electron EXE 模式：AudioContext 录音 + IPC 识别 ======
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
          },
        })
        mediaStreamRef.current = stream

        const audioContext = new AudioContext({ sampleRate: 16000 })
        audioContextRef.current = audioContext

        const source = audioContext.createMediaStreamSource(stream)
        sourceRef.current = source

        // ScriptProcessorNode 虽然已标记 deprecated，但兼容性最好
        const processor = audioContext.createScriptProcessor(4096, 1, 1)
        processorRef.current = processor

        chunksRef.current = []
        processor.onaudioprocess = (e: AudioProcessingEvent) => {
          const inputData = e.inputBuffer.getChannelData(0)
          chunksRef.current.push(new Float32Array(inputData))
        }

        source.connect(processor)
        processor.connect(audioContext.destination)

        setIsRecording(true)
      } catch (err) {
        console.error('[Speech] 麦克风访问失败:', err)
      }
    } else if (hasWebSpeech) {
      // ====== 开发模式：使用浏览器原生 webkitSpeechRecognition ======
      const recognition = new WebSpeechRecognition!()
      recognition.lang = 'zh-CN'
      recognition.continuous = false
      recognition.interimResults = true
      recognition.maxAlternatives = 1

      let finalTranscript = ''

      recognition.onstart = () => {
        setIsRecording(true)
      }

      recognition.onresult = (event: any) => {
        let interim = ''
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i]
          if (result.isFinal) {
            finalTranscript += result[0].transcript
          } else {
            interim += result[0].transcript
          }
        }
        setText(finalTranscript || interim)
      }

      recognition.onerror = (event: any) => {
        console.warn('[Speech] 语音识别错误:', event.error)
        setIsRecording(false)
      }

      recognition.onend = () => {
        setIsRecording(false)
        recognitionRef.current = null
        if (finalTranscript.trim()) {
          onSend(finalTranscript.trim())
          setText('')
          finalTranscript = ''
        }
      }

      recognitionRef.current = recognition
      recognition.start()
    }
  }, [isRecording, isRecognizing, disabled, onSend, hasElectronSpeech, hasWebSpeech])

  // ====== 停止录音 ======
  const stopRecording = useCallback(() => {
    if (hasElectronSpeech) {
      // Electron 模式：异步编码 + 识别
      stopAndRecognize()
    } else if (recognitionRef.current) {
      // 开发模式：停止 webkitSpeechRecognition
      recognitionRef.current.stop()
      recognitionRef.current = null
      setIsRecording(false)
    }
  }, [hasElectronSpeech, stopAndRecognize])

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording()
    } else {
      startRecording()
    }
  }

  const handleSend = () => {
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    if (isRecording) stopRecording()
    onSend(trimmed)
    setText('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  // ====== 麦克风按钮状态 ======
  const micButtonContent = () => {
    if (isRecognizing) return <Loader2 size={16} className="animate-spin" />
    if (isRecording) return <MicOff size={16} />
    return <Mic size={16} />
  }

  const micButtonTitle = () => {
    if (isRecognizing) return '识别中...'
    if (isRecording) return '停止录音'
    if (!isSupported) return '当前环境不支持语音识别'
    return '语音输入'
  }

  const inputPlaceholder = () => {
    if (isRecognizing) return '识别中...'
    if (isRecording) return '正在聆听...'
    return placeholder
  }

  return (
    <div className="liquid-glass-input flex items-center gap-2 mx-3 mb-3 px-3 py-2.5 rounded-xl transition-all">
      <button
        onClick={toggleRecording}
        disabled={!isSupported || disabled || isRecognizing}
        className={cn(
          'transition-colors flex-shrink-0',
          isRecording
            ? 'text-red-400 animate-pulse'
            : isRecognizing
              ? 'text-jarvis-primary'
              : 'text-jarvis-text-tertiary hover:text-jarvis-text-secondary',
          !isSupported && 'opacity-30 cursor-not-allowed'
        )}
        title={micButtonTitle()}
      >
        {micButtonContent()}
      </button>
      <input
        ref={inputRef}
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={inputPlaceholder()}
        disabled={disabled}
        className="flex-1 bg-transparent border-none outline-none text-sm text-jarvis-text placeholder-jarvis-text-muted font-sans"
      />
      <button
        onClick={handleSend}
        disabled={!text.trim() || disabled}
        className="w-7 h-7 rounded-full bg-jarvis-gradient flex items-center justify-center flex-shrink-0 shadow-[0_2px_8px_rgba(59,130,246,0.3)] disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
      >
        <Send size={14} className="text-white fill-white" />
      </button>
    </div>
  )
}
