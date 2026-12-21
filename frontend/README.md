# TaskFlow Frontend

TaskFlow's frontend is a React and TypeScript single-page application built with Vite. It includes authentication, a dashboard, and project- and project-scoped task-management screens backed by the Laravel API.

## Setup

Requirements: Node.js 22.12+ and npm.

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL` to the Laravel API base URL, for example `http://localhost:8000/api/v1`. Set the deployed HTTPS API URL in the production build environment. Vite exposes `VITE_` variables to browser code, so do not put secrets in them.

Useful commands:

```sh
npm run build
npm run lint
npm test
npm run test:watch
npm run format:check
```

## Architecture

- `src/app/` wires the router, shared providers, and application layout.
- `src/components/` contains reusable UI primitives, including loading, error, and empty states.
- `src/features/` contains feature-owned code for authentication, dashboard, projects, and tasks.
- `src/lib/api/` contains the Axios client and normalized API errors. The bearer token is held in memory and can be set with `setApiAccessToken`; it is not persisted in browser storage.
- `src/lib/query/` owns the shared TanStack Query client.

Use the `@/` alias for imports from `src/`. TypeScript path mapping and Vite resolution are configured together. Tailwind CSS is loaded through its Vite plugin. ESLint, Prettier, Vitest, and React Testing Library are configured at the frontend root.
