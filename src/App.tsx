import { BrowserRouter, Routes, Route } from 'react-router-dom'
import ChatPage from './pages/ChatPage'
import SchedulePage from './pages/SchedulePage'

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-jarvis-bg text-jarvis-text">
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

export default App