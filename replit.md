# Aro Health Screen

A browser-based voice-first health screening call that turns a short English or Hindi conversation into a structured clinician handoff.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: none for the core browser speech experience. `DATABASE_URL` remains available for future persistence.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/health-screening-call/src/App.tsx` — call state, browser speech controls, transcript, and report UI
- `artifacts/health-screening-call/src/index.css` — product theme and motion
- `artifacts/api-server/src/routes/screening.ts` — adaptive screening turn and report endpoints
- `lib/api-spec/openapi.yaml` — source of truth for screening API contracts

## Architecture decisions

- The call is intentionally turn-based: the browser captures one spoken turn, sends it to the Node API, then speaks the response.
- Browser Web Speech APIs provide the zero-key path; the visible text composer is the fallback for unsupported browsers or unclear audio.
- The API keeps the conversation contract stateless per request, with the client sending the transcript so a session can be resumed or replaced later.

## Product

Users can choose English or Hindi, start and end a private screening call, speak or type answers, hear Aro read replies aloud, and review a structured summary of the name, concern, symptoms, duration, severity, and suggested follow-up.

## User preferences

The user requested a complete working application based on the attached take-home brief, using TypeScript/JavaScript, React, and Node.js.

## Gotchas

- Browser speech recognition support varies by browser; typing remains available in every environment.
- The screening summary is an intake aid, not a medical diagnosis; emergency guidance is shown in the report.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
