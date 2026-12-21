import { createBrowserRouter } from 'react-router-dom'

import { ProtectedRoute, PublicOnlyRoute } from '@/features/authentication/AuthRoutes'

export const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      {
        path: '/login',
        lazy: async () => ({
          Component: (await import('@/features/authentication/AuthPages')).LoginPage,
        }),
      },
      {
        path: '/register',
        lazy: async () => ({
          Component: (await import('@/features/authentication/AuthPages')).RegisterPage,
        }),
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        lazy: async () => ({
          Component: (await import('@/app/layouts/AppLayout')).AppLayout,
        }),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('@/features/dashboard/DashboardPage')).DashboardPage,
            }),
          },
          {
            path: 'projects',
            lazy: async () => ({
              Component: (await import('@/features/projects/ProjectsPage')).ProjectsPage,
            }),
          },
          {
            path: 'projects/:projectId',
            lazy: async () => ({
              Component: (await import('@/features/projects/ProjectDetailsPage'))
                .ProjectDetailsPage,
            }),
          },
          {
            path: 'tasks',
            lazy: async () => ({
              Component: (await import('@/features/tasks/TasksPage')).TasksPage,
            }),
          },
          {
            path: 'tasks/:taskId',
            lazy: async () => ({
              Component: (await import('@/features/tasks/TaskDetailsPage')).TaskDetailsPage,
            }),
          },
        ],
      },
    ],
  },
])
