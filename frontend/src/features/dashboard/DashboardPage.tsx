import { useQuery } from '@tanstack/react-query'
import {
  ArrowUpRight,
  CalendarDays,
  CircleAlert,
  Clock3,
  FolderKanban,
  ListTodo,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { apiClient } from '@/lib/api/apiClient'

interface DashboardTask {
  id: number
  title: string
  status: 'pending' | 'in_progress' | 'completed'
  due_date: string | null
}

interface DashboardData {
  statistics: {
    total_projects: number
    total_tasks: number
    pending_tasks: number
    in_progress_tasks: number
    completed_tasks: number
    overdue_tasks: number
    tasks_due_today: number
  }
  recently_created_tasks: DashboardTask[]
  upcoming_tasks: DashboardTask[]
}

interface Project {
  id: number
  name: string
  description: string | null
  color: string | null
  tasks_count: number
}

async function getDashboard(): Promise<DashboardData> {
  const response = await apiClient.get<{ data: DashboardData }>('/dashboard')
  return response.data.data
}

async function getProjects(): Promise<Project[]> {
  const response = await apiClient.get<{ data: Project[] }>('/projects')
  return response.data.data
}

const statisticCards = [
  {
    key: 'total_projects',
    label: 'Total projects',
    icon: FolderKanban,
    iconColor: 'bg-violet-50 text-violet-700',
  },
  {
    key: 'total_tasks',
    label: 'Total tasks',
    icon: ListTodo,
    iconColor: 'bg-sky-50 text-sky-700',
  },
  {
    key: 'overdue_tasks',
    label: 'Overdue',
    icon: CircleAlert,
    iconColor: 'bg-rose-50 text-rose-700',
  },
  {
    key: 'tasks_due_today',
    label: 'Due today',
    icon: CalendarDays,
    iconColor: 'bg-amber-50 text-amber-700',
  },
] as const

function formatStatus(status: DashboardTask['status']): string {
  if (status === 'in_progress') return 'In progress'
  return status === 'completed' ? 'Completed' : 'Pending'
}

function formatDate(date: string | null): string {
  if (!date) return 'No due date'
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(
    new Date(`${date}T00:00:00`),
  )
}

function TaskList({ tasks, emptyMessage }: { tasks: DashboardTask[]; emptyMessage: string }) {
  if (tasks.length === 0) {
    return <EmptyState title="All clear" description={emptyMessage} />
  }

  return (
    <ul className="divide-y divide-slate-100">
      {tasks.map((task) => (
        <li
          key={task.id}
          className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className={`mt-0.5 size-2 shrink-0 rounded-full ${
                task.status === 'completed'
                  ? 'bg-emerald-500'
                  : task.status === 'in_progress'
                    ? 'bg-indigo-500'
                    : 'bg-slate-400'
              }`}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
              <p className="mt-1 text-xs text-slate-500">{formatStatus(task.status)}</p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
            <CalendarDays aria-hidden="true" size={14} />
            {formatDate(task.due_date)}
          </span>
        </li>
      ))}
    </ul>
  )
}

function DashboardLoading() {
  return (
    <div aria-busy="true" className="space-y-8">
      <LoadingState label="Loading your dashboard…" />
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statisticCards.map(({ key }) => (
          <div
            key={key}
            className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })
  const projects = useQuery({ queryKey: ['projects', 'overview'], queryFn: getProjects })

  if (dashboard.isPending) return <DashboardLoading />
  if (dashboard.isError) {
    const message =
      dashboard.error instanceof Error
        ? dashboard.error.message
        : 'Your dashboard could not be loaded.'
    return <ErrorState message={message} onRetry={() => void dashboard.refetch()} />
  }

  const {
    statistics,
    recently_created_tasks: recentTasks,
    upcoming_tasks: upcomingTasks,
  } = dashboard.data
  const completedPercentage =
    statistics.total_tasks === 0
      ? 0
      : Math.round((statistics.completed_tasks / statistics.total_tasks) * 100)

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-indigo-700">Workspace overview</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">Dashboard</h1>
          <p className="mt-2 text-sm text-slate-600">
            See what’s moving and what needs your attention.
          </p>
        </div>
        <a
          href="#recent-tasks"
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:self-auto"
        >
          View recent tasks <ArrowUpRight aria-hidden="true" size={16} />
        </a>
      </section>

      <section
        aria-label="Workspace statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {statisticCards.map(({ key, label, icon: Icon, iconColor }) => (
          <article key={key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-600">{label}</span>
              <span className={`grid size-9 place-items-center rounded-lg ${iconColor}`}>
                <Icon aria-hidden="true" size={18} />
              </span>
            </div>
            <p className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">
              {statistics[key]}
            </p>
          </article>
        ))}
      </section>

      <section
        aria-labelledby="status-overview-title"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="status-overview-title" className="font-semibold text-slate-950">
              Task status overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Progress across {statistics.total_tasks} total tasks
            </p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-800">
            {completedPercentage}% complete
          </span>
        </div>
        <progress
          className="mt-5 block h-2 w-full overflow-hidden rounded-full accent-indigo-600"
          value={statistics.completed_tasks}
          max={Math.max(statistics.total_tasks, 1)}
          aria-label={`${statistics.completed_tasks} of ${statistics.total_tasks} tasks completed`}
        />
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            { label: 'Pending', value: statistics.pending_tasks, color: 'bg-slate-400' },
            { label: 'In progress', value: statistics.in_progress_tasks, color: 'bg-indigo-500' },
            { label: 'Completed', value: statistics.completed_tasks, color: 'bg-emerald-500' },
          ].map((status) => (
            <div
              key={status.label}
              className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3"
            >
              <span className="flex items-center gap-2 text-sm text-slate-600">
                <span aria-hidden="true" className={`size-2 rounded-full ${status.color}`} />
                {status.label}
              </span>
              <span className="text-sm font-semibold text-slate-900">{status.value}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <article
          id="upcoming-tasks"
          className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">Upcoming tasks</h2>
              <p className="mt-1 text-sm text-slate-500">Keep an eye on what’s next.</p>
            </div>
            <Clock3 aria-hidden="true" className="text-slate-400" size={19} />
          </div>
          <TaskList
            tasks={upcomingTasks}
            emptyMessage="No upcoming deadlines. Enjoy the breathing room."
          />
        </article>
        <article
          id="recent-tasks"
          className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">Recent tasks</h2>
              <p className="mt-1 text-sm text-slate-500">The latest work added to your projects.</p>
            </div>
            <ListTodo aria-hidden="true" className="text-slate-400" size={19} />
          </div>
          <TaskList
            tasks={recentTasks}
            emptyMessage="New tasks will appear here as you create them."
          />
        </article>
      </section>

      <section
        id="project-overview"
        aria-labelledby="project-overview-title"
        className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 id="project-overview-title" className="font-semibold text-slate-950">
              Project overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">Your projects and their current workload.</p>
          </div>
          <FolderKanban aria-hidden="true" className="text-slate-400" size={19} />
        </div>
        {projects.isPending ? (
          <LoadingState label="Loading projects…" />
        ) : projects.isError ? (
          <ErrorState
            message={
              projects.error instanceof Error
                ? projects.error.message
                : 'Your projects could not be loaded.'
            }
            onRetry={() => void projects.refetch()}
          />
        ) : projects.data.length === 0 ? (
          <EmptyState
            title="No projects yet"
            description="Create your first project to start organizing tasks."
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {projects.data.map((project) => (
              <li key={project.id}>
                <article className="flex h-full gap-3 rounded-lg border border-slate-200 p-4">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 size-3 shrink-0 rounded-full bg-indigo-600"
                    style={project.color ? { backgroundColor: project.color } : undefined}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold text-slate-900">
                      <Link
                        to={`/projects/${project.id}`}
                        className="rounded hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                      >
                        {project.name}
                      </Link>
                    </h3>
                    <p className="mt-1 line-clamp-2 min-h-10 text-sm text-slate-600">
                      {project.description || 'No description added.'}
                    </p>
                    <p className="mt-3 text-xs font-medium text-slate-500">
                      {project.tasks_count} {project.tasks_count === 1 ? 'task' : 'tasks'}
                    </p>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
