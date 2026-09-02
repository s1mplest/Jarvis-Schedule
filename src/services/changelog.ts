/**
 * 版本更新日志
 *
 * GitHub Releases 的 releaseNotes 可能是 markdown/HTML 格式，
 * 直接在弹窗中渲染会出现乱码。这里用静态中文更新日志替代。
 */

interface ChangelogEntry {
  features: string[]
  fixes: string[]
}

const CHANGELOG_MAP: Record<string, ChangelogEntry> = {
  '0.9.5': {
    features: [
      '新增心流状态（番茄钟）功能，支持对话和手动启用',
      '新增时停视觉特效与结束动画',
      '新增系统桌面通知（Windows 弹窗）及提示音',
      '新增播放音乐时自动播放，支持「播放第N首」指令',
      '新增逾期任务自动检测与优先级提升',
    ],
    fixes: [
      '修复AI时间判断不准确的问题',
      '修复通知弹窗无法弹出的问题',
      '优化语义理解，支持「3点有个会议」等自然表达',
      '修复心流结束动画失效的问题',
      '优化任务列表界面，移除多余元素',
    ],
  },
  '0.9.4': {
    features: [
      '新增阅读邮箱内容，AI自动分析和安排任务功能',
      '新增修改显示名称功能',
      '新增为登录时主动引导提示',
    ],
    fixes: [
      '修复应用端语音识别失败问题',
      '优化了部分语义表述不能正确生成任务的问题',
      '修复了部分情况下任务无法正常创建的问题',
      '修复了部分情况下上下文丢失的问题',
    ],
  },
}

/**
 * 获取指定版本的更新日志文本
 * 如果没有匹配的版本，返回 null（由调用方决定回退策略）
 */
export function getChangelogText(version: string): string | null {
  const entry = CHANGELOG_MAP[version]
  if (!entry) return null

  const lines: string[] = []

  if (entry.features.length > 0) {
    lines.push('更新内容：')
    entry.features.forEach((f, i) => {
      lines.push(`${i + 1}. ${f}`)
    })
  }

  if (entry.fixes.length > 0) {
    if (lines.length > 0) lines.push('')
    lines.push('修复内容：')
    entry.fixes.forEach((f, i) => {
      lines.push(`${i + 1}. ${f}`)
    })
  }

  return lines.join('\n')
}
