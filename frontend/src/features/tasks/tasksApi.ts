import { useMutation, useQueryClient } from '@tanstack/react-query'

import { apiClient } from '@/lib/api/apiClient'
import type { ProjectPage } from '@/features/projects/projectsApi'

export const taskStatusValues = ['pending', 'in_progress', 'completed'] as const
export const taskStatusOptions = [
  { value: taskStatusValues[0], label: 'Pending' },
  { value: taskStatusValues[1], label: 'In Progress' },
  { value: taskStatusValues[2], label: 'Completed' },
] as const
export const taskPriorityValues = ['low', 'medium', 'high'] as const
export const taskPriorityOptions = [
  { value: taskPriorityValues[0], label: 'Low' },
  { value: taskPriorityValues[1], label: 'Medium' },
  { value: taskPriorityValues[2], label: 'High' },
] as const
export const taskSortOptions = [
  { value: 'created_at', label: 'Created date' },
  { value: 'title', label: 'Title' },
  { value: 'status', label: 'Status' },
  { value: 'priority', label: 'Priority' },
  { value: 'due_date', label: 'Due date' },
] as const

export type TaskStatus = (typeof taskStatusValues)[number]
export type TaskPriority = (typeof taskPriorityValues)[number]
export type TaskSort = (typeof taskSortOptions)[number]['value']
export type SortDirection = 'asc' | 'desc'

export interface Task {
  id: number
  project_id: number
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
  created_at: string
  updated_at: string
}

export interface TaskInput {
  title: string
  description: string | null
  status?: TaskStatus
  priority?: TaskPriority
  due_date: string | null
}

export interface TaskFilters {
  search: string
  status: TaskStatus | ''
  priority: TaskPriority | ''
  sort: TaskSort
  direction: SortDirection
  page: number
}

export interface TaskPage {
  data: Task[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export async function listTaskProjects(page: number): Promise<ProjectPage> {
  const response = await apiClient.get<ProjectPage>('/projects', {
    params: { page, per_page: 100 },
  })
  return response.data
}

export async function listProjectTasks(projectId: number, filters: TaskFilters): Promise<TaskPage> {
  const response = await apiClient.get<TaskPage>(`/projects/${projectId}/tasks`, {
    params: {
      ...(filters.search ? { search: filters.search } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
      sort: filters.sort,
      direction: filters.direction,
      page: filters.page,
      per_page: 12,
    },
  })
  return response.data
}

export async function getTask(taskId: number): Promise<Task> {
  const response = await apiClient.get<{ data: Task }>(`/tasks/${taskId}`)
  return response.data.data
}

export async function createTask({
  projectId,
  input,
}: {
  projectId: number
  input: TaskInput
}): Promise<Task> {
  const response = await apiClient.post<{ data: Task }>(`/projects/${projectId}/tasks`, input)
  return response.data.data
}

export async function updateTask({
  taskId,
  input,
}: {
  projectId: number
  taskId: number
  input: Partial<TaskInput>
}): Promise<Task> {
  const response = await apiClient.put<{ data: Task }>(`/tasks/${taskId}`, input)
  return response.data.data
}

export async function removeTask({ taskId }: { projectId: number; taskId: number }): Promise<void> {
  await apiClient.delete<{ data: { message: string } }>(`/tasks/${taskId}`)
}

export async function setTaskStatus({
  taskId,
  status,
}: {
  projectId: number
  taskId: number
  status: TaskStatus
}): Promise<Task> {
  const response = await apiClient.patch<{ data: Task }>(`/tasks/${taskId}/status`, { status })
  return response.data.data
}

export function useTaskMutations() {
  const queryClient = useQueryClient()

  async function invalidateProjectData(projectId: number) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['tasks', 'project', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['project-tasks', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['projects'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ])
  }

  const create = useMutation({
    mutationFn: createTask,
    onSuccess: async (task) => invalidateProjectData(task.project_id),
  })
  const update = useMutation({
    mutationFn: updateTask,
    onSuccess: async (task) => {
      queryClient.setQueryData(['task', task.id], task)
      await invalidateProjectData(task.project_id)
    },
  })
  const remove = useMutation({
    mutationFn: removeTask,
    onSuccess: async (_, variables) => {
      await invalidateProjectData(variables.projectId)
      queryClient.removeQueries({ queryKey: ['task', variables.taskId] })
    },
  })
  const status = useMutation({
    mutationFn: setTaskStatus,
    onSuccess: async (task) => {
      queryClient.setQueryData(['task', task.id], task)
      await invalidateProjectData(task.project_id)
    },
  })

  return { create, update, remove, status }
}
