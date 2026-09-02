export interface SubTask {
  id: string
  title: string
  estimated_hours?: number
  status: TaskStatus
  scheduled_start?: string
  scheduled_end?: string
}

export type TaskStatus = 'pending' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'postponed'

export interface Task {
  id: string
  user_id: string
  title: string
  description?: string
  status: TaskStatus
  due_date?: string
  estimated_hours?: number
  scheduled_start?: string
  scheduled_end?: string
  importance: 1 | 2 | 3 | 4 | 5
  urgency: 1 | 2 | 3 | 4 | 5
  priority_score: number
  category?: string
  tags: string[]
  subtasks: SubTask[]
  parent_task_id?: string
  source_message_id?: string
  created_at: string
  updated_at: string
  completed_at?: string
}

export type CreateTaskInput = Omit<Task, 'id' | 'user_id' | 'priority_score' | 'subtasks' | 'created_at' | 'updated_at' | 'completed_at'> & {
  subtasks?: Omit<SubTask, 'id'>[]
}

export type UpdateTaskInput = Partial<CreateTaskInput> & {
  completed_at?: string
}
