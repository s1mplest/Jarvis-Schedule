import React from 'react'

/**
 * 轻量级 Markdown 渲染器
 * 基于正则解析，无外部依赖，支持：
 * - **加粗** -> <strong>（主题高亮色）
 * - *斜体* -> <em>
 * - 标题 # / ## / ###
 * - 无序列表（•、-、*）与有序列表（1.）
 * - 音效描述过滤（*xxx音*、*xxx音效*、*xxx声*）
 *
 * 行内解析优先匹配 **加粗**，再匹配 *斜体*，避免两者冲突
 */

/**
 * 解析行内的 Markdown 标记（**加粗**、*斜体*）
 * 通过正则一次性匹配两种语法，按捕获组区分类型
 *
 * @param text 待解析的文本片段
 * @param keyPrefix React key 前缀，保证唯一性
 * @returns 解析后的 React 节点数组
 */
function parseInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  // 优先匹配 **加粗**，再匹配 *斜体*（交替顺序保证不冲突）
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*)/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let i = 0

  while ((match = regex.exec(text)) !== null) {
    // 匹配项之前的普通文本
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    if (match[2]) {
      // **加粗**
      nodes.push(
        <strong key={`${keyPrefix}-b-${i}`} className="font-semibold text-jarvis-primary-light">
          {match[2]}
        </strong>
      )
    } else if (match[3]) {
      // *斜体*
      nodes.push(
        <em key={`${keyPrefix}-i-${i}`} className="text-jarvis-text-secondary">
          {match[3]}
        </em>
      )
    }
    lastIndex = regex.lastIndex
    i++
  }

  // 末尾剩余的普通文本
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }

  return nodes.length > 0 ? nodes : [text]
}

/**
 * 将 Markdown 文本渲染为 React 元素数组
 * 适用于放置在已设置 whitespace-pre-wrap 的父容器中
 *
 * @param text 原始 Markdown 文本
 * @returns React 节点数组（按行拆分）
 */
export function renderMarkdown(text: string): React.ReactNode {
  // 移除音效描述，如 *紧急检测音*、*播放列表加载音效*、*提示声* 等
  // 音效? 同时覆盖"音"与"音效"两种结尾
  const cleaned = text
    .replace(/\*[^*\n]{2,15}(?:音效?|声)\*/g, '')
    .replace(/\*[^*\n]{2,15}音效\*/g, '')

  // 按行拆分，逐行匹配块级语法
  const lines = cleaned.split('\n')

  return lines.map((line, idx) => {
    // 空行 -> 换行符，保持段落间距
    if (!line.trim()) return <br key={idx} />

    // 标题（注意从长到短匹配，避免 ## 被 # 误匹配）
    if (line.startsWith('### ')) {
      return (
        <h3 key={idx} className="text-sm font-semibold text-jarvis-text mt-1">
          {parseInline(line.slice(4), `h3-${idx}`)}
        </h3>
      )
    }
    if (line.startsWith('## ')) {
      return (
        <h2 key={idx} className="text-base font-semibold text-jarvis-text mt-1">
          {parseInline(line.slice(3), `h2-${idx}`)}
        </h2>
      )
    }
    if (line.startsWith('# ')) {
      return (
        <h1 key={idx} className="text-lg font-bold text-jarvis-text mt-1">
          {parseInline(line.slice(2), `h1-${idx}`)}
        </h1>
      )
    }

    // 无序列表（•、-、* 开头）
    if (/^[•\-\*]\s/.test(line)) {
      return (
        <div key={idx} className="flex gap-1.5">
          <span className="text-jarvis-primary">•</span>
          <span>{parseInline(line.replace(/^[•\-\*]\s/, ''), `li-${idx}`)}</span>
        </div>
      )
    }

    // 有序列表（1. 2. ... 开头）
    const orderedMatch = line.match(/^(\d+)\.\s(.*)/)
    if (orderedMatch) {
      return (
        <div key={idx} className="flex gap-1.5">
          <span className="text-jarvis-primary tabular-nums">{orderedMatch[1]}.</span>
          <span>{parseInline(orderedMatch[2], `ol-${idx}`)}</span>
        </div>
      )
    }

    // 普通段落
    return (
      <p key={idx} className="leading-relaxed">
        {parseInline(line, `p-${idx}`)}
      </p>
    )
  })
}
