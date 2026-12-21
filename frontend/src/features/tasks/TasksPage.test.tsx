import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/lib/api/apiError'
import { ProjectDetailsPage } from '@/features/projects/ProjectDetailsPage'
import type { Project, ProjectPage } from '@/features/projects/projectsApi'
import { TaskDetailsPage } from '@/features/tasks/TaskDetailsPage'
import type { Task, TaskPage } from '@/features/tasks/tasksApi'
import { TasksPage } from '@/features/tasks/TasksPage'

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  patch: vi.fn(),
}))

vi.mock('@/lib/api/apiClient', () => ({ apiClient: api }))

const project: Project = {
  id: 21,
  user_id: 3,
  name: 'Release project',
  description: 'Prepare the release.',
  color: '#4f46e5',
  tasks_count: 2,
  created_at: '2026-12-01T10:00:00.000000Z',
  updated_at: '2026-12-01T10:00:00.000000Z',
}

const task: Task = {
  id: 104,
  project_id: project.id,
  title: 'Review final copy',
  description: 'Proofread before publishing.',
  status: 'in_progress',
  priority: 'high',
  due_date: '2026-12-28',
  created_at: '2026-12-02T10:00:00.000000Z',
  updated_at: '2026-12-02T10:00:00.000000Z',
}

function projectList(
  data: Project[],
  currentPage = 1,
  lastPage = 1,
  total = data.length,
): ProjectPage {
  return {
    data,
    meta: { current_page: currentPage, last_page: lastPage, per_page: 100, total },
  }
}

function taskList(data: Task[], currentPage = 1, lastPage = 1, total = data.length): TaskPage {
  return {
    data,
    meta: { current_page: currentPage, last_page: lastPage, per_page: 12, total },
  }
}

function renderTaskRoutes(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/tasks/:taskId" element={<TaskDetailsPage />} />
          <Route path="/projects/:projectId" element={<ProjectDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function setupTaskList() {
  api.get.mockImplementation((path: string, config?: { params?: { page?: number } }) => {
    if (path === '/projects') return Promise.resolve({ data: projectList([project]) })
    if (path === `/projects/${project.id}/tasks`) {
      return Promise.resolve({
        data: taskList([task], config?.params?.page ?? 1, 3, 25),
      })
    }
    if (path === `/tasks/${task.id}`) return Promise.resolve({ data: { data: task } })
    if (path === `/projects/${project.id}`) return Promise.resolve({ data: { data: project } })
    throw new Error(`Unexpected API request: ${path}`)
  })
}

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true
    },
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false
    },
  })
})

