# Appshala Anganwadi — Arohan Admin Console

Production web administration console for the Arohan ECCE Assessment Platform.

## Stack

- React 19 + TypeScript (strict)
- Vite + `@tailwindcss/vite`
- React Router
- TanStack Query
- React Hook Form + Zod
- Lucide Icons

## Local Setup

1. Ensure the backend stack (`nginx`, `auth`, `arohan`, `hasura`, `postgres`, `redis`, `minio`) is running in `../appshala-anganwadi-backend`.
2. Copy environment template if needed:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies and start the dev server:
   ```bash
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173`. API requests under `/api/*` are proxied to `http://localhost:1000` so `auth` HttpOnly cookies remain same-origin. Direct object uploads and media previews talk directly to MinIO (`http://localhost:9000`) via presigned URLs.

## Scripts

- `npm run dev` — Start Vite dev server on port 5173
- `npm run typecheck` — Strict TypeScript check (`tsc -b --noEmit`)
- `npm run lint` — ESLint check across all TypeScript/TSX sources
- `npm run build` — Production typecheck + Vite bundle into `dist/`
