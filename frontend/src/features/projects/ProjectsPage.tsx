import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { FolderKanban, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { DeleteProjectDialog } from '@/features/projects/DeleteProjectDialog'
import { ProjectFormDialog } from '@/features/projects/ProjectFormDialog'
import {
  listProjects,
  type Project,
  type ProjectInput,
  useProjectMutations,
} from '@/features/projects/projectsApi'

type FormState = { mode: 'create' } | { mode: 'edit'; project: Project } | null

function getPage(searchParams: URLSearchParams): number {
  const parsedPage = Number(searchParams.get('page') ?? '1')
  return Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1
}

export function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [formState, setFormState] = useState<FormState>(null)
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null)
  const { create, update, remove } = useProjectMutations()
  const search = searchParams.get('search')?.trim() ?? ''
  const [searchValue, setSearchValue] = useState(search)
  const page = getPage(searchParams)
  const projectsQuery = useQuery({
    queryKey: ['projects', { search, page }],
    queryFn: () => listProjects(search, page),
    placeholderData: keepPreviousData,
  })

  const setFilters = useCallback(
    (nextSearch: string, nextPage: number) => {
      const params = new URLSearchParams()
      if (nextSearch) params.set('search', nextSearch)
      if (nextPage > 1) params.set('page', String(nextPage))
      setSearchParams(params, { replace: true })
    },
    [setSearchParams],
  )

  useEffect(() => {
    setSearchValue(search)
  }, [search])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const nextSearch = searchValue.trim().slice(0, 255)
      if (nextSearch !== search) setFilters(nextSearch, 1)
    }, 250)

    return () => window.clearTimeout(timeout)
  }, [search, searchValue, setFilters])

  async function saveProject(input: ProjectInput) {
    if (!formState) return
    if (formState.mode === 'create') {
      await create.mutateAsync(input)
      setFilters('', 1)
    } else {
      await update.mutateAsync({ ...input, id: formState.project.id })
    }
    setFormState(null)
  }

  async function confirmDelete() {
    if (!projectToDelete) return
    await remove.mutateAsync(projectToDelete.id)
    setProjectToDelete(null)
  }

  const isInitialLoad = projectsQuery.isPending && !projectsQuery.data
  const isEmptyResult = projectsQuery.data?.data.length === 0

  useEffect(() => {
    const lastPage = projectsQuery.data?.meta.last_page
    if (!projectsQuery.isPlaceholderData && lastPage !== undefined && page > lastPage) {
      setFilters(search, Math.max(lastPage, 1))
    }
  }, [page, projectsQuery.data, projectsQuery.isPlaceholderData, search, setFilters])

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-indigo-700">Workspace</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">Projects</h1>
          <p className="mt-2 text-sm text-slate-600">
            Organize work into focused projects and keep track of their tasks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormState({ mode: 'create' })}
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:self-auto"
        >
          <Plus aria-hidden="true" size={17} />
          New project
        </button>
      </header>

      <section aria-label="Project list" className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <label className="relative block w-full sm:max-w-sm">
            <span className="sr-only">Search projects</span>
            <Search
              aria-hidden="true"
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value.slice(0, 255))}
              maxLength={255}
              placeholder="Search projects"
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-950 outline-none placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
          </label>
          {projectsQuery.data ? (
            <p className="text-sm text-slate-600" aria-live="polite">
              {projectsQuery.data.meta.total}{' '}
              {projectsQuery.data.meta.total === 1 ? 'project' : 'projects'}
              {search ? ` matching “${search}”` : ''}
            </p>
          ) : null}
        </div>

        {projectsQuery.isError ? (
          <ErrorState
            message={
              projectsQuery.error instanceof Error
                ? projectsQuery.error.message
                : 'Projects could not be loaded.'
            }
            onRetry={() => void projectsQuery.refetch()}
          />
        ) : isInitialLoad ? (
          <LoadingState label="Loading projects…" />
        ) : isEmptyResult ? (
          search ? (
            <EmptyState
              title="No matching projects"
              description="Try a different search or clear the search field."
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12">
              <EmptyState
                title="No projects yet"
                description="Create your first project to give your work a home."
              />
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => setFormState({ mode: 'create' })}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  <Plus aria-hidden="true" size={16} />
                  Create project
                </button>
              </div>
            </div>
          )
        ) : (
          <>
            <div
              aria-busy={projectsQuery.isFetching}
              className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3"
            >
              {projectsQuery.data?.data.map((project) => (
                <article
                  key={project.id}
                  className="flex min-h-52 flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
                >
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-1 size-3 shrink-0 rounded-full bg-indigo-600"
                      style={project.color ? { backgroundColor: project.color } : undefined}
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-base font-semibold text-slate-950">
                        <Link
                          to={`/projects/${project.id}`}
                          className="rounded hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                        >
                          {project.name}
                        </Link>
                      </h2>
                      <p className="mt-1 line-clamp-3 min-h-[3.75rem] text-sm leading-5 text-slate-600">
                        {project.description || 'No description added.'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <span className="inline-flex items-center gap-2 text-sm text-slate-600">
                      <FolderKanban aria-hidden="true" size={16} />
                      <span className="font-medium text-slate-900">{project.tasks_count}</span>
                      {project.tasks_count === 1 ? 'task' : 'tasks'}
                    </span>
                    <div className="flex items-center gap-1">
                      <Link
                        to={`/projects/${project.id}`}
                        className="rounded-md px-2.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
                      >
                        View
                      </Link>
                      <button
                        type="button"
                        onClick={() => setFormState({ mode: 'edit', project })}
                        aria-label={`Edit ${project.name}`}
                        className="grid size-9 place-items-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-indigo-600"
                      >
                        <Pencil aria-hidden="true" size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setProjectToDelete(project)}
                        aria-label={`Delete ${project.name}`}
                        className="grid size-9 place-items-center rounded-md text-slate-600 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-rose-700"
                      >
                        <Trash2 aria-hidden="true" size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {projectsQuery.data && projectsQuery.data.meta.last_page > 1 ? (
              <nav
                aria-label="Project pagination"
                className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-sm text-slate-600" aria-live="polite">
                  Page {projectsQuery.data.meta.current_page} of {projectsQuery.data.meta.last_page}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFilters(search, page - 1)}
                    disabled={page <= 1 || projectsQuery.isFetching}
                    className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilters(search, page + 1)}
                    disabled={page >= projectsQuery.data.meta.last_page || projectsQuery.isFetching}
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

      {formState ? (
        <ProjectFormDialog
          key={formState.mode === 'edit' ? `edit-${formState.project.id}` : 'create'}
          project={formState.mode === 'edit' ? formState.project : undefined}
          isSaving={create.isPending || update.isPending}
          onClose={() => setFormState(null)}
          onSave={saveProject}
        />
      ) : null}
      {projectToDelete ? (
        <DeleteProjectDialog
          projectName={projectToDelete.name}
          isDeleting={remove.isPending}
          onClose={() => setProjectToDelete(null)}
          onConfirm={confirmDelete}
        />
      ) : null}
    </div>
  )
}
