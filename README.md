# Aro Health Screen

Aro Health Screen is a voice-first health intake experience. A user can have a short screening conversation with Aro in English or Hindi, answer questions by voice or text, and receive a structured summary that can be shared with a clinician.

## Assessment submission checklist

- Set the GitHub repository visibility to **Public** before submitting.
- Include this README in the repository.
- Do not commit `.env` files, API keys, passwords, session secrets, or other credentials.
- Submit the public GitHub repository link before the assessment deadline.

## Features

- Start Call and End Call flow
- English (`en-IN`) and Hindi (`hi-IN`) language selection
- Browser speech recognition when supported
- Typed text fallback for unsupported browsers or unclear audio
- Browser text-to-speech responses
- Adaptive screening turns that keep the conversation thread
- Structured report for:
  - Patient name
  - Main concern
  - Symptoms
  - Duration
  - Severity
  - Suggested follow-up
  - Safety disclaimer
- Graceful report generation for short or incomplete calls

## Technology

- React + Vite frontend
- TypeScript throughout
- Node.js + Express backend
- REST API routed through the shared `/api` service path
- OpenAPI contract in `lib/api-spec/openapi.yaml`
- Orval-generated TypeScript React Query hooks and Zod schemas
- Browser Web Speech API for speech recognition and speech synthesis

The current implementation does **not** require an external AI API key, speech API key, or database connection to run. The browser speech APIs provide the voice experience, and the Node service handles the conversation state transitions and report structure. The typed composer works as a fallback in browsers without speech recognition support.

## Requirements

- Node.js 20+ (the Replit workspace uses Node.js 24)
- pnpm
- A modern browser; Chrome or Edge provides the best speech-recognition support

## Running in Replit

The project is already configured with these workflows:

- `artifacts/api-server: API Server`
- `artifacts/health-screening-call: web`

Start or restart both workflows from the Replit **Workflows** panel, then open the web preview.

## Running locally

Install dependencies from the repository root:

```bash
pnpm install
```

Run the API server:

```bash
pnpm --filter @workspace/api-server run dev
```

Run the frontend in another terminal. Vite requires `PORT` and `BASE_PATH`:

```bash
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/health-screening-call run dev
```

For the normal Replit setup, use the configured workflows rather than starting the root workspace with `pnpm dev`.

## Validation

Run the full typecheck:

```bash
pnpm run typecheck
```

Regenerate API clients after changing the OpenAPI contract:

```bash
pnpm --filter @workspace/api-spec run codegen
```

## API endpoints

The API server is mounted at `/api`.

- `GET /api/healthz` — service health check
- `POST /api/screening/turn` — process one user answer and return the next screening response
- `POST /api/screening/report` — create a structured report from the transcript

## Medical safety

Aro is an intake and summarization aid, not a diagnostic tool. The report reminds users to seek urgent help for emergencies and to review the summary with a qualified clinician.
