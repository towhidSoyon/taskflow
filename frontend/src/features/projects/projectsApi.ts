import { useMutation, useQueryClient } from '@tanstack/react-query'

import { apiClient } from '@/lib/api/apiClient'

export interface Project {
  id: number
  user_id: number
  name: string
  description: string | null
  color: string | null
  tasks_count: number
  created_at: string
  updated_at: string
}

export interface ProjectInput {
  name: string
  description: string | null
  color: string | null
}

export interface ProjectPage {
  data: Project[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export async function listProjects(
  search: string,
  page: number,
  perPage = 12,
): Promise<ProjectPage> {
  const response = await apiClient.get<ProjectPage>('/projects', {
    params: {
      ...(search ? { search } : {}),
      page,
      per_page: perPage,
    },
  })

  return response.data
}

export async function getProject(id: number): Promise<Project> {
  const response = await apiClient.get<{ data: Project }>(`/projects/${id}`)
  return response.data.data
}

export async function createProject(input: ProjectInput): Promise<Project> {
  const response = await apiClient.post<{ data: Project }>('/projects', input)
  return response.data.data
}

export async function updateProject({
  id,
  ...input
}: ProjectInput & { id: number }): Promise<Project> {
  const response = await apiClient.put<{ data: Project }>(`/projects/${id}`, input)
  return response.data.data
}

export async function deleteProject(id: number): Promise<void> {
  await apiClient.delete<{ data: { message: string } }>(`/projects/${id}`)
}

export function useProjectMutations() {
  const queryClient = useQueryClient()

  async function invalidateProjectLists() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['projects'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ])
  }

  const create = useMutation({
    mutationFn: createProject,
    onSuccess: invalidateProjectLists,
  })
  const update = useMutation({
    mutationFn: updateProject,
    onSuccess: async (project) => {
      await Promise.all([
        invalidateProjectLists(),
        queryClient.invalidateQueries({ queryKey: ['project', project.id] }),
      ])
    },
  })
  const remove = useMutation({
    mutationFn: deleteProject,
    onSuccess: async (_, id) => {
      await invalidateProjectLists()
      queryClient.removeQueries({ queryKey: ['project', id] })
      queryClient.removeQueries({ queryKey: ['project-tasks', id] })
    },
  })

  return { create, update, remove }
}
