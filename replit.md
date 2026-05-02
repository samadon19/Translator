# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: Gemini AI via Replit AI Integrations (`@workspace/integrations-gemini-ai`)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Artifacts

### Arabic Translator (`artifacts/arabic-translator`)
- React + Vite frontend at `/`
- Upload Arabic screenshots for AI-powered analysis
- Returns word-by-word translations and sentence-by-sentence contextual explanations
- Uses Gemini 2.5 Flash vision model via API route

### API Server (`artifacts/api-server`)
- Express 5 backend at `/api`
- Route: `POST /api/translate/analyze` — accepts base64 image, returns `ArabicAnalysisResult`
- Uses `@workspace/integrations-gemini-ai` for Gemini vision calls

## Orval Config Notes

- The `zod` output in `orval.config.ts` has `indexFiles: false` to prevent barrel file conflicts
- `lib/api-zod/src/index.ts` manually exports only from `./generated/api`

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
