# hydro.sh 💧

A clean, fast web app for smart water bottle tracking - without the bloat.

![Banner](./hydro.sh.png)

**[Try the live demo](https://hydro.alexcretu.com/demo)**, no account or bottle needed.

## Features

✅ **Bluetooth Sync** - Connect directly to smart water bottles (HidrateSpark supported)  
✅ **Browser-Based** - No app downloads, works on any device  
✅ **Multi-Bottle Support** - Track multiple bottles seamlessly  
✅ **Free LED Control** - Change your bottle's LED colors without premium  
✅ **Manual Logging** - Track intake even without a smart bottle  
✅ **Privacy First** - Your data stays local, not locked in corporate servers  
✅ **No Social Bloat** - Just hydration tracking, no leaderboards or friend requests


This project was created with [Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack), a modern TypeScript stack that combines React, TanStack Start, Hono, ORPC, and more.

## Features

- **TypeScript** - For type safety and improved developer experience
- **TanStack Start** - SSR framework with TanStack Router
- **TailwindCSS** - Utility-first CSS for rapid UI development
- **shadcn/ui** - Reusable UI components
- **Hono** - Lightweight, performant server framework
- **oRPC** - End-to-end type-safe APIs with OpenAPI integration
- **Bun** - Runtime environment
- **Drizzle** - TypeScript-first ORM
- **PostgreSQL** - Database engine
- **Authentication** - Email & password authentication with Better Auth
- **Turborepo** - Optimized monorepo build system

## Getting Started

First, install the dependencies:

```bash
bun install
```

Create a local server environment file with a unique, random Better Auth secret.
This command creates `apps/server/.env` with owner-only permissions and refuses to
overwrite an existing file:

```bash
node <<'NODE'
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');

const example = fs.readFileSync('apps/server/.env.example', 'utf8');
const placeholder = 'BETTER_AUTH_SECRET=REPLACE_WITH_A_UNIQUE_RANDOM_SECRET';
if (example.split(placeholder).length !== 2) {
  throw new Error('Expected exactly one Better Auth secret placeholder');
}
const secret = randomBytes(48).toString('base64url');
fs.writeFileSync('apps/server/.env', example.replace(placeholder, `BETTER_AUTH_SECRET=${secret}`), {
  flag: 'wx',
  mode: 0o600,
});
NODE
```

Fill in the other required values in `apps/server/.env` for your local setup.
Keep this file out of version control. The example placeholder must never be
used as a running secret. If you already have a local `.env`, generate a fresh
secret for that environment without overwriting its other settings.

For production, see the [Better Auth secret rotation note](docs/production-auth-secret-rotation.md).

## Database Setup

This project uses PostgreSQL with Drizzle ORM. For the local Docker database,
generate a unique password with `openssl rand -hex 24` and save it in an ignored,
owner-only root `.env` file as `HYDRO_DEV_DB_PASSWORD=<generated value>`. Put the
same value in the ignored `apps/server/.env` connection URL:

```text
DATABASE_URL=postgresql://postgres:<generated value>@127.0.0.1:5432/hydro
```

Run `docker compose up -d db`. The development database listens on the host's
loopback interface only. Keep both environment files private and out of Git.
If you use another PostgreSQL server, set its own unique credentials in
`apps/server/.env` instead.

An existing Compose data volume keeps its **old PostgreSQL password** when the
container environment changes. For an existing database, connect locally with
`docker compose exec db psql -U postgres -d hydro` and use the interactive
`\password postgres` command to change the role password to the new value.
Do not remove the data volume as a password-rotation shortcut.

Apply the schema to your database:
```bash
bun db:push
```


Then, run the development server:

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to see the web application.

The API is running at [http://localhost:3001](http://localhost:3001).



## Project Structure

```
hydro.sh/
├── apps/
│   ├── web/         # Frontend application (React + TanStack Start)
│   └── server/      # Backend API (Hono, ORPC)
```

## Available Scripts

- `bun dev`: Start all applications in development mode
- `bun build`: Build all applications
- `bun dev:web`: Start only the web application
- `bun dev:server`: Start only the server
- `bun typecheck`: Check TypeScript types across all apps
- `bun run test`: Run the tests
- `bun run verify:bombadil`: Fuzz a throwaway local copy ([how it works](bombadil/README.md))
- `bun db:push`: Push schema changes to database
- `bun db:studio`: Open database studio UI
