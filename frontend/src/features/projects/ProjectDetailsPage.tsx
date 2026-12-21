import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarDays, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { DeleteProjectDialog } from '@/features/projects/DeleteProjectDialog'
import { ProjectFormDialog } from '@/features/projects/ProjectFormDialog'
import { listProjectTasks, type Task, type TaskFilters } from '@/features/tasks/tasksApi'
import { getProject, type ProjectInput, useProjectMutations } from '@/features/projects/projectsApi'

const taskStatusClasses = {
  pending: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-indigo-50 text-indigo-800',
  completed: 'bg-emerald-50 text-emerald-800',
} as const
const projectTaskFilters: TaskFilters = {
  search: '',
  status: '',
  priority: '',
  sort: 'created_at',
  direction: 'desc',
  page: 1,
}

function formatTaskStatus(status: Task['status']): string {
  if (status === 'in_progress') return 'In progress'
  if (status === 'completed') return 'Completed'
  return 'Pending'
}

function formatDate(date: string | null): string {
  if (!date) return 'No due date'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

export function ProjectDetailsPage() {
  const { projectId } = useParams()
  const projectNumber = Number(projectId)
  const validProjectId = Number.isSafeInteger(projectNumber) && projectNumber > 0
  const id = validProjectId ? projectNumber : 0
  const navigate = useNavigate()
  const [isEditing, setIsEditing] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const mutations = useProjectMutations()
  const projectQuery = useQuery({
    queryKey: ['project', id],
    queryFn: () => getProject(id),
    enabled: validProjectId,
  })
  const tasksQuery = useQuery({
    queryKey: ['tasks', 'project', id, projectTaskFilters],
    queryFn: () => listProjectTasks(id, projectTaskFilters),
    enabled: validProjectId,
  })

  if (!validProjectId) {
    return (
      <div className="space-y-4">
        <ErrorState message="That project address is not valid." />
        <Link to="/projects" className="font-medium text-indigo-700 hover:text-indigo-900">
          Return to projects
        </Link>
      </div>
    )
  }
  if (projectQuery.isPending) return <LoadingState label="Loading project…" />
  if (projectQuery.isError) {
    return (
      <div className="space-y-4">
        <ErrorState
          message={
            projectQuery.error instanceof Error
              ? projectQuery.error.message
              : 'This project could not be loaded.'
          }
          onRetry={() => void projectQuery.refetch()}
        />
        <Link to="/projects" className="font-medium text-indigo-700 hover:text-indigo-900">
          Return to projects
        </Link>
      </div>
    )
  }

  const project = projectQuery.data

  async function saveProject(input: ProjectInput) {
    await mutations.update.mutateAsync({ ...input, id })
    setIsEditing(false)
  }

  async function deleteProject() {
    await mutations.remove.mutateAsync(id)
    navigate('/projects', { replace: true })
  }

  return (
    <div className="space-y-7">
      <Link
        to="/projects"
        className="inline-flex min-h-9 items-center gap-2 rounded text-sm font-medium text-slate-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        All projects
      </Link>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="flex min-w-0 items-start gap-4">
            <span
              aria-hidden="true"
              className="mt-1 size-4 shrink-0 rounded-full bg-indigo-600"
              style={project.color ? { backgroundColor: project.color } : undefined}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-indigo-700">Project details</p>
              <h1 className="mt-1 break-words text-3xl font-semibold tracking-tight text-slate-950">
                {project.name}
              </h1>
              <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {project.description || 'No description added.'}
              </p>
              <p className="mt-4 text-sm text-slate-600">
                <span className="font-semibold text-slate-950">{project.tasks_count}</span>{' '}
                {project.tasks_count === 1 ? 'task' : 'tasks'} in this project
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:pt-1">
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
      </section>

      <section
        aria-labelledby="project-tasks-title"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
      >
        <div className="mb-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 id="project-tasks-title" className="text-lg font-semibold text-slate-950">
                Project tasks
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Tasks currently associated with {project.name}.
              </p>
            </div>
            <Link
              to={`/tasks?project=${project.id}`}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
            >
              Manage tasks
            </Link>
          </div>
        </div>
        {tasksQuery.isPending ? (
          <LoadingState label="Loading project tasks…" />
        ) : tasksQuery.isError ? (
          <ErrorState
            message={
              tasksQuery.error instanceof Error
                ? tasksQuery.error.message
                : 'Tasks for this project could not be loaded.'
            }
            onRetry={() => void tasksQuery.refetch()}
          />
        ) : tasksQuery.data.data.length === 0 ? (
          <EmptyState
            title="No tasks in this project"
            description="Tasks added to this project will appear here."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {tasksQuery.data.data.map((task) => (
              <li
                key={task.id}
                className="flex flex-col justify-between gap-3 py-4 first:pt-0 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <h3 className="break-words text-sm font-medium text-slate-900">
                    <Link
                      to={`/tasks/${task.id}`}
                      className="rounded hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                    >
                      {task.title}
                    </Link>
                  </h3>
                  {task.description ? (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{task.description}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      taskStatusClasses[task.status]
                    }`}
                  >
                    {formatTaskStatus(task.status)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                    {task.priority}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <CalendarDays aria-hidden="true" size={14} />
                    {formatDate(task.due_date)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isEditing ? (
        <ProjectFormDialog
          key={`project-${project.id}`}
          project={project}
          isSaving={mutations.update.isPending}
          onClose={() => setIsEditing(false)}
          onSave={saveProject}
        />
      ) : null}
      {isConfirmingDelete ? (
        <DeleteProjectDialog
          projectName={project.name}
          isDeleting={mutations.remove.isPending}
          onClose={() => setIsConfirmingDelete(false)}
          onConfirm={deleteProject}
        />
      ) : null}
    </div>
  )
}
