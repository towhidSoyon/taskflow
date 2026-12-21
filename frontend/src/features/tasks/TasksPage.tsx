import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CalendarDays, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { DeleteTaskDialog } from '@/features/tasks/DeleteTaskDialog'
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog'
import {
  listProjectTasks,
  listTaskProjects,
  taskPriorityOptions,
  taskSortOptions,
  taskStatusOptions,
  type Task,
  type TaskFilters,
  type TaskInput,
  useTaskMutations,
} from '@/features/tasks/tasksApi'
import { getProject } from '@/features/projects/projectsApi'

function getPage(searchParams: URLSearchParams): number {
  const parsedPage = Number(searchParams.get('page') ?? '1')
  return Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1
}

function getFilters(searchParams: URLSearchParams): TaskFilters {
  const status =
    taskStatusOptions.find((option) => option.value === searchParams.get('status'))?.value ?? ''
  const priority =
    taskPriorityOptions.find((option) => option.value === searchParams.get('priority'))?.value ?? ''
  const sort =
    taskSortOptions.find((option) => option.value === searchParams.get('sort'))?.value ??
    'created_at'

  return {
    search: searchParams.get('search')?.trim() ?? '',
    status,
    priority,
    sort,
    direction: searchParams.get('direction') === 'asc' ? 'asc' : 'desc',
    page: getPage(searchParams),
  }
}

function getTaskStatus(value: string): TaskFilters['status'] {
  return taskStatusOptions.find((option) => option.value === value)?.value ?? ''
}

function getTaskPriority(value: string): TaskFilters['priority'] {
  return taskPriorityOptions.find((option) => option.value === value)?.value ?? ''
}

function getTaskSort(value: string): TaskFilters['sort'] {
  return taskSortOptions.find((option) => option.value === value)?.value ?? 'created_at'
}

function getSortDirection(value: string): TaskFilters['direction'] {
  return value === 'asc' ? 'asc' : 'desc'
}

