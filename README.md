# DrawLayout Studio

An open-source, multi-modal layout synthesis engine. Author UI layouts on a visual
canvas — via vector drawing, freehand sketch, or prompt directives — and compile
them to production-ready **Next.js/Tailwind**, **React CSS Modules**, **Vue 3
SFC**, **Flutter**, or **semantic HTML/CSS** output.

The canonical AST schema, pipeline architecture, and phased roadmap live in
[`DRAWLAYOUT_MASTER_GUIDELINE.md`](./DRAWLAYOUT_MASTER_GUIDELINE.md). Current
implementation status is tracked in [`PROGRESS.md`](./PROGRESS.md), and the
directory/module map is in [`PROJECT_MAP.md`](./PROJECT_MAP.md). Read those
before making structural changes.

## Core Stack

- **Frontend:** Next.js 16, React 19, TypeScript
- **Canvas/editor:** Konva / React Konva, Zustand, Immer
- **Validation:** Zod
- **Database:** PostgreSQL via Drizzle ORM
- **Auth:** Clerk
- **Compiler:** Google GenAI SDK (Gemini) with a deterministic fallback transpiler, Yoga Layout for layout resolution
- **Testing:** Vitest

## Prerequisites

- Node.js (a version compatible with Next.js 16 / React 19 / TypeScript 7 — install the current Node LTS)
- A PostgreSQL database. The `.env.local.example` file suggests a free hosted instance (e.g. [Neon](https://neon.tech) or [Supabase](https://supabase.com)) as the easiest local-dev path, but any reachable Postgres connection string works.
- A [Clerk](https://dashboard.clerk.com) application (for authentication)
- *(Optional)* A [Gemini API key](https://ai.google.dev/) — only required for the LLM compilation path. Without it, `/api/compile` automatically uses the deterministic fallback transpiler; the app is fully usable without this key.

## Environment Variables

Copy the example file and fill in your own values:

```bash
cp .env.local.example .env.local
```

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | No | Enables the LLM compilation path in `app/api/compile/route.ts`. Omit to always use the deterministic fallback compiler. |
| `GEMINI_MODEL` | No | Defaults to `gemini-2.5-flash` in the example file. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | From Clerk dashboard → your app → API Keys. |
| `CLERK_SECRET_KEY` | Yes | From Clerk dashboard → your app → API Keys. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Yes | Preset to `/login` in the example file. |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Yes | Preset to `/login/signup` in the example file. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL` | Yes | Preset to `/dashboard` in the example file. |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL` | Yes | Preset to `/dashboard` in the example file. |
| `DATABASE_URL` | Yes | Postgres connection string, format `postgresql://user:password@host:port/dbname?sslmode=require`. Required by both the app (`db/index.ts`) and `drizzle.config.ts` — Drizzle Kit throws immediately at config-load time if this is unset. |

## First-Run Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   ```bash
   cp .env.local.example .env.local
   ```

   Fill in `DATABASE_URL` and the Clerk keys at minimum. Leave `GEMINI_API_KEY` blank if you don't have one yet — the compiler will use the deterministic fallback.

3. **Push the database schema**

   `drizzle.config.ts` reads `DATABASE_URL` from `.env.local` and points at `./db/schema.ts` (output migrations to `./drizzle`). For a fresh local/hosted Postgres instance:

   ```bash
   npm run db:push
   ```

   To generate versioned migration files instead of pushing directly:

   ```bash
   npm run db:generate
   ```

   To inspect the database visually:

   ```bash
   npm run db:studio
   ```

4. **Run the dev server**

   ```bash
   npm run dev
   ```

   Visiting the app root redirects to `/dashboard` if signed in via Clerk, or `/login` otherwise (see `app/page.tsx` / `proxy.ts` in `PROJECT_MAP.md`).

## Available Scripts

| Script | Command | Purpose |
|---|---|---|
| `npm run dev` | `next dev` | Start the Next.js dev server |
| `npm run build` | `next build` | Production build |
| `npm run start` | `next start` | Serve the production build |
| `npm run lint` | `next lint` | Lint the codebase |
| `npm run typecheck` | `tsc --noEmit` | Strict TypeScript check, no output |
| `npm run test` | `vitest run` | Run the Vitest suite |
| `npm run validate:compiler` | `tsx scripts/validate-compiler-output.ts` | Run the fixture × target compiler validation matrix (structural/type-level checks only — see `scripts/validate-compiler-output.ts`) |
| `npm run db:generate` | `drizzle-kit generate` | Generate Drizzle migration files from `db/schema.ts` |
| `npm run db:push` | `drizzle-kit push` | Push the current schema directly to `DATABASE_URL` |
| `npm run db:studio` | `drizzle-kit studio` | Launch Drizzle Studio against `DATABASE_URL` |

## Expected First-Run Behavior

- **No `DATABASE_URL` set:** any `db:*` script throws immediately (`drizzle.config.ts` fails fast with an explicit error). The Next.js app itself will fail on any route touching `db/index.ts` (dashboard, layouts API).
- **No Clerk keys set:** auth-gated routes (`/dashboard`, `/studio/[id]`) will not function correctly; `proxy.ts` middleware depends on Clerk configuration.
- **No `GEMINI_API_KEY` set:** this is expected and supported. `/api/compile` silently uses `compileASTWithFallback` (`lib/compiler/fallback.ts`) instead of the Gemini path — no error, no degraded UX beyond losing LLM-synthesized code style.
- **All variables set:** the app is fully functional — canvas editing, autosave, LLM + fallback compilation, ZIP export, and dashboard persistence all work end to end.

## Project Structure

See [`PROJECT_MAP.md`](./PROJECT_MAP.md) for the full annotated directory tree, data models, and architecture flows (auth, authoring, persistence, compile pipeline, layout resolution, export).

## Architecture & Roadmap

See [`DRAWLAYOUT_MASTER_GUIDELINE.md`](./DRAWLAYOUT_MASTER_GUIDELINE.md) for the canonical AST schema (`types/ast.ts`), non-negotiable architecture principles, modality integration/precedence rules, and the full phased roadmap.

## Current Status

See [`PROGRESS.md`](./PROGRESS.md) for the feature-by-feature completion checklist and next immediate action items.
