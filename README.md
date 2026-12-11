# Grid Studio AI

Internal tool for the design team: plan a brand's whole Instagram grid for the month before
single posts are designed. Not for clients.

The product brief, decisions and phase plan live in the review doc linked from the team's notes.

## Stack

| Area          | Choice                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------- |
| App           | Next.js 16 (App Router, Cache Components, React Compiler), TypeScript                                          |
| Runtime       | Bun for installs and scripts in development; Node.js 24 in production                                          |
| Database      | SQLite file in development, Turso in production; Drizzle ORM                                                   |
| Sign-in       | Better Auth with Google; approved email list; admins                                                           |
| Files         | Cloudflare R2 (private, signed URLs); local folder in development                                              |
| UI            | Own design system on React Aria Components and Tailwind CSS 4                                                  |
| Data fetching | TanStack Query against `/api/v1` (Zod-validated JSON)                                                          |
| AI            | Gemini through the AI SDK; a lighter Gemini model when the main one is busy; built-in templates when AI is off |
| Tests         | Vitest and Testing Library                                                                                     |

## First-time setup

1. Install dependencies:

   ```powershell
   bun install
   ```

2. Create `.env.local` from the example and fill it in:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   For local work without Google, set `AUTH_DEV_LOGIN=true`, a test `ADMIN_EMAIL` such as
   `admin@gridstudio.test`, and a `DEV_SEED_PASSWORD` of 12+ characters.
   `BETTER_AUTH_SECRET` needs 32+ random characters.

   AI is optional. Without `GOOGLE_GENERATIVE_AI_API_KEY`, directions and grid plans come
   from built-in templates and are labelled "Template". In development, use a separate
   free-tier key and sample data only.

3. Create the database and add sample data:

   ```powershell
   bun run db:migrate
   ```

   ```powershell
   bun run db:seed
   ```

   The seed adds three sample brands (marked "Sample") and, when dev sign-in is on, two test
   accounts: the admin from `ADMIN_EMAIL` and `designer@gridstudio.test`, both with
   `DEV_SEED_PASSWORD`. Running it again replaces only sample data.

4. Start the app:

   ```powershell
   bun run dev
   ```

   If port 3000 is busy, Next.js picks the next free port. Dev sign-in works on any
   localhost port; Google sign-in needs the port in `BETTER_AUTH_URL`.

## Scripts

| Script                | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `bun run dev`         | Development server                                        |
| `bun run build`       | Production build                                          |
| `bun run check`       | Typecheck, lint, format check and tests (run before a PR) |
| `bun run test`        | Unit and component tests                                  |
| `bun run db:generate` | Create a migration after changing `src/server/db/schema`  |
| `bun run db:migrate`  | Apply migrations                                          |
| `bun run db:studio`   | Browse the database                                       |
| `bun run db:seed`     | Add sample brands and test accounts                       |

## Folder structure

```
src/
  app/            Routes only: pages, layouts, API route handlers
    (app)/        Signed-in screens
    (auth)/       Sign-in
    api/v1/       JSON API used by the client through TanStack Query
  components/
    ui/           Design system: buttons, fields, dialogs, menus, toasts…
    layout/       App shell: navigation, user menu, page header
  features/       One folder per product area (brands, grids…): API hooks and components
  domain/         Shared vocabulary and rules, safe to use on client and server
  lib/            Client helpers: API client, query client, class names
  server/         Server only: database, auth, storage, services, API helpers
  test/           Test setup
drizzle/          Generated SQL migrations
docs/decisions/   Short records of technical decisions
```

## Production checklist

- `DATABASE_URL` points to Turso (`libsql://…`) with `DATABASE_AUTH_TOKEN`.
- `STORAGE_DRIVER=r2` with all `R2_*` values; the bucket stays private.
- Google OAuth client with `https://<domain>/api/auth/callback/google` as a redirect URI.
- Run `bun run db:migrate` against the Turso database before deploying a new migration.
- `ADMIN_EMAIL` is the main admin. They give others admin access in Settings, under Team access.
- `AUTH_DEV_LOGIN` is off. Dev sign-in is also refused whenever `NODE_ENV=production`.
- `GOOGLE_GENERATIVE_AI_API_KEY` from the paid Gemini project. The admin sets the monthly AI
  cap in Settings (default $40); AI requests pause when it is reached.
- AI routes run for up to 300 seconds (`maxDuration`); check the hosting plan allows it.
