import { useRef, useState } from 'react'

import { AccessibleDialog } from '@/components/feedback/AccessibleDialog'

interface DeleteProjectDialogProps {
  projectName: string
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}

export function DeleteProjectDialog({
  projectName,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteProjectDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submissionLock = useRef(false)
  const busy = isDeleting || isSubmitting

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submissionLock.current) return

    submissionLock.current = true
    setIsSubmitting(true)
    setError(null)
    try {
      await onConfirm()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to delete this project. Please try again.',
      )
    } finally {
      submissionLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <AccessibleDialog
      title="Delete project?"
      description="This action cannot be undone."
      isBusy={busy}
      onClose={onClose}
    >
      <form className="space-y-5 px-6 py-5" onSubmit={(event) => void submit(event)}>
        <p className="text-sm leading-6 text-slate-700">
          Are you sure you want to delete <strong>{projectName}</strong>? Its project record will be
          removed.
        </p>
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          >
            {error}
          </div>
        ) : null}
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
            className="min-h-10 rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Deleting…' : 'Delete project'}
          </button>
        </div>
      </form>
    </AccessibleDialog>
  )
}
