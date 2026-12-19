# Running OpenLingo locally

A quick start for Linux, WSL2, or macOS without Keychain. For the macOS Keychain workflow and the
host-side test toolchain, see [DEVELOPMENT.md](DEVELOPMENT.md).

## 1. Requirements

- Docker with the Compose plugin (`docker compose version` should work).
- An OpenAI API key. The development defaults in `.env.dev` use OpenAI for the tutor (LLM), text to
  speech, and speech to text. You can switch providers in `.env.dev`; see
  [speech services](specs/speech-services.instructions.md).

## 2. Set secrets in your shell

The backend refuses to start with the `CHANGE_ME` placeholders, so export real values first. These
override `.env.dev` and never touch disk:

```bash
export SECRET_KEY="$(openssl rand -hex 32)"
export POSTGRES_PASSWORD="$(openssl rand -hex 16)"
export REDIS_PASSWORD="$(openssl rand -hex 16)"
export OPENAI_API_KEY="sk-..."
```

Keep `POSTGRES_PASSWORD` the same between runs: the database is created with the first value
you use. To reset it, delete `./data/postgres`.

## 3. Start the stack

From the repository root:

```bash
docker compose -f docker-compose.dev.yml --env-file .env.dev up --build
```

This starts PostgreSQL, Redis, the backend (with auto-reload), and the frontend (Next.js dev server).
Database migrations run automatically when the backend starts. Data is stored under `./data`.

## 4. Use it

- App: <http://localhost:3000>
- Backend API: <http://localhost:8000> (health check: <http://localhost:8000/health>)

Register an account in the app. To make it an administrator, in another terminal run:

```bash
docker compose -f docker-compose.dev.yml exec backend python -m app.cli promote <username>
```

Or create a separate admin directly (the password is prompted):

```bash
docker compose -f docker-compose.dev.yml exec backend python -m app.cli create-admin --username admin --email admin@example.com
```

Then complete onboarding and the placement test to create a study plan.

## Stopping and resetting

- Stop: `Ctrl+C`, or `docker compose -f docker-compose.dev.yml down`.
- Wipe all local data: stop the stack, then `rm -rf ./data`.

## Troubleshooting

- **Backend exits with "CHANGE_ME placeholder":** export the variables from step 2 in the same
  shell that runs `docker compose`.
- **Voice conversation doesn't work:** the browser needs microphone permission, and `localhost`
  counts as a secure context. TTS and STT providers must be configured.
- **Model errors:** set `OPENAI_MODEL`, `OPENAI_TTS_MODEL`, and `OPENAI_STT_MODEL` in `.env.dev`
  to models your API key can access.

## Running the tests (no Docker needed)

```bash
./scripts/bootstrap.sh                                  # one-time, installs the pinned toolchain
./scripts/local.sh backend python -m pytest -q          # backend
./scripts/local.sh frontend npm run lint                # frontend lint
./scripts/local.sh frontend npx tsc --noEmit            # frontend typecheck
./scripts/local.sh frontend npm run test:run            # frontend tests
```