function formatDueDate(date: string | null): string {
  if (!date) return 'No due date'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function statusStyle(status: Task['status']): string {
  if (status === 'completed') return 'bg-emerald-50 text-emerald-800'
  if (status === 'in_progress') return 'bg-indigo-50 text-indigo-800'
  return 'bg-slate-100 text-slate-700'
}

function priorityStyle(priority: Task['priority']): string {
  if (priority === 'high') return 'bg-rose-50 text-rose-800'
  if (priority === 'medium') return 'bg-amber-50 text-amber-800'
  return 'bg-slate-100 text-slate-700'
}

export function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '')
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null)
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [projectListPage, setProjectListPage] = useState(1)
  const mutations = useTaskMutations()
  const filters = getFilters(searchParams)
  const projectId = Number(searchParams.get('project') ?? '0')
  const validProjectId = Number.isSafeInteger(projectId) && projectId > 0

  const projectsQuery = useQuery({
    queryKey: ['projects', 'task-selector', projectListPage],
    queryFn: () => listTaskProjects(projectListPage),
    placeholderData: keepPreviousData,
  })
  const projectIsInOptions = projectsQuery.data?.data.some((project) => project.id === projectId)
  const selectedProjectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => getProject(projectId),
    enabled: validProjectId && projectsQuery.isSuccess && !projectIsInOptions,
  })
  const selectedProject =
    projectsQuery.data?.data.find((project) => project.id === projectId) ??
    (selectedProjectQuery.data?.id === projectId ? selectedProjectQuery.data : undefined)
  const tasksQuery = useQuery({
    queryKey: ['tasks', 'project', projectId, filters],
    queryFn: () => listProjectTasks(projectId, filters),
    enabled: Boolean(selectedProject),
    placeholderData: keepPreviousData,
  })

  const changeFilters = useCallback(
    (updates: Partial<TaskFilters>, preservePage = false) => {
      const params = new URLSearchParams(searchParams)
      for (const key of ['search', 'status', 'priority', 'sort', 'direction'] as const) {
        const value = updates[key]
        if (value !== undefined) {
          if (value) params.set(key, value)
          else params.delete(key)
        }
      }

      if (updates.page !== undefined) {
        if (updates.page > 1) params.set('page', String(updates.page))
        else params.delete('page')
      } else if (!preservePage) {
        params.delete('page')
      }

      setSearchParams(params, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  useEffect(() => {
    setSearchInput(filters.search)
  }, [filters.search])

  useEffect(() => {
    const lastPage = projectsQuery.data?.meta.last_page
    if (!projectsQuery.isPlaceholderData && lastPage !== undefined && projectListPage > lastPage) {
      setProjectListPage(Math.max(lastPage, 1))
    }
  }, [projectListPage, projectsQuery.data, projectsQuery.isPlaceholderData])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const nextSearch = searchInput.trim().slice(0, 255)
      if (nextSearch !== filters.search) changeFilters({ search: nextSearch })
    }, 250)

    return () => window.clearTimeout(timeout)
  }, [changeFilters, filters.search, searchInput])

  useEffect(() => {
    const lastPage = tasksQuery.data?.meta.last_page
    if (!tasksQuery.isPlaceholderData && lastPage !== undefined && filters.page > lastPage) {
      changeFilters({ page: Math.max(lastPage, 1) }, true)
    }
  }, [changeFilters, filters.page, tasksQuery.data, tasksQuery.isPlaceholderData])

  async function saveTask(input: TaskInput) {
    if (!selectedProject) return
    if (taskToEdit) {
      await mutations.update.mutateAsync({
        taskId: taskToEdit.id,
        projectId: selectedProject.id,
        input,
      })
      setTaskToEdit(null)
    } else {
      await mutations.create.mutateAsync({ projectId: selectedProject.id, input })
      setIsCreating(false)
    }
  }

  async function confirmDelete() {
    if (!taskToDelete || !selectedProject) return
    await mutations.remove.mutateAsync({
      taskId: taskToDelete.id,
      projectId: selectedProject.id,
    })
    setTaskToDelete(null)
  }

  function chooseProject(value: string) {
    const params = new URLSearchParams()
    if (value) params.set('project', value)
    setSearchParams(params, { replace: true })
  }

  const projectOptions = projectsQuery.data?.data ?? []
  const projectsError = projectsQuery.error
  const mutationError = mutations.status.error ?? (taskToEdit ? null : mutations.update.error)

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-indigo-700">Workspace</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">Tasks</h1>
          <p className="mt-2 text-sm text-slate-600">
            Find tasks, update their status, and keep the next steps moving.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsCreating(true)}
          disabled={!selectedProject}
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
        >
          <Plus aria-hidden="true" size={17} />
          New task
        </button>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-end">
          <div>
            <label
              htmlFor="task-project"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Project
            </label>
            <select
              id="task-project"
              value={selectedProject ? String(selectedProject.id) : ''}
              onChange={(event) => chooseProject(event.target.value)}
              disabled={projectsQuery.isPending || projectsQuery.isError}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50"
            >
              <option value="">Select a project</option>
              {selectedProject &&
              !projectOptions.some((project) => project.id === selectedProject.id) ? (
                <option value={selectedProject.id}>{selectedProject.name}</option>
              ) : null}
              {projectOptions.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
            {projectsQuery.data && projectsQuery.data.meta.last_page > 1 ? (
              <nav
                aria-label="Project selector pagination"
                className="mt-2 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => setProjectListPage((page) => Math.max(1, page - 1))}
                  disabled={projectsQuery.isFetching || projectsQuery.data.meta.current_page <= 1}
                  className="min-h-9 rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous projects
                </button>
                <p className="text-xs text-slate-600" aria-live="polite">
                  Page {projectsQuery.data.meta.current_page} of {projectsQuery.data.meta.last_page}
                </p>
                <button
                  type="button"
                  onClick={() => setProjectListPage((page) => page + 1)}
                  disabled={
                    projectsQuery.isFetching ||
                    projectsQuery.data.meta.current_page >= projectsQuery.data.meta.last_page
                  }
                  className="min-h-9 rounded-md border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next projects
                </button>
              </nav>
            ) : null}
          </div>
          <p className="text-sm text-slate-600">
            {selectedProject
              ? `Showing tasks in ${selectedProject.name}.`
              : 'Choose a project to view and manage its tasks.'}
          </p>
        </div>
      </section>

      {projectsQuery.isPending ? (
        <LoadingState label="Loading projects…" />
      ) : projectsQuery.isError ? (
        <ErrorState
          message={
            projectsError instanceof Error ? projectsError.message : 'Projects could not be loaded.'
          }
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : projectsQuery.data.data.length === 0 ? (
        <EmptyState
          title="Create a project first"
          description="Tasks belong to a project. Create one before adding tasks."
        />
      ) : !validProjectId ? (
        <EmptyState
          title="Choose a project"
          description="Select a project above to see and manage its tasks."
        />
      ) : selectedProjectQuery.isError ? (
        <ErrorState
          message={
            selectedProjectQuery.error instanceof Error
              ? selectedProjectQuery.error.message
              : 'This project could not be loaded.'
          }
          onRetry={() => void selectedProjectQuery.refetch()}
        />
      ) : selectedProjectQuery.isPending && !selectedProject ? (
        <LoadingState label="Loading project…" />
      ) : !selectedProject ? (
        <EmptyState
          title="Choose a project"
          description="Select one of your projects to see its tasks."
        />
      ) : (
        <section aria-label="Project tasks" className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <label className="relative block xl:col-span-2">
              <span className="sr-only">Search tasks</span>
              <Search
                aria-hidden="true"
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value.slice(0, 255))}
                maxLength={255}
                placeholder="Search title or description"
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-950 outline-none placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </label>
            <label>
              <span className="sr-only">Filter by status</span>
              <select
                aria-label="Filter by status"
                value={filters.status}
                onChange={(event) => changeFilters({ status: getTaskStatus(event.target.value) })}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              >
                <option value="">All statuses</option>
                {taskStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by priority</span>
              <select
                aria-label="Filter by priority"
                value={filters.priority}
                onChange={(event) =>
                  changeFilters({ priority: getTaskPriority(event.target.value) })
                }
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              >
                <option value="">All priorities</option>
                {taskPriorityOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Sort by
                <select
                  aria-label="Sort tasks by"
                  value={filters.sort}
                  onChange={(event) => changeFilters({ sort: getTaskSort(event.target.value) })}
                  className="min-h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
                >
                  {taskSortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Order
                <select
                  aria-label="Sort direction"
                  value={filters.direction}
                  onChange={(event) =>
                    changeFilters({ direction: getSortDirection(event.target.value) })
                  }
                  className="min-h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
                >
                  <option value="desc">Descending</option>
                  <option value="asc">Ascending</option>
                </select>
              </label>
            </div>
            {tasksQuery.data ? (
              <p className="text-sm text-slate-600" aria-live="polite">
                {tasksQuery.data.meta.total} {tasksQuery.data.meta.total === 1 ? 'task' : 'tasks'}
              </p>
            ) : null}
          </div>

          {mutationError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {mutationError instanceof Error
                ? mutationError.message
                : 'The task could not be updated.'}
            </div>
          ) : null}

          {tasksQuery.isError ? (
            <ErrorState
              message={
                tasksQuery.error instanceof Error
                  ? tasksQuery.error.message
                  : 'Tasks could not be loaded.'
              }
              onRetry={() => void tasksQuery.refetch()}
            />
          ) : tasksQuery.isPending ? (
            <LoadingState label="Loading tasks…" />
          ) : tasksQuery.data.data.length === 0 ? (
            <EmptyState
              title={
                filters.search || filters.status || filters.priority
                  ? 'No matching tasks'
                  : 'No tasks yet'
              }
              description={
                filters.search || filters.status || filters.priority
                  ? 'Try adjusting or clearing the current filters.'
                  : 'Create a task to start tracking work in this project.'
              }
            />
          ) : (
            <>
              {tasksQuery.isFetching ? (
                <p className="text-sm text-slate-600" role="status">
                  Updating task results…
                </p>
              ) : null}
              <ul
                aria-busy={
                  tasksQuery.isFetching || mutations.status.isPending || mutations.update.isPending
                }
                className="space-y-3"
              >
                {tasksQuery.data.data.map((task) => (
                  <li
                    key={task.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="break-words text-base font-semibold text-slate-950">
                            <Link
                              to={`/tasks/${task.id}`}
                              className="rounded hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                            >
                              {task.title}
                            </Link>
                          </h2>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(task.status)}`}
                          >
                            {
                              taskStatusOptions.find((option) => option.value === task.status)
                                ?.label
                            }
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${priorityStyle(task.priority)}`}
                          >
                            {
                              taskPriorityOptions.find((option) => option.value === task.priority)
                                ?.label
                            }{' '}
                            priority
                          </span>
                        </div>
                        {task.description ? (
                          <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                            {task.description}
                          </p>
                        ) : null}
                        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-600">
                          <CalendarDays aria-hidden="true" size={14} />
                          {formatDueDate(task.due_date)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <label>
                          <span className="sr-only">Status for {task.title}</span>
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            disabled={mutations.status.isPending}
                            onChange={(event) =>
                              mutations.status.mutate({
                                taskId: task.id,
                                projectId,
                                status: getTaskStatus(event.target.value) || task.status,
                              })
                            }
                            className="min-h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:opacity-60"
                          >
                            {taskStatusOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          <span className="sr-only">Priority for {task.title}</span>
                          <select
                            aria-label={`Priority for ${task.title}`}
                            value={task.priority}
                            disabled={mutations.update.isPending}
                            onChange={(event) =>
                              mutations.update.mutate({
                                taskId: task.id,
                                projectId,
                                input: {
                                  priority: getTaskPriority(event.target.value) || task.priority,
                                },
                              })
                            }
                            className="min-h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:opacity-60"
                          >
                            {taskPriorityOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          onClick={() => setTaskToEdit(task)}
                          aria-label={`Edit ${task.title}`}
                          className="grid size-10 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
                        >
                          <Pencil aria-hidden="true" size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTaskToDelete(task)}
                          aria-label={`Delete ${task.title}`}
                          className="grid size-10 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-rose-700"
                        >
                          <Trash2 aria-hidden="true" size={16} />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              {tasksQuery.data.meta.last_page > 1 ? (
                <nav
                  aria-label="Task pagination"
                  className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="text-sm text-slate-600" aria-live="polite">
                    Page {tasksQuery.data.meta.current_page} of {tasksQuery.data.meta.last_page}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => changeFilters({ page: filters.page - 1 }, true)}
                      disabled={filters.page <= 1 || tasksQuery.isFetching}
                      className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => changeFilters({ page: filters.page + 1 }, true)}
                      disabled={
                        filters.page >= tasksQuery.data.meta.last_page || tasksQuery.isFetching
                      }
                      className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </nav>
              ) : null}
            </>
          )}
        </section>
      )}

      {selectedProject && (isCreating || taskToEdit) ? (
        <TaskFormDialog
          key={taskToEdit ? `edit-${taskToEdit.id}` : `create-${selectedProject.id}`}
          task={taskToEdit ?? undefined}
          projectName={selectedProject.name}
          isSaving={mutations.create.isPending || mutations.update.isPending}
          onClose={() => {
            setIsCreating(false)
            setTaskToEdit(null)
          }}
          onSave={saveTask}
        />
      ) : null}
      {taskToDelete ? (
        <DeleteTaskDialog
          taskTitle={taskToDelete.title}
          isDeleting={mutations.remove.isPending}
          onClose={() => setTaskToDelete(null)}
          onConfirm={confirmDelete}
        />
      ) : null}
    </div>
  )
}
