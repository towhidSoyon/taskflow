import { FolderKanban, LayoutDashboard, ListTodo, LogOut } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'

import { useAuth } from '@/features/authentication/AuthContext'

function WorkspaceNavigation() {
  const linkClass =
    'inline-flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-indigo-600'

  return (
    <>
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `${linkClass} ${
            isActive
              ? 'bg-indigo-50 text-indigo-800'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
          }`
        }
      >
        <LayoutDashboard aria-hidden="true" size={18} />
        Overview
      </NavLink>
      <NavLink
        to="/projects"
        className={({ isActive }) =>
          `${linkClass} ${
            isActive
              ? 'bg-indigo-50 text-indigo-800'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
          }`
        }
      >
        <FolderKanban aria-hidden="true" size={18} />
        Projects
      </NavLink>
      <NavLink
        to="/tasks"
        className={({ isActive }) =>
          `${linkClass} ${
            isActive
              ? 'bg-indigo-50 text-indigo-800'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
          }`
        }
      >
        <ListTodo aria-hidden="true" size={18} />
        Tasks
      </NavLink>
    </>
  )
}

export function AppLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [isSigningOut, setIsSigningOut] = useState(false)

  async function handleSignOut() {
    setIsSigningOut(true)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 rounded focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            <span
              className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white"
              aria-hidden="true"
            >
              T
            </span>
            <span className="text-lg font-semibold tracking-tight">TaskFlow</span>
          </Link>
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <div className="hidden min-w-0 text-right sm:block">
              <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
              <p className="truncate text-xs text-slate-500">{user?.email}</p>
            </div>
            <span
              className="grid size-9 shrink-0 place-items-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-800 sm:hidden"
              role="img"
              aria-label={user?.name ? `Signed in as ${user.name}` : 'Signed in'}
            >
              {user?.name?.slice(0, 1).toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
              aria-label={isSigningOut ? 'Signing out' : 'Sign out'}
            >
              <LogOut aria-hidden="true" size={16} />
              <span className="hidden sm:inline">{isSigningOut ? 'Signing out…' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-[1600px] lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
        <aside
          aria-label="Workspace navigation"
          className="sticky top-16 hidden h-[calc(100vh-4rem)] border-r border-slate-200 bg-white px-4 py-6 lg:block"
        >
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </p>
          <nav className="mt-3 flex flex-col gap-1">
            <WorkspaceNavigation />
          </nav>
          <div className="absolute inset-x-4 bottom-6 rounded-xl bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-900">Stay on top of your work</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Your project progress and upcoming tasks are all in one place.
            </p>
          </div>
        </aside>
        <div className="min-w-0">
          <nav
            aria-label="Workspace navigation"
            className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden"
          >
            <WorkspaceNavigation />
          </nav>
          <main className="min-h-[calc(100vh-7rem)] px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
