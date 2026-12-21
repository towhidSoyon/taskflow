import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/lib/api/apiError'

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/lib/api/apiClient', () => ({ apiClient: api }))

import { ProjectDetailsPage } from '@/features/projects/ProjectDetailsPage'
import { ProjectsPage } from '@/features/projects/ProjectsPage'
import type { Project, ProjectPage } from '@/features/projects/projectsApi'

const project: Project = {
  id: 21,
  user_id: 3,
  name: 'Product launch',
  description: 'Prepare the release plan.',
  color: '#4f46e5',
  tasks_count: 4,
  created_at: '2026-12-01T10:00:00.000000Z',
  updated_at: '2026-12-01T10:00:00.000000Z',
}

function projectPage(
  data: Project[],
  currentPage = 1,
  lastPage = 1,
  total = data.length,
): ProjectPage {
  return {
    data,
    meta: { current_page: currentPage, last_page: lastPage, per_page: 12, total },
  }
}

function renderProjects(path = '/projects') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<ProjectDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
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

describe('ProjectsPage', () => {
  beforeEach(() => {
    api.get.mockReset()
    api.post.mockReset()
    api.put.mockReset()
    api.delete.mockReset()
  })

  it('lists projects, searches the API, and paginates using Laravel metadata', async () => {
    const user = userEvent.setup()
    const matchingProject = { ...project, name: 'Launch planning' }
    const secondPageProject = { ...project, id: 22, name: 'Launch retrospective' }
    api.get.mockImplementation(
      (_path: string, config?: { params?: { search?: string; page?: number } }) => {
        const search = config?.params?.search
        const page = config?.params?.page ?? 1
        if (search === 'launch' && page === 2) {
          return Promise.resolve({ data: projectPage([secondPageProject], 2, 2, 13) })
        }
        if (search === 'launch') {
          return Promise.resolve({ data: projectPage([matchingProject], 1, 2, 13) })
        }
        return Promise.resolve({ data: projectPage([project]) })
      },
    )
    renderProjects()

    expect(await screen.findByRole('link', { name: 'Product launch' })).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()

    const search = screen.getByRole('searchbox', { name: 'Search projects' })
    await user.type(search, 'launch')
    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/projects', {
        params: { search: 'launch', page: 1, per_page: 12 },
      })
    })
    expect(await screen.findByRole('link', { name: 'Launch planning' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('link', { name: 'Launch retrospective' })).toBeInTheDocument()
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
  })

  it('creates a project and displays Laravel validation errors on the form', async () => {
    const user = userEvent.setup()
    const newProject = {
      ...project,
      id: 23,
      name: 'Release checklist',
      description: 'Tasks for launch.',
      color: null,
      tasks_count: 0,
    }
    let created = false
    api.get.mockImplementation(() =>
      Promise.resolve({ data: projectPage(created ? [newProject, project] : [project]) }),
    )
    api.post.mockRejectedValueOnce(
      new ApiError('The given data was invalid.', 422, {
        name: ['A project with this name already exists.'],
      }),
    )
    api.post.mockImplementationOnce(() => {
      created = true
      return Promise.resolve({ data: { data: newProject } })
    })
    renderProjects()

    await user.click(await screen.findByRole('button', { name: 'New project' }))
    expect(screen.getByRole('dialog', { name: 'Create a project' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create project' }))
    expect(await screen.findByText('Enter a project name.')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Project name'), 'Release checklist')
    await user.type(screen.getByLabelText(/Description/), 'Tasks for launch.')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    expect(await screen.findByText('A project with this name already exists.')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/projects', {
      name: 'Release checklist',
      description: 'Tasks for launch.',
      color: null,
    })

    await user.click(screen.getByRole('button', { name: 'Create project' }))
    expect(await screen.findByRole('link', { name: 'Release checklist' })).toBeInTheDocument()
  })

  it('shows loading, empty, and retryable list error states', async () => {
    api.get.mockImplementationOnce(() => new Promise(() => {}))
    renderProjects()
    expect(screen.getByRole('status')).toHaveTextContent('Loading projects')
  })

  it('shows an empty state when no projects exist', async () => {
    api.get.mockResolvedValue({ data: projectPage([]) })
    renderProjects()
    expect(await screen.findByRole('heading', { name: 'No projects yet' })).toBeInTheDocument()
  })

  it('allows retrying a failed project list request', async () => {
    const user = userEvent.setup()
    api.get
      .mockRejectedValueOnce(new Error('Projects service unavailable.'))
      .mockResolvedValueOnce({ data: projectPage([project]) })
    renderProjects()

    expect(await screen.findByRole('alert')).toHaveTextContent('Projects service unavailable.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Product launch' })).toBeInTheDocument()
  })

  it('edits a project and invalidates the displayed list', async () => {
    const user = userEvent.setup()
    let updated = false
    api.get.mockImplementation(() =>
      Promise.resolve({
        data: projectPage([updated ? { ...project, name: 'Updated launch' } : project]),
      }),
    )
    api.put.mockImplementation((_path: string, input: { name: string }) => {
      updated = true
      return Promise.resolve({ data: { data: { ...project, name: input.name } } })
    })
    renderProjects()

    await user.click(await screen.findByRole('button', { name: 'Edit Product launch' }))
    const nameInput = screen.getByLabelText('Project name')
    await user.clear(nameInput)
    await user.type(nameInput, 'Updated launch')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.put).toHaveBeenCalledWith('/projects/21', {
      name: 'Updated launch',
      description: 'Prepare the release plan.',
      color: '#4f46e5',
    })
    expect(await screen.findByRole('link', { name: 'Updated launch' })).toBeInTheDocument()
  })

  it('confirms project deletion before calling the API and refreshes the list', async () => {
    const user = userEvent.setup()
    let deleted = false
    api.get.mockImplementation(() =>
      Promise.resolve({ data: projectPage(deleted ? [] : [project]) }),
    )
    api.delete.mockImplementation(() => {
      deleted = true
      return Promise.resolve({ data: { data: { message: 'Project deleted successfully.' } } })
    })
    renderProjects()

    await user.click(await screen.findByRole('button', { name: 'Delete Product launch' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete project?' })
    expect(within(dialog).getByText(/Are you sure you want to delete/)).toBeInTheDocument()
    expect(api.delete).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Delete project' }))
    expect(await screen.findByRole('heading', { name: 'No projects yet' })).toBeInTheDocument()
    expect(api.delete).toHaveBeenCalledWith('/projects/21')
  })

  it('shows project details and the actual project task list', async () => {
    const user = userEvent.setup()
    const task = {
      id: 104,
      project_id: project.id,
      title: 'Review final copy',
      description: 'Proofread before publishing.',
      status: 'in_progress' as const,
      priority: 'high' as const,
      due_date: '2026-12-28',
      created_at: '2026-12-02T10:00:00.000000Z',
      updated_at: '2026-12-02T10:00:00.000000Z',
    }
    let detailProject = project
    let deleted = false
    api.get.mockImplementation((path: string) => {
      if (path === '/projects') {
        return Promise.resolve({ data: projectPage(deleted ? [] : [detailProject]) })
      }
      if (path === '/projects/21') return Promise.resolve({ data: { data: detailProject } })
      if (path === '/projects/21/tasks') {
        return Promise.resolve({
          data: { data: [task], meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 } },
        })
      }

      throw new Error(`Unexpected API request: ${path}`)
    })
    renderProjects('/projects/21')

    expect(await screen.findByRole('heading', { name: 'Product launch' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Project tasks' })).toBeInTheDocument()
    expect(await screen.findByText('Review final copy')).toBeInTheDocument()
    expect(screen.getByText('In progress')).toBeInTheDocument()

    api.put.mockImplementation((_path: string, input: { name: string }) => {
      detailProject = { ...detailProject, name: input.name }
      return Promise.resolve({ data: { data: detailProject } })
    })
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.clear(screen.getByLabelText('Project name'))
    await user.type(screen.getByLabelText('Project name'), 'Launch updated')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('heading', { name: 'Launch updated' })).toBeInTheDocument()

    api.delete.mockImplementation(() => {
      deleted = true
      return Promise.resolve({ data: { data: { message: 'Project deleted successfully.' } } })
    })
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Delete project' }))
    expect(await screen.findByRole('heading', { name: 'No projects yet' })).toBeInTheDocument()
  })
})
