import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarDays, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { getProject } from '@/features/projects/projectsApi'
import { DeleteTaskDialog } from '@/features/tasks/DeleteTaskDialog'
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog'
import {
  getTask,
  taskPriorityOptions,
  taskStatusOptions,
  useTaskMutations,
} from '@/features/tasks/tasksApi'
import type { TaskInput, TaskPriority, TaskStatus } from '@/features/tasks/tasksApi'

function formatDueDate(date: string | null): string {
  if (!date) return 'No due date'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

export function TaskDetailsPage() {
  const { taskId } = useParams()
  const parsedTaskId = Number(taskId)
  const validTaskId = Number.isSafeInteger(parsedTaskId) && parsedTaskId > 0
  const id = validTaskId ? parsedTaskId : 0
  const navigate = useNavigate()
  const [isEditing, setIsEditing] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const mutations = useTaskMutations()
  const taskQuery = useQuery({
    queryKey: ['task', id],
    queryFn: () => getTask(id),
    enabled: validTaskId,
  })
  const task = taskQuery.data
  const projectQuery = useQuery({
    queryKey: ['project', task?.project_id ?? 0],
    queryFn: () => getProject(task?.project_id ?? 0),
    enabled: task !== undefined,
  })

  if (!validTaskId) {
    return <ErrorState message="That task address is not valid." />
  }
  if (taskQuery.isPending) return <LoadingState label="Loading task…" />
  if (taskQuery.isError) {
    return (
      <div className="space-y-4">
        <ErrorState
          message={
            taskQuery.error instanceof Error
              ? taskQuery.error.message
              : 'This task could not be loaded.'
          }
          onRetry={() => void taskQuery.refetch()}
        />
        <Link to="/tasks" className="font-medium text-indigo-700 hover:text-indigo-900">
          Return to tasks
        </Link>
      </div>
    )
  }

  const currentTask = taskQuery.data
  const projectName = projectQuery.data?.name ?? 'Project'

  async function saveTask(input: TaskInput) {
    await mutations.update.mutateAsync({
      taskId: currentTask.id,
      projectId: currentTask.project_id,
      input,
    })
    setIsEditing(false)
  }

  async function deleteTask() {
    await mutations.remove.mutateAsync({
      taskId: currentTask.id,
      projectId: currentTask.project_id,
    })
    navigate(`/tasks?project=${currentTask.project_id}`, { replace: true })
  }

  function updateStatus(status: TaskStatus) {
    mutations.status.mutate({
      taskId: currentTask.id,
      projectId: currentTask.project_id,
      status,
    })
  }

  function updatePriority(priority: TaskPriority) {
    mutations.update.mutate({
      taskId: currentTask.id,
      projectId: currentTask.project_id,
      input: { priority },
    })
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/tasks?project=${currentTask.project_id}`}
          className="inline-flex min-h-9 items-center gap-2 rounded text-sm font-medium text-slate-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back to {projectName} tasks
        </Link>
        <Link
          to={`/projects/${currentTask.project_id}`}
          className="text-sm font-medium text-indigo-700 hover:text-indigo-900"
        >
          View project
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-indigo-700">{projectName}</p>
            <h1 className="mt-1 break-words text-3xl font-semibold tracking-tight text-slate-950">
              {currentTask.title}
            </h1>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">
              {currentTask.description || 'No description added.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
            >
              <Pencil aria-hidden="true" size={16} />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-rose-200 px-3 text-sm font-medium text-rose-800 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-rose-700"
            >
              <Trash2 aria-hidden="true" size={16} />
              Delete
            </button>
          </div>
        </div>

        {projectQuery.isError ? (
          <div className="mt-5">
            <ErrorState
              message={
                projectQuery.error instanceof Error
                  ? projectQuery.error.message
                  : 'Project information could not be loaded.'
              }
              onRetry={() => void projectQuery.refetch()}
            />
          </div>
        ) : projectQuery.isPending ? (
          <div className="mt-5">
            <LoadingState label="Loading project information…" />
          </div>
        ) : null}

        {mutations.status.error || mutations.update.error ? (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {(mutations.status.error ?? mutations.update.error)?.message ??
              'The task could not be updated.'}
          </div>
        ) : null}

        <dl className="mt-7 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</dt>
            <dd className="mt-1.5">
              <select
                aria-label="Task status"
                value={currentTask.status}
                disabled={mutations.status.isPending}
                onChange={(event) => {
                  const value = taskStatusOptions.find(
                    (option) => option.value === event.target.value,
                  )?.value
                  if (value) updateStatus(value)
                }}
                className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:opacity-60"
              >
                {taskStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Priority</dt>
            <dd className="mt-1.5">
              <select
                aria-label="Task priority"
                value={currentTask.priority}
                disabled={mutations.update.isPending}
                onChange={(event) => {
                  const value = taskPriorityOptions.find(
                    (option) => option.value === event.target.value,
                  )?.value
                  if (value) updatePriority(value)
                }}
                className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:opacity-60"
              >
                {taskPriorityOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Due date</dt>
            <dd className="mt-2 inline-flex items-center gap-2 text-sm text-slate-800">
              <CalendarDays aria-hidden="true" className="text-slate-500" size={16} />
              {formatDueDate(currentTask.due_date)}
            </dd>
          </div>
        </dl>
      </section>

      {isEditing ? (
        <TaskFormDialog
          key={`task-${currentTask.id}`}
          task={currentTask}
          projectName={projectName}
          isSaving={mutations.update.isPending}
          onClose={() => setIsEditing(false)}
          onSave={saveTask}
        />
      ) : null}
      {isConfirmingDelete ? (
        <DeleteTaskDialog
          taskTitle={currentTask.title}
          isDeleting={mutations.remove.isPending}
          onClose={() => setIsConfirmingDelete(false)}
          onConfirm={deleteTask}
        />
      ) : null}
    </div>
  )
}
