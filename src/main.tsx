import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { testSupabaseConnection } from '@/lib/supabase'
import './index.css'

// 启动时测试 Supabase 连接
testSupabaseConnection().catch(() => {
  // 连接失败，应用将以离线模式运行
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)