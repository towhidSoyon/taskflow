import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { AccessibleDialog } from '@/components/feedback/AccessibleDialog'
import { ApiError } from '@/lib/api/apiError'
import type { Project, ProjectInput } from '@/features/projects/projectsApi'

const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a project name.')
    .max(255, 'Project names must be 255 characters or fewer.'),
  description: z.string().max(5000, 'Descriptions must be 5,000 characters or fewer.'),
  color: z
    .string()
    .trim()
    .refine((value) => value === '' || /^#[0-9a-f]{6}$/i.test(value), {
      message: 'Enter a six-digit hex color, such as #4f46e5.',
    }),
})

type ProjectFormValues = z.infer<typeof projectSchema>
type ProjectField = keyof ProjectFormValues

interface ProjectFormDialogProps {
  project?: Project | undefined
  isSaving: boolean
  onClose: () => void
  onSave: (input: ProjectInput) => Promise<unknown>
}

export function ProjectFormDialog({ project, isSaving, onClose, onSave }: ProjectFormDialogProps) {
  const [apiError, setApiError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    mode: 'onTouched',
    defaultValues: {
      name: project?.name ?? '',
      description: project?.description ?? '',
      color: project?.color ?? '',
    },
  })

  const busy = isSaving || isSubmitting
  const selectedColor = watch('color')

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null)
    const input: ProjectInput = {
      name: values.name,
      description: values.description.trim() || null,
      color: values.color.trim() || null,
    }

    try {
      await onSave(input)
    } catch (error) {
      if (error instanceof ApiError && error.validationErrors) {
        let mappedError = false
        for (const field of ['name', 'description', 'color'] as const) {
          const message = error.validationErrors[field]?.[0]
          if (message) {
            setError(field, { message })
            mappedError = true
          }
        }

        if (mappedError && error.status === 422) return
      }

      setApiError(error instanceof Error ? error.message : 'Unable to save this project.')
    }
  })

  function fieldError(field: ProjectField): string | undefined {
    return errors[field]?.message
  }

  return (
    <AccessibleDialog
      title={project ? 'Edit project' : 'Create a project'}
      description={
        project
          ? 'Update the details your team uses to organize this project.'
          : 'Give your project a clear name and a little context.'
      }
      isBusy={busy}
      onClose={onClose}
    >
      <form className="space-y-5 px-6 py-5" noValidate onSubmit={onSubmit}>
        {apiError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          >
            {apiError}
          </div>
        ) : null}
        <div>
          <label htmlFor="project-name" className="mb-1.5 block text-sm font-medium text-slate-700">
            Project name
          </label>
          <input
            {...register('name')}
            id="project-name"
            autoFocus
            maxLength={255}
            autoComplete="off"
            aria-invalid={Boolean(fieldError('name'))}
            aria-describedby={fieldError('name') ? 'project-name-error' : undefined}
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500"
            placeholder="e.g. Website refresh"
          />
          {fieldError('name') ? (
            <p id="project-name-error" className="mt-1.5 text-sm text-rose-700">
              {fieldError('name')}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="project-description"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Description <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            {...register('description')}
            id="project-description"
            rows={4}
            maxLength={5000}
            aria-invalid={Boolean(fieldError('description'))}
            aria-describedby={fieldError('description') ? 'project-description-error' : undefined}
            className="w-full resize-y rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500"
            placeholder="What is this project about?"
          />
          {fieldError('description') ? (
            <p id="project-description-error" className="mt-1.5 text-sm text-rose-700">
              {fieldError('description')}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="project-color"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Project color <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <div className="flex items-center gap-3">
            <input
              {...register('color')}
              id="project-color"
              maxLength={7}
              aria-invalid={Boolean(fieldError('color'))}
              aria-describedby={fieldError('color') ? 'project-color-error' : 'project-color-hint'}
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500"
              placeholder="#4f46e5"
            />
            <span
              aria-hidden="true"
              className="size-8 shrink-0 rounded-full border border-slate-200 bg-indigo-600"
              style={
                /^#[0-9a-f]{6}$/i.test(selectedColor)
                  ? { backgroundColor: selectedColor }
                  : undefined
              }
            />
          </div>
          <p
            id={fieldError('color') ? 'project-color-error' : 'project-color-hint'}
            className={`mt-1.5 text-sm ${fieldError('color') ? 'text-rose-700' : 'text-slate-500'}`}
          >
            {fieldError('color') || 'Use a six-digit hex value, or leave blank for the default.'}
          </p>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </button>
        </div>
      </form>
    </AccessibleDialog>
  )
}
