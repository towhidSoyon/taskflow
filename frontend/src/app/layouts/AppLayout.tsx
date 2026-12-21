import { Outlet } from 'react-router-dom'

export function AppLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto max-w-7xl">
          <span className="text-lg font-semibold">TaskFlow</span>
        </div>
      </header>
      <main className="mx-auto min-h-[calc(100vh-65px)] w-full max-w-7xl p-6">
        <Outlet />
      </main>
    </div>
  )
}