describe('TasksPage', () => {
  beforeEach(() => {
    api.get.mockReset()
    api.post.mockReset()
    api.put.mockReset()
    api.delete.mockReset()
    api.patch.mockReset()
  })

  it('uses the Laravel filters, sorting, and pagination parameters', async () => {
    const user = userEvent.setup()
    setupTaskList()
    renderTaskRoutes('/tasks?project=21')

    expect(await screen.findByRole('link', { name: task.title })).toBeInTheDocument()
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filter by status' }),
      'completed',
    )
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by priority' }), 'high')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort tasks by' }), 'due_date')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort direction' }), 'asc')
    await user.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'release')

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(`/projects/${project.id}/tasks`, {
        params: {
          search: 'release',
          status: 'completed',
          priority: 'high',
          sort: 'due_date',
          direction: 'asc',
          page: 1,
          per_page: 12,
        },
      })
    })

    await user.click(await screen.findByRole('button', { name: 'Next' }))
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(`/projects/${project.id}/tasks`, {
        params: {
          search: 'release',
          status: 'completed',
          priority: 'high',
          sort: 'due_date',
          direction: 'asc',
          page: 2,
          per_page: 12,
        },
      })
    })
    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument()
  })

  it('paginates the project selector beyond the first 100 projects', async () => {
    const user = userEvent.setup()
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      ...project,
      id: index + 1,
      name: `Project ${index + 1}`,
    }))
    const nextProject = { ...project, id: 101, name: 'Project 101' }
    api.get.mockImplementation((path: string, config?: { params?: { page?: number } }) => {
      if (path === '/projects') {
        const page = config?.params?.page ?? 1
        return Promise.resolve({
          data: projectList(page === 1 ? firstPage : [nextProject], page, 2, 101),
        })
      }
      if (path === `/projects/${nextProject.id}/tasks`) {
        return Promise.resolve({ data: taskList([]) })
      }
      throw new Error(`Unexpected API request: ${path}`)
    })
    renderTaskRoutes('/tasks')

    await user.click(await screen.findByRole('button', { name: 'Next projects' }))
    expect(await screen.findByRole('option', { name: 'Project 101' })).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/projects', { params: { page: 2, per_page: 100 } })

    await user.selectOptions(screen.getByLabelText('Project'), String(nextProject.id))
    expect(await screen.findByRole('heading', { name: 'No tasks yet' })).toBeInTheDocument()
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        `/projects/${nextProject.id}/tasks`,
        expect.objectContaining({ params: expect.objectContaining({ page: 1 }) }),
      )
    })
  })

  it('creates tasks, maps Laravel validation errors, and prevents duplicate submissions', async () => {
    const user = userEvent.setup()
    const newTask: Task = {
      ...task,
      id: 105,
      title: 'Publish release notes',
      description: 'Prepare public notes.',
      status: 'pending',
      priority: 'medium',
      due_date: null,
    }
    let created = false
    let completeCreate: (() => void) | undefined
    api.get.mockImplementation((path: string) => {
      if (path === '/projects') return Promise.resolve({ data: projectList([project]) })
      if (path === `/projects/${project.id}/tasks`) {
        return Promise.resolve({
          data: taskList(created ? [newTask, task] : [task], 1, 1, created ? 2 : 1),
        })
      }
      throw new Error(`Unexpected API request: ${path}`)
    })
    api.post.mockRejectedValueOnce(
      new ApiError('The given data was invalid.', 422, {
        title: ['The title field is required.'],
      }),
    )
    api.post.mockImplementationOnce(() => {
      return new Promise((resolve) => {
        completeCreate = () => {
          created = true
          resolve({ data: { data: newTask } })
        }
      })
    })
    renderTaskRoutes('/tasks?project=21')

    await user.click(await screen.findByRole('button', { name: 'New task' }))
    await user.click(screen.getByRole('button', { name: 'Create task' }))
    expect(await screen.findByText('The title field is required.')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith(`/projects/${project.id}/tasks`, {
      title: '',
      description: null,
      due_date: null,
    })

    await user.type(screen.getByLabelText('Task title'), newTask.title)
    await user.type(screen.getByLabelText(/Description/), newTask.description ?? '')
    await user.selectOptions(screen.getByLabelText('Status'), 'pending')
    await user.selectOptions(screen.getByLabelText('Priority'), 'medium')
    await user.click(screen.getByRole('button', { name: 'Create task' }))

    const savingButton = await screen.findByRole('button', { name: 'Saving…' })
    expect(savingButton).toBeDisabled()
    expect(api.post).toHaveBeenCalledTimes(2)
    if (!completeCreate) throw new Error('Expected the task create request to be pending.')
    completeCreate()

    expect(await screen.findByRole('link', { name: newTask.title })).toBeInTheDocument()
    expect(api.post).toHaveBeenLastCalledWith(`/projects/${project.id}/tasks`, {
      title: newTask.title,
      description: 'Prepare public notes.',
      status: 'pending',
      priority: 'medium',
      due_date: null,
    })
  })

  it('updates status, priority, and task details, then confirms deletion', async () => {
    const user = userEvent.setup()
    let currentTask = task
    let deleted = false
    api.get.mockImplementation((path: string) => {
      if (path === '/projects') return Promise.resolve({ data: projectList([project]) })
      if (path === `/projects/${project.id}/tasks`) {
        return Promise.resolve({ data: taskList(deleted ? [] : [currentTask]) })
      }
      if (path === `/tasks/${task.id}`) return Promise.resolve({ data: { data: currentTask } })
      if (path === `/projects/${project.id}`) return Promise.resolve({ data: { data: project } })
      throw new Error(`Unexpected API request: ${path}`)
    })
    api.patch.mockImplementation((_path: string, input: { status: Task['status'] }) => {
      currentTask = { ...currentTask, status: input.status }
      return Promise.resolve({ data: { data: currentTask } })
    })
    api.put.mockImplementation((_path: string, input: Partial<Task>) => {
      currentTask = { ...currentTask, ...input }
      return Promise.resolve({ data: { data: currentTask } })
    })
    api.delete.mockImplementation(() => {
      deleted = true
      return Promise.resolve({ data: { data: { message: 'Task deleted successfully.' } } })
    })
    renderTaskRoutes('/tasks?project=21')

    await screen.findByRole('link', { name: task.title })
    await user.selectOptions(
      screen.getByRole('combobox', { name: `Status for ${task.title}` }),
      'completed',
    )
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith(`/tasks/${task.id}/status`, { status: 'completed' })
    })
    await user.selectOptions(
      screen.getByRole('combobox', { name: `Priority for ${task.title}` }),
      'low',
    )
    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(`/tasks/${task.id}`, { priority: 'low' })
    })

    await user.click(screen.getByRole('button', { name: `Edit ${task.title}` }))
    await user.clear(screen.getByLabelText('Task title'))
    await user.type(screen.getByLabelText('Task title'), 'Review updated copy')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('link', { name: 'Review updated copy' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete Review updated copy' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete task?' })
    expect(within(dialog).getByText(/Are you sure you want to delete/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete task' }))
    expect(await screen.findByRole('heading', { name: 'No tasks yet' })).toBeInTheDocument()
    expect(api.delete).toHaveBeenCalledWith(`/tasks/${task.id}`)
  })

  it('shows an empty state when the account has no projects', async () => {
    api.get.mockResolvedValue({ data: projectList([]) })
    renderTaskRoutes('/tasks')
    expect(
      await screen.findByRole('heading', { name: 'Create a project first' }),
    ).toBeInTheDocument()
  })

  it('shows a loading state while projects are being fetched', () => {
    api.get.mockImplementation(() => new Promise(() => {}))
    renderTaskRoutes('/tasks?project=21')
    expect(screen.getByRole('status')).toHaveTextContent('Loading projects')
  })

  it('shows an empty state when the selected project has no tasks', async () => {
    api.get.mockImplementation((path: string) => {
      if (path === '/projects') return Promise.resolve({ data: projectList([project]) })
      if (path === `/projects/${project.id}/tasks`) return Promise.resolve({ data: taskList([]) })
      throw new Error(`Unexpected API request: ${path}`)
    })
    renderTaskRoutes('/tasks?project=21')
    expect(await screen.findByRole('heading', { name: 'No tasks yet' })).toBeInTheDocument()
  })

  it('shows an error and retries when the selected project task request fails', async () => {
    const user = userEvent.setup()
    let taskRequests = 0
    api.get.mockImplementation((path: string) => {
      if (path === '/projects') return Promise.resolve({ data: projectList([project]) })
      if (path === `/projects/${project.id}/tasks`) {
        if (taskRequests++ === 0) return Promise.reject(new Error('Task service unavailable.'))
        return Promise.resolve({ data: taskList([task]) })
      }
      throw new Error(`Unexpected API request: ${path}`)
    })
    renderTaskRoutes('/tasks?project=21')

    expect(await screen.findByRole('alert')).toHaveTextContent('Task service unavailable.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: task.title })).toBeInTheDocument()
  })

  it('shows task details and updates status and priority using their API routes', async () => {
    const user = userEvent.setup()
    let currentTask = task
    api.get.mockImplementation((path: string) => {
      if (path === `/tasks/${task.id}`) return Promise.resolve({ data: { data: currentTask } })
      if (path === `/projects/${project.id}`) return Promise.resolve({ data: { data: project } })
      throw new Error(`Unexpected API request: ${path}`)
    })
    api.patch.mockImplementation((_path: string, input: { status: Task['status'] }) => {
      currentTask = { ...currentTask, status: input.status }
      return Promise.resolve({ data: { data: currentTask } })
    })
    api.put.mockImplementation((_path: string, input: Partial<Task>) => {
      currentTask = { ...currentTask, ...input }
      return Promise.resolve({ data: { data: currentTask } })
    })
    renderTaskRoutes(`/tasks/${task.id}`)

    expect(await screen.findByRole('heading', { name: task.title })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View project' })).toHaveAttribute(
      'href',
      `/projects/${project.id}`,
    )
    await user.selectOptions(screen.getByRole('combobox', { name: 'Task status' }), 'completed')
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(`/tasks/${task.id}/status`, { status: 'completed' }),
    )
    await user.selectOptions(screen.getByRole('combobox', { name: 'Task priority' }), 'medium')
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`/tasks/${task.id}`, { priority: 'medium' }),
    )
  })
})
