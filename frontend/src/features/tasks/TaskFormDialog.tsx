import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { AccessibleDialog } from '@/components/feedback/AccessibleDialog'
import { ApiError } from '@/lib/api/apiError'
import {
  taskPriorityOptions,
  taskPriorityValues,
  taskStatusOptions,
  taskStatusValues,
  type Task,
  type TaskInput,
} from '@/features/tasks/tasksApi'

const taskSchema = z.object({
  title: z.string(),
  description: z.string(),
  status: z.enum(taskStatusValues).or(z.literal('')),
  priority: z.enum(taskPriorityValues).or(z.literal('')),
  due_date: z.string(),
})

type TaskFormValues = z.infer<typeof taskSchema>
type TaskField = keyof TaskFormValues

interface TaskFormDialogProps {
  task?: Task | undefined
  projectName: string
  isSaving: boolean
  onClose: () => void
  onSave: (input: TaskInput) => Promise<unknown>
}

export function TaskFormDialog({
  task,
  projectName,
  isSaving,
  onClose,
  onSave,
}: TaskFormDialogProps) {
  const [apiError, setApiError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    mode: 'onTouched',
    defaultValues: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: task?.status ?? '',
      priority: task?.priority ?? '',
      due_date: task?.due_date ?? '',
    },
  })

  const busy = isSaving || isSubmitting

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null)
    const input: TaskInput = {
      title: values.title,
      description: values.description.trim() || null,
      ...(values.status ? { status: values.status } : {}),
      ...(values.priority ? { priority: values.priority } : {}),
      due_date: values.due_date || null,
    }

    try {
      await onSave(input)
    } catch (error) {
      if (error instanceof ApiError && error.validationErrors) {
        let mappedError = false
        for (const field of ['title', 'description', 'status', 'priority', 'due_date'] as const) {
          const message = error.validationErrors[field]?.[0]
          if (message) {
            setError(field, { message })
            mappedError = true
          }
        }

        if (mappedError && error.status === 422) return
      }

      setApiError(error instanceof Error ? error.message : 'Unable to save this task.')
    }
  })

  function fieldError(field: TaskField): string | undefined {
    return errors[field]?.message
  }

  return (
    <AccessibleDialog
      title={task ? 'Edit task' : 'Create a task'}
      description={`In ${projectName}. Task rules and defaults are validated by the API.`}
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
          <label htmlFor="task-title" className="mb-1.5 block text-sm font-medium text-slate-700">
            Task title
          </label>
          <input
            {...register('title')}
            id="task-title"
            autoFocus
            autoComplete="off"
            aria-invalid={Boolean(fieldError('title'))}
            aria-describedby={fieldError('title') ? 'task-title-error' : undefined}
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500"
            placeholder="What needs to be done?"
          />
          {fieldError('title') ? (
            <p id="task-title-error" className="mt-1.5 text-sm text-rose-700">
              {fieldError('title')}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="task-description"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Description <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            {...register('description')}
            id="task-description"
            rows={4}
            aria-invalid={Boolean(fieldError('description'))}
            aria-describedby={fieldError('description') ? 'task-description-error' : undefined}
            className="w-full resize-y rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500"
            placeholder="Add helpful context for this task."
          />
          {fieldError('description') ? (
            <p id="task-description-error" className="mt-1.5 text-sm text-rose-700">
              {fieldError('description')}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-status"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Status
            </label>
            <select
              {...register('status')}
              id="task-status"
              aria-invalid={Boolean(fieldError('status'))}
              aria-describedby={fieldError('status') ? 'task-status-error' : undefined}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500"
            >
              <option value="">Use API default</option>
              {taskStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {fieldError('status') ? (
              <p id="task-status-error" className="mt-1.5 text-sm text-rose-700">
                {fieldError('status')}
              </p>
            ) : null}
          </div>
          <div>
            <label
              htmlFor="task-priority"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Priority
            </label>
            <select
              {...register('priority')}
              id="task-priority"
              aria-invalid={Boolean(fieldError('priority'))}
              aria-describedby={fieldError('priority') ? 'task-priority-error' : undefined}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500"
            >
              <option value="">Use API default</option>
              {taskPriorityOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {fieldError('priority') ? (
              <p id="task-priority-error" className="mt-1.5 text-sm text-rose-700">
                {fieldError('priority')}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label
            htmlFor="task-due-date"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Due date <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            {...register('due_date')}
            id="task-due-date"
            type="date"
            aria-invalid={Boolean(fieldError('due_date'))}
            aria-describedby={fieldError('due_date') ? 'task-due-date-error' : undefined}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500"
          />
          {fieldError('due_date') ? (
            <p id="task-due-date-error" className="mt-1.5 text-sm text-rose-700">
              {fieldError('due_date')}
            </p>
          ) : null}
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
            {busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </AccessibleDialog>
  )
}
