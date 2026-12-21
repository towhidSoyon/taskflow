import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/lib/api/apiClient', () => ({ apiClient: api }))

import { DashboardPage } from '@/features/dashboard/DashboardPage'

const dashboardData = {
  statistics: {
    total_projects: 3,
    total_tasks: 8,
    pending_tasks: 2,
    in_progress_tasks: 3,
    completed_tasks: 3,
    overdue_tasks: 1,
    tasks_due_today: 2,
  },
  recently_created_tasks: [
    { id: 1, title: 'Review launch plan', status: 'in_progress', due_date: '2026-12-24' },
    { id: 2, title: 'Prepare notes', status: 'pending', due_date: null },
  ],
  upcoming_tasks: [
    { id: 3, title: 'Ship the new workspace', status: 'pending', due_date: '2026-12-27' },
  ],
}

const projectsData = [
  {
    id: 4,
    name: 'Workspace refresh',
    description: 'Polish the product experience.',
    color: '#4f46e5',
    tasks_count: 5,
  },
]

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function respondWithDashboardAndProjects() {
  api.get.mockImplementation((path: string) =>
    Promise.resolve({
      data: { data: path === '/dashboard' ? dashboardData : projectsData },
    }),
  )
}

describe('DashboardPage', () => {
  beforeEach(() => {
    api.get.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders dashboard statistics, task status, task lists, and projects from the API', async () => {
    respondWithDashboardAndProjects()
    renderDashboard()

    expect(await screen.findByText('Review launch plan')).toBeInTheDocument()
    expect(screen.getByText('Ship the new workspace')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Workspace refresh' })).toBeInTheDocument()
    expect(screen.getByText('5 tasks')).toBeInTheDocument()
    expect(screen.getByLabelText('3 of 8 tasks completed')).toBeInTheDocument()
    expect(screen.getByText('38% complete')).toBeInTheDocument()

    const stats = screen.getByRole('region', { name: 'Workspace statistics' })
    expect(within(stats).getByText('3')).toBeInTheDocument()
    expect(within(stats).getByText('8')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/dashboard')
    expect(api.get).toHaveBeenCalledWith('/projects')
  })

  it('shows loading feedback while the dashboard request is pending', () => {
    api.get.mockImplementation(() => new Promise(() => {}))
    renderDashboard()

    expect(screen.getByRole('status')).toHaveTextContent('Loading your dashboard')
  })

  it('shows empty states when the API returns no tasks or projects', async () => {
    api.get.mockImplementation((path: string) =>
      Promise.resolve({
        data: {
          data:
            path === '/dashboard'
              ? {
                  statistics: {
                    total_projects: 0,
                    total_tasks: 0,
                    pending_tasks: 0,
                    in_progress_tasks: 0,
                    completed_tasks: 0,
                    overdue_tasks: 0,
                    tasks_due_today: 0,
                  },
                  recently_created_tasks: [],
                  upcoming_tasks: [],
                }
              : [],
        },
      }),
    )
    renderDashboard()

    expect(
      await screen.findByText('No upcoming deadlines. Enjoy the breathing room.'),
    ).toBeInTheDocument()
    expect(screen.getByText('New tasks will appear here as you create them.')).toBeInTheDocument()
    expect(
      screen.getByText('Create your first project to start organizing tasks.'),
    ).toBeInTheDocument()
    expect(screen.getByText('0% complete')).toBeInTheDocument()
  })

  it('shows an error and retries the dashboard request', async () => {
    const user = userEvent.setup()
    let dashboardCalls = 0
    api.get.mockImplementation((path: string) => {
      if (path === '/dashboard' && dashboardCalls++ === 0) {
        return Promise.reject(new Error('Dashboard service unavailable.'))
      }

      return Promise.resolve({
        data: { data: path === '/dashboard' ? dashboardData : projectsData },
      })
    })
    renderDashboard()

    expect(await screen.findByRole('alert')).toHaveTextContent('Dashboard service unavailable.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Review launch plan')).toBeInTheDocument()
    expect(dashboardCalls).toBe(2)
  })

  it('keeps the dashboard available and retries a project overview failure', async () => {
    const user = userEvent.setup()
    let projectCalls = 0
    api.get.mockImplementation((path: string) => {
      if (path === '/projects' && projectCalls++ === 0) {
        return Promise.reject(new Error('Projects service unavailable.'))
      }

      return Promise.resolve({
        data: { data: path === '/dashboard' ? dashboardData : projectsData },
      })
    })
    renderDashboard()

    expect(await screen.findByText('Review launch plan')).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('Projects service unavailable.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Workspace refresh' })).toBeInTheDocument()
    expect(projectCalls).toBe(2)
  })
})
