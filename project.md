# 🚀 Teclanc.AI — AI Website Builder

> **Generate complete, production-ready HTML/CSS/JS websites from natural-language prompts using AI — no coding required.**

---

## 📋 Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Architecture](#project-architecture)
- [Directory Structure](#directory-structure)
- [Backend (Server)](#backend-server)
- [Frontend (Client)](#frontend-client)
- [Shared Layer](#shared-layer)
- [Database Schema](#database-schema)
- [Authentication](#authentication)
- [AI Integration](#ai-integration)
- [API Endpoints](#api-endpoints)
- [Key Features](#key-features)
- [Configuration Files](#configuration-files)
- [Environment Variables](#environment-variables)
- [Scripts](#scripts)
- [How to Run](#how-to-run)

---

## Overview

**Teclanc.AI** is a full-stack, AI-powered website builder. Users describe a website in plain English, and the app generates a complete multi-file project (HTML, CSS, JS) via the **OpenRouter AI API** (Gemini 2.5 Flash). The generated code can be previewed live in the browser, edited in a built-in code editor, and downloaded as a ZIP file.

The project features a **full authentication system** (Email/Mobile/Google) and uses **SQLite** for robust, zero-config local data persistence.

---

## Tech Stack

| Layer        | Technology                                                              |
|--------------|-------------------------------------------------------------------------|
| **Frontend** | React 18, TypeScript, Vite 5, TailwindCSS 3, ShadCN/UI (Radix)         |
| **Backend**  | Node.js, Express 4, TypeScript (tsx runtime)                            |
| **AI**       | OpenRouter API → Google Gemini 2.5 Flash (free tier)                    |
| **Database** | **SQLite** (`better-sqlite3`) + **Drizzle ORM**                        |
| **Auth**     | Custom JWT (HTTP-only cookies), Bcrypt, Google OAuth (GSI)              |
| **Routing**  | `wouter` (client-side), Express (server-side API)                       |
| **State**    | TanStack React Query v5 + Context API (Auth)                            |
| **Styling**  | TailwindCSS + CSS Variables + `tailwindcss-animate`                     |
| **Bundler**  | Vite (dev) + esbuild (production build)                                 |
| **Other**    | Framer Motion, Archiver (ZIP), Zod validation, date-fns                 |

---

## Project Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (Client)                     │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │ Prompt   │  │ Code Editor  │  │  Live Preview (iframe) │ │
│  │ Panel    │  │ + File Tree  │  │  (Desktop/Tablet/Phone)│ │
│  └──────────┘  └──────────────┘  └────────────────────────┘ │
│         │               │                     ▲              │
│         └───────────────┼─────────────────────┘              │
│                         │ TanStack Query                     │
│                         │ Auth Context                       │
└─────────────────────────┼───────────────────────────────────┘
                          │  HTTP (REST API)
┌─────────────────────────┼───────────────────────────────────┐
│                   Express Server                             │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────┐  │
│  │ /api/generate│→ │ OpenRouter   │→ │   SQLite Database │  │
│  │ /api/auth/*  │  │ AI (Gemini)  │  │ (data/teclanc.db) │  │
│  │ /api/user    │  └──────────────┘  └───────────────────┘  │
│  └──────────────┘                                            │
└──────────────────────────────────────────────────────────────┘
```

---

## Directory Structure

```
Teclanc-AI-Builder/
├── client/                        # Frontend (React + Vite)
│   ├── index.html                 # HTML entry (GSI script added)
│   ├── src/
│   │   ├── App.tsx                # Root component + AuthProvider
│   │   ├── context/
│   │   │   └── auth-context.tsx   # Global authentication state
│   │   ├── pages/
│   │   │   ├── home.tsx           # Main builder UI (Auth-gated) - 900+ lines
│   │   │   ├── login.tsx          # Login page (Email + Google)
│   │   │   ├── register.tsx       # Register page (Email + Google)
│   │   │   ├── about.tsx          # Portfolio page
│   │   │   └── not-found.tsx      # 404 page
│   │   ├── components/            # UI Components (ShadCN, Layouts)
│   │   ├── hooks/                 # Custom React hooks
│   │   └── lib/                   # Utilities
├── server/                        # Backend (Express)
│   ├── index.ts                   # Entry point + Cookie Parser
│   ├── routes.ts                  # API routes (Auth + Generation)
│   ├── auth.ts                    # Auth logic (hashing, JWT, Google verify)
│   ├── db.ts                      # Drizzle + better-sqlite3 connection
│   ├── storage.ts                 # Drizzle-based storage implementation
│   ├── static.ts                  # Static file serving
│   └── vite.ts                    # Vite middleware
├── shared/                        # Shared types
│   └── schema.ts                  # Drizzle SQLite schema + Zod validation
├── data/                          # SQLite Database storage
│   └── teclanc.db                 # The actual database file
├── script/                        # Utility scripts
│   └── view-db.ts                 # CLI script to view DB data
├── db.md                          # Database guide
├── .env                           # Environment variables
├── package.json                   # Dependencies & scripts
├── drizzle.config.ts              # Drizzle configuration (SQLite)
└── tsconfig.json                  # TypeScript config
```

---

## Backend (Server)

### `server/db.ts` & `server/storage.ts`
- **Database**: Uses `better-sqlite3` for synchronous, high-performance SQLite operations.
- **ORM**: Drizzle ORM provides type-safe SQL queries.
- **Storage**: `DrizzleStorage` class implements persistent storage for `users` and `generations`.
- **Location**: Database file is auto-created at `data/teclanc.db`.

### `server/auth.ts`
- **Password Hashing**: Uses `bcrypt` for secure password storage.
- **Session**: Uses `jsonwebtoken` (JWT) stored in HTTP-only `token` cookie.
- **Google OAuth**: Verifies Google Identity Services (GSI) ID tokens on the backend.
- **Middleware**: `verifyAuth` protects private routes.

---

## Shared Layer & Database Schema

### `shared/schema.ts` (SQLite)

#### Tables
| Table         | Columns                                                                    |
|---------------|----------------------------------------------------------------------------|
| `users`       | `id` (PK), `name`, `email` (unique), `mobile` (unique), `passwordHash`, `googleId` (unique), `createdAt` |
| `generations` | `id` (PK), `userId` (FK), `prompt`, `generatedHtml`, `generatedCss`, `generatedJs`, `files` (JSON), `createdAt` |

#### Validation
- Uses **Zod** for runtime validation of registration (`insertUserSchema`) and login inputs.

---

## API Endpoints

### Authentication
| Method | Endpoint             | Description                          |
|--------|----------------------|--------------------------------------|
| `POST` | `/api/auth/register` | Register new user                    |
| `POST` | `/api/auth/login`    | Login with email/mobile & password   |
| `POST` | `/api/auth/google`   | Login/Register with Google ID token  |
| `POST` | `/api/auth/logout`   | Logout (clear cookie)                |
| `GET`  | `/api/user`          | Get currently authenticated user     |

### Generation
| Method   | Endpoint               | Description                          |
|----------|------------------------|--------------------------------------|
| `POST`   | `/api/generate`        | Generate website (Auth Required)     |
| `GET`    | `/api/generations`     | List user's generations              |
| `GET`    | `/api/generations/:id` | Get specific generation              |
| `DELETE` | `/api/generations/:id` | Delete generation                    |
| `GET`    | `/api/download/:id`    | Download ZIP                         |

---

## Configuration

### `drizzle.config.ts`
Configured for SQLite dialect, changing from the previous PostgreSQL setup.
```typescript
export default defineConfig({
  out: "./migrations",
  schema: "./shared/schema.ts",
  dialect: "sqlite",
  dbCredentials: {
    url: "./data/teclanc.db",
  },
});
```

---

## Environment Variables

Create a `.env` file in the root directory:

| Variable                | Required | Description                                      |
|-------------------------|----------|--------------------------------------------------|
| `OPENROUTER_API_KEY`    | ✅ Yes    | API key for AI generation                        |
| `JWT_SECRET`            | ✅ Yes    | Secret key for signing session tokens            |
| `GOOGLE_CLIENT_ID`      | ✅ Yes    | Google OAuth Client ID (Backend)                 |
| `GOOGLE_CLIENT_SECRET`  | ✅ Yes    | Google OAuth Client Secret (Backend)             |
| `VITE_GOOGLE_CLIENT_ID` | ✅ Yes    | Google OAuth Client ID (Frontend exposure)       |
| `PORT`                  | ❌ No     | Server port (default: `5000`)                    |

---

## Scripts

| Script       | Command                                 | Description                         |
|--------------|-----------------------------------------|-------------------------------------|
| `dev`        | `cross-env NODE_ENV=development ...`    | Start dev server                    |
| `build`      | `tsx script/build.ts`                   | Production build                    |
| `start`      | `NODE_ENV=production node dist/...`     | Run production build                |
| `check`      | `tsc`                                   | TypeScript type checking            |
| `db:push`    | `drizzle-kit push`                      | Push schema changes to DB           |
| **`db:studio`**| **`drizzle-kit studio`**              | **Open Database GUI (Browser)**     |
| **`db:view`**  | **`tsx script/view-db.ts`**           | **Quick DB content dump (Terminal)**|

---

## How to Run

```bash
# 1. Install dependencies
npm install

# 2. Set up environment variables (.env)
#    (See Environment Variables section above)

# 3. Start the server
npm run dev

# 4. Open in browser
#    http://localhost:5000
```

---

*Updated on 2026-02-15 to reflect SQLite migration and Auth implementation.*
