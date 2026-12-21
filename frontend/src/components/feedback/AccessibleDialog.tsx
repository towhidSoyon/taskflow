import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

interface AccessibleDialogProps {
  title: string
  description: string
  isBusy?: boolean
  onClose: () => void
  children: React.ReactNode
}

export function AccessibleDialog({
  title,
  description,
  isBusy = false,
  onClose,
  children,
}: AccessibleDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  function dismiss() {
    if (!isBusy) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="accessible-dialog-title"
      aria-describedby="accessible-dialog-description"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-left text-slate-900 shadow-2xl backdrop:bg-slate-950/50"
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss()
      }}
    >
      <div className="flex items-start justify-between gap-5 border-b border-slate-200 px-6 py-5">
        <div>
          <h2 id="accessible-dialog-title" className="text-xl font-semibold tracking-tight">
            {title}
          </h2>
          <p id="accessible-dialog-description" className="mt-1 text-sm leading-6 text-slate-600">
            {description}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          disabled={isBusy}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
          aria-label="Close dialog"
        >
          <X aria-hidden="true" size={18} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
