# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Code Style

Use comments sparingly. Only comment complex code.

## Project Overview

UIGen is an AI-powered React component generator with live preview. Users describe components in chat, and Claude generates JSX/TSX files that are previewed in real time — entirely in-memory without writing to disk.

## Commands

```bash
# Initial setup (install deps + generate Prisma client + run migrations)
npm run setup

# Development server (Turbopack)
npm run dev

# Build for production
npm run build

# Run all tests
npm test

# Run a single test file
npx vitest run src/lib/__tests__/file-system.test.ts

# Lint
npm run lint

# Reset database
npm run db:reset
```

## Environment

Copy `.env` and set `ANTHROPIC_API_KEY` for real AI responses. Without it, the app runs with a `MockLanguageModel` that returns static component code.

## Architecture

### AI Pipeline

1. **`/src/app/api/chat/route.ts`** — POST endpoint. Receives messages + serialized VirtualFileSystem, calls `streamText` with two tools (`str_replace_editor`, `file_manager`), streams response back. On finish, saves to DB if authenticated.
2. **`/src/lib/provider.ts`** — Returns real `anthropic("claude-haiku-4-5")` if `ANTHROPIC_API_KEY` is set, otherwise `MockLanguageModel`.
3. **`/src/lib/tools/str-replace.ts`** and **`/src/lib/tools/file-manager.ts`** — Vercel AI SDK tool definitions that delegate to `VirtualFileSystem` methods.
4. **`/src/lib/prompts/generation.tsx`** — System prompt for component generation.

### Virtual File System

**`/src/lib/file-system.ts`** — `VirtualFileSystem` class manages an in-memory tree of `FileNode` objects. It is **serialized on every chat request** (sent as `files` in the POST body) and reconstructed server-side. Key operations: `createFile`, `updateFile`, `deleteFile`, `rename`, `serialize`/`deserializeFromNodes`, and text editor commands (`replaceInFile`, `insertInFile`, `viewFile`).

### Live Preview

**`/src/lib/transform/jsx-transformer.ts`** — Client-side Babel (`@babel/standalone`) transforms JSX/TSX files into JS, creates Blob URLs, and builds a browser `importmap`. Third-party imports are routed to `esm.sh`. The preview iframe (`/src/components/preview/PreviewFrame.tsx`) renders a full HTML document with the import map + a module script that imports `App.jsx` (or the entry point) and mounts it via `ReactDOM.createRoot`.

### React Contexts

- **`/src/lib/contexts/file-system-context.tsx`** — `FileSystemProvider` wraps the `VirtualFileSystem` instance and exposes `handleToolCall` which applies AI tool calls (`str_replace_editor`, `file_manager`) to the file system and triggers React re-renders.
- **`/src/lib/contexts/chat-context.tsx`** — `ChatProvider` wraps Vercel AI SDK's `useChat`, wires `onToolCall` to `handleToolCall`, and tracks anonymous work via `anon-work-tracker`.

### Auth

**`/src/lib/auth.ts`** (server-only) — JWT sessions using `jose`, stored in an `httpOnly` cookie (`auth-token`), 7-day expiry. `getSession()` reads from cookies; `verifySession()` reads from `NextRequest`. Passwords hashed with `bcrypt`.

### Data Layer

The database schema is defined in `prisma/schema.prisma` — reference it to understand the structure of stored data. Prisma + SQLite (`prisma/dev.db`). Two models:
- `User` — email + hashed password
- `Project` — stores serialized `messages` (JSON string) and `data` (serialized VirtualFileSystem as JSON string), optionally linked to a user

Server Actions in `/src/actions/`: `create-project`, `get-project`, `get-projects`, plus `getUser` via `index.ts`.

### Routing

- `/` (`src/app/page.tsx`) — Home/landing, anonymous users can start generating immediately
- `/[projectId]` (`src/app/[projectId]/page.tsx`) — Project view; redirects to `/` if unauthenticated or project not found
- `src/app/main-content.tsx` — Main three-panel layout (chat | code editor | preview) shared across routes

### Testing

Vitest + jsdom + React Testing Library. Test files are co-located under `__tests__/` next to the modules they test.
