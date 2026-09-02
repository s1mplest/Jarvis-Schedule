<div align="center">

# 贾维斯智能日程管家

### 你的私人 AI 管家 — 对话即日程，专注即心流

[![Version](https://img.shields.io/badge/version-0.9.5-blue?style=flat-square)](https://github.com/s1mplest/Jarvis-Schedule/releases)
[![Electron](https://img.shields.io/badge/Electron-43-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D4?style=flat-square&logo=windows10&logoColor=white)](https://github.com/s1mplest/Jarvis-Schedule/releases)

</div>

---

## 简介

**贾维斯** 是一款融合 **AI 对话**、**智能日程管理**、**音乐推荐** 与 **心流专注** 的桌面应用。

说一句话就能创建日程，AI 会自动理解时间、重要度并主动补充缺失信息。逾期任务自动提醒并提升优先级，心流状态帮你专注做事，多源音乐播放让工作更有节奏。

> 所有数据云端同步，跨设备无缝衔接。未登录时数据安全保存在本地。

---

## 核心功能

### AI 对话
- 自然语言创建日程：`"下周3下午我有个面试"` → 自动提取日期、时间、事件类型
- 智能语义理解：`"3点有个会议"` → 根据当前时间智能判断上午/下午
- 主动补充信息：缺少截止日期时 AI 会友好追问，不会盲目创建
- AI 结合用户习惯分析优先级

### 日程管理
- 优先级智能排序：`分数 = 重要度 × 紧急度 × 时间权重`
- 时间权重：距截止 3+ 天 ×1.0 → 1-3 天 ×1.5 → 当天 ×2.5 → 逾期 ×3.0+
- 逾期自动检测：每日首次启动检测逾期任务，自动提升重要度 +1
- 桌面通知提醒：系统弹窗 + 类型化提示音
- 状态标签：折叠状态即可看到"待处理 / 已排期 / 已逾期"

### 心流状态（番茄钟）
- 对话激活：`"开始25分钟心流"` → 自动跳转心流界面
- 手动激活：底部导航栏一键进入
- 时停视觉特效：开始时全屏暗色滤镜覆盖，结束时色彩回流动画 + 玻璃破碎音效
- 自定义设置：5-90 分钟专注时长、休息时间、结束提示音（音乐片段或默认音效）
- SVG 渐变进度环 + 展开式设置菜单

### 音乐推荐
- **多源播放**：网易云 + 酷我音乐，多音质自动回退
- **场景化推荐**：写代码、看书、学习、放松…根据场景智能推荐
- **每日推荐**：Fisher-Yates 洗牌算法，每日 12 首保持一致
- **悬浮球控制**：48px 圆形浮球，点击展开迷你面板，支持拖拽
- **智能方向展开**：根据浮球位置自动计算展开方向，避免遮挡
- **我的收藏**：红心标记 + 收藏列表 + 播放全部
- **语音播放**：`"播放周杰伦的歌"` → 自动搜索并播放第一首
- **序号播放**：`"播放第3首"` → 播放列表中第 N 首

### 邮箱集成
- IMAP 协议：支持 QQ / 163 / Outlook / 自定义邮箱
- AI 自动分析：读取邮件正文 → OpenRouter (DeepSeek) 提取任务信息
- 自动安排任务：标题、截止日期、重要度、紧急度、预估工时
- 授权码仅存本地，不上传云端

### 语音识别
- Windows SAPI 离线中文语音输入
- 多策略语法加载（DictationGrammar + GrammarBuilder）
- 详细诊断日志（stderr `[STT-DIAG]` 标记）

### 云端同步
- Supabase 后端 + 匿名登录
- 用户数据隔离：RLS 行级安全 + userId 后缀 localStorage
- 账号注册/登录：邮箱+密码，UI 显示"账号"
- 匿名数据迁移：登录/注册后自动迁移本地数据到云端
- 混合存储：任务/偏好存云端，聊天记录/成就/音乐数据存本地

### 自动更新
- GitHub Releases 热更新
- 应用内弹窗提示 + 更新日志
- electron-updater 增量更新

---

## 界面预览

采用 **液态玻璃（Liquid Glass）** 设计语言：

```
┌─────────────────────────────────┐
│  ▣ 贾维斯            ─ □ ✕     │  ← 无边框自定义标题栏
├─────────────────────────────────┤
│                                 │
│   ┌───────────────────────┐     │
│   │ 🎯 AI 对话区域        │     │  ← 液态玻璃卡片
│   │ 用户: 下周3下午面试    │     │
│   │ 贾维斯: 已创建日程... │     │
│   └───────────────────────┘     │
│                                 │
│          [输入框]  [发送]       │
│                                 │
├─────────────────────────────────┤
│  💬 对话  📋 日程  ⏰ 心流  🎵  │  ← 底部液态玻璃导航
└─────────────────────────────────┘
```

**视觉特性**：
- `backdrop-filter: blur(40px) saturate(180%)` 毛玻璃效果
- 暗色科技风主题 + 低白透明度
- 悬停光效：水平扫光过渡动画
- 支持亮色/暗色主题切换

---

## 下载安装

### 方式一：直接下载安装包（推荐）

前往 [Releases 页面](https://github.com/s1mplest/Jarvis-Schedule/releases) 下载最新版本：

- **`贾维斯 Setup 0.9.5.exe`** — Windows 安装程序（约 103 MB）
- 支持自定义安装路径、创建桌面/开始菜单快捷方式
- 安装后自动检测更新

### 方式二：从源码构建

```bash
# 克隆仓库
git clone https://github.com/s1mplest/Jarvis-Schedule.git
cd Jarvis-Schedule

# 安装依赖
npm install

# 开发模式运行
npm run electron:dev

# 打包构建
npm run electron:build

# 发布到 GitHub Releases（需要 GH_TOKEN）
$env:GH_TOKEN = "your_token"
npm run electron:publish
```

---

## 开发指南

### 技术栈

| 技术 | 说明 |
|------|------|
| Electron 43 | 跨平台桌面运行时 |
| React 18 + TypeScript | 前端框架 |
| Vite 5 | 构建工具 |
| Zustand | 状态管理（持久化） |
| Tailwind CSS 3 | 原子化 CSS 框架 |
| Supabase | 后端数据库 + 认证 |
| electron-builder 25 | 打包工具 |
| electron-updater | 自动更新 |
| imapflow | 邮箱 IMAP 协议 |
| OpenRouter (DeepSeek) | AI 邮件分析 |

### 项目结构

```
Jarvis-Schedule/
├── electron/
│   ├── main.cjs          # Electron 主进程
│   └── preload.cjs       # 预加载脚本（IPC 桥接）
├── src/
│   ├── components/       # React 组件
│   │   ├── TaskListItem.tsx    # 日程列表项
│   │   ├── MusicPlayer.tsx     # 悬浮音乐播放器
│   │   ├── DailyBriefing.tsx  # 每日简报
│   │   ├── LoginPrompt.tsx     # 登录引导
│   │   └── TimeStopOverlay.tsx # 心流时停特效
│   ├── pages/            # 页面
│   │   ├── ChatPage.tsx       # AI 对话页
│   │   ├── TaskListPage.tsx   # 日程管理页
│   │   ├── FlowStatePage.tsx  # 心流状态页
│   │   ├── MusicPage.tsx      # 音乐页
│   │   ├── AchievementPage.tsx
│   │   └── SettingsPage.tsx   # 设置页
│   ├── services/         # 业务逻辑
│   │   ├── intentParser.ts    # 意图解析器
│   │   ├── priority.ts        # 优先级计算
│   │   ├── overdueTaskChecker.ts
│   │   ├── changelog.ts       # 更新日志
│   │   ├── notification.ts    # 桌面通知
│   │   ├── emailAI.ts         # 邮件 AI 分析
│   │   ├── timeSync.ts        # 时间同步
│   │   └── auth.ts            # 认证
│   ├── stores/           # Zustand 状态
│   │   ├── taskStore.ts
│   │   ├── chatStore.ts
│   │   ├── settingsStore.ts
│   │   ├── musicStore.ts
│   │   └── achievementStore.ts
│   ├── types/            # TypeScript 类型
│   ├── constants/        # 常量配置
│   └── lib/              # 工具函数
├── public/               # 静态资源
│   └── logo-j.jpg       # 应用 Logo
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── tsconfig.json
```

### 开发命令

```bash
npm run dev              # 启动 Vite 开发服务器
npm run electron:dev     # Electron 开发模式
npm run build            # 构建前端
npm run electron:build   # 打包 Windows 安装包
npm run electron:publish # 打包并发布到 GitHub
```

### 关键设计决策

- **混合优先级**：本地算法（重要度 × 紧急度 × 时间权重）+ AI 增强
- **混合输入**：快速输入 + 结构化表单 + 自然语言
- **混合存储**：云端（Supabase）+ 本地（localStorage），按数据类型分流
- **IPC 代理**：音乐 API 通过 Electron 主进程代理，绕过浏览器 CORS
- **路由懒加载**：非首屏页面 React.lazy 按需加载
- **无边框窗口**：自定义标题栏 + IPC 窗口控制

---

## 更新日志

### v0.9.5

**新增功能：**
1. 心流状态（番茄钟）功能，支持对话和手动启用
2. 时停视觉特效与结束动画
3. 系统桌面通知（Windows 弹窗）及提示音
4. 播放音乐时自动播放，支持「播放第N首」指令
5. 逾期任务自动检测与优先级提升

**修复内容：**
1. 修复 AI 时间判断不准确的问题
2. 修复通知弹窗无法弹出的问题
3. 优化语义理解，支持「3点有个会议」等自然表达
4. 修复心流结束动画失效的问题
5. 优化任务列表界面，移除多余元素

<details>
<summary>查看历史版本</summary>

### v0.9.4

**新增功能：**
1. 阅读邮箱内容，AI 自动分析和安排任务功能
2. 修改显示名称功能
3. 未登录时主动引导提示

**修复内容：**
1. 修复应用端语音识别失败问题
2. 优化了部分语义表述不能正确生成任务的问题
3. 修复了部分情况下任务无法正常创建的问题
4. 修复了部分情况下上下文丢失的问题

### v0.9.3
- 新增心流状态专注模式
- 新增多维度日程管理
- 新增邮箱集成（QQ/163/Outlook IMAP，AI 自动分析任务）
- 新增用户认证系统
- 新增自动更新功能

### v0.9.0
- 初始版本发布

</details>

---

## 配置说明

### 环境变量

| 变量名 | 说明 | 必填 |
|--------|------|------|
| `GH_TOKEN` | GitHub Personal Access Token（发布用，`repo` 权限） | 发布时必填 |

### Supabase 配置

应用使用 Supabase 作为后端，需要在 Supabase 项目中创建以下表：

- `tasks` — 用户日程
- `user_preferences` — 用户偏好设置（包含 `display_name` 列，默认值 `访客`）

启用行级安全（RLS）策略实现用户数据隔离。

---

## 平台支持

| 平台 | 状态 |
|------|------|
| Windows 10/11 | 已支持 |
| macOS | 规划中 |
| Linux | 暂不支持 |

---

## 反馈与贡献

欢迎提交 [Issue](https://github.com/s1mplest/Jarvis-Schedule/issues) 反馈问题或提出建议。

---

## 许可证

本项目采用 [MIT License](LICENSE)。

---

<div align="center">

**贾维斯** — 让 AI 帮你管好每一天

Made with care for people who value their time.

</div>
