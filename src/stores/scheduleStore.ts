import { create } from 'zustand'

export type ViewType = 'day' | 'week' | 'list'

interface ScheduleState {
  currentDate: Date
  viewType: ViewType
  setCurrentDate: (date: Date) => void
  setViewType: (view: ViewType) => void
  goToToday: () => void
  goNext: () => void
  goPrev: () => void
}

export const useScheduleStore = create<ScheduleState>((set, get) => ({
  currentDate: new Date(),
  viewType: 'day',

  setCurrentDate: (date) => set({ currentDate: date }),
  setViewType: (view) => set({ viewType: view }),

  goToToday: () => set({ currentDate: new Date() }),

  goNext: () => {
    const { currentDate, viewType } = get()
    const next = new Date(currentDate)
    if (viewType === 'day') next.setDate(next.getDate() + 1)
    else if (viewType === 'week') next.setDate(next.getDate() + 7)
    set({ currentDate: next })
  },

  goPrev: () => {
    const { currentDate, viewType } = get()
    const prev = new Date(currentDate)
    if (viewType === 'day') prev.setDate(prev.getDate() - 1)
    else if (viewType === 'week') prev.setDate(prev.getDate() - 7)
    set({ currentDate: prev })
  },
}))