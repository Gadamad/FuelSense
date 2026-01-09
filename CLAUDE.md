# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

FuelSense is a nutrition tracking application built with React (Vite) on the frontend and Convex as the backend. Users upload meal photos to receive AI-generated nutrition insights using OpenAI's API. The app uses Convex Auth for anonymous authentication.

**Convex Deployment**: `fleet-starling-924` (accessible at https://dashboard.convex.dev/d/fleet-starling-924)

## Development Commands

### Running the Application
```bash
npm run dev              # Start both frontend (Vite) and backend (Convex) in parallel
npm run dev:frontend     # Start only Vite dev server (opens browser automatically)
npm run dev:backend      # Start only Convex backend
```

### Building and Linting
```bash
npm run build           # Build the frontend for production
npm run lint            # Type check both Convex and frontend code, run Convex dev once, and build
```

### Initial Setup
The project includes a `setup.mjs` script for configuring Convex Auth environment variables, but it requires interactive input.

## Architecture

### Frontend Structure (`src/`)
- **main.tsx**: Entry point wrapping the app with `ConvexAuthProvider`
- **App.tsx**: Main component containing two sections:
  - `UploadSection`: Drag-and-drop or file input for meal photos with optional context comments
  - `TodaysMeals`: Displays meals logged today with nutrition data and export-to-PDF functionality
- Uses React 19, Vite 6, and Tailwind CSS for styling

### Backend Structure (`convex/`)
- **schema.ts**: Defines the database schema
  - `meals` table: Stores meal photos (as storage IDs), nutrition data, AI insights, and timestamps
  - Auth tables from `@convex-dev/auth/server`
- **meals.ts**: Core backend logic with three main functions:
  - `generateUploadUrl` (mutation): Returns upload URL for meal photos
  - `analyzeMeal` (action): Processes uploaded photos, generates mock nutrition data, calls OpenAI for insights, saves to database
  - `saveMeal` (mutation): Writes meal data to database
  - `getTodaysMeals` (query): Retrieves today's meals with photo URLs
- **http.ts**: HTTP router setup combining auth routes with custom routes
- **router.ts**: Custom HTTP endpoints (currently empty)
- **auth.ts**: Convex Auth configuration
- **auth.config.ts**: Auth provider configuration using Anonymous auth

### Key Data Flow
1. User uploads meal photo → `generateUploadUrl` mutation creates upload URL
2. Frontend uploads to Convex storage → receives `storageId`
3. Frontend calls `analyzeMeal` action with `storageId` and optional comment
4. `analyzeMeal` generates mock nutrition data and calls OpenAI for personalized insights
5. Data saved via `saveMeal` mutation, then displayed in `TodaysMeals`

### AI Integration
- Uses OpenAI's `gpt-4.1-nano` model (requires `CONVEX_OPENAI_API_KEY` and `CONVEX_OPENAI_BASE_URL` env vars)
- Analyzes meal context (pre/post-workout detection from comments)
- Generates 3-5 sentence friendly, non-judgmental nutrition insights
- Currently uses **mock nutrition data** (random values) - real image analysis not yet implemented

### File Storage
- Meal photos stored in Convex's built-in file storage (`_storage` table)
- Photos referenced by `Id<"_storage">` in meals table
- URLs generated via `ctx.storage.getUrl()` with automatic expiration

## Important Convex Patterns Used

### Function Syntax
All Convex functions use the new object syntax with explicit validators:
```typescript
export const functionName = query({
  args: { param: v.string() },
  returns: v.object({ ... }),
  handler: async (ctx, args) => { ... }
});
```

### HTTP Routes
- Custom routes defined in `convex/router.ts` (currently empty)
- Auth routes automatically added in `convex/http.ts` via `auth.addHttpRoutes(http)`
- **Important**: Do NOT modify `convex/http.ts` directly - it imports routes from `router.ts` to prevent LLM from breaking auth setup

### Schema Design
- The `meals` table has a `by_timestamp` index for efficient date-based queries
- System fields (`_id`, `_creationTime`) automatically added to all documents
- Auth tables merged with application tables using spread syntax

### Storage Pattern
- Generate upload URL in mutation
- Frontend uploads directly to storage
- Save storage ID reference in database
- Retrieve URLs on-demand in queries (URLs are temporary)

## Environment Variables

Required in `.env.local`:
- `CONVEX_DEPLOYMENT`: Dev deployment name (auto-generated)
- `CONVEX_DEPLOY_KEY`: Project deployment key
- `VITE_CONVEX_URL`: Public Convex URL for frontend
- `CONVEX_OPENAI_API_KEY`: OpenAI API key for meal analysis
- `CONVEX_OPENAI_BASE_URL`: OpenAI API base URL

## Key Dependencies

**Frontend**:
- React 19 with Vite 6
- `jspdf` for PDF export functionality
- `convex` client library
- `@convex-dev/auth` for authentication
- Tailwind CSS for styling

**Backend**:
- Convex with OpenAI integration
- `@convex-dev/auth` for auth server
- `openai` SDK for GPT integration

## Notes for Development

- The frontend directory is `src/`, not `app/` (despite README mentioning "app directory")
- Auth is configured for Anonymous login by default - consider changing before production deployment
- Nutrition data is currently **mocked with random values** - implement actual image analysis to get real nutrition information
- The `setup.mjs` script needs interactive terminal input for full Convex Auth configuration
- All times are stored as Unix timestamps (milliseconds)
- The app filters meals by "today" using local timezone calculation in `getTodaysMeals` query
