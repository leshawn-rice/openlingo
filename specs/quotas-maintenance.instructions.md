---
description: "Current-state specification for per-user usage quotas, conversation limits, maintenance mode, and their administration."
applyTo: "backend/app/core/{config,deps}.py, backend/app/services/quota_service.py, backend/app/routers/{admin,auth,config,conversation}.py, frontend/src/store/config.ts, frontend/src/components/MaintenanceBanner.tsx, docker-compose*.yml, .env.example"
---

# Quotas and Maintenance

## Access model

Every authenticated, active user has access to every learning feature. There is no paid plan,
subscription, freemium allowance, trial, or paywall, and no billing provider integration.
Access is limited only by authentication, ownership of the requested resource, maintenance mode,
rate limits (`rate-limiting.instructions.md`), and the per-user usage quotas below.

## Per-user usage quotas

Conversation and LLM quotas protect the operator's provider costs. They are global per user, not per
learning language. The effective limits are persisted on each user; new users receive the defaults from
backend `Settings` and environment overrides:

- `conversation_weekly_sessions`: weekly voice sessions, from `DEFAULT_CONVERSATION_WEEKLY_SESSIONS`;
- `conversation_daily_minutes` and `conversation_weekly_minutes`: daily and weekly voice minutes, from
  `DEFAULT_CONVERSATION_DAILY_MINUTES` and `DEFAULT_CONVERSATION_WEEKLY_MINUTES` (defaults: 30 minutes per
  UTC day and 60 per ISO week, starting Monday at 00:00 UTC). Admission uses remaining seconds from
  recorded usage, even when less than a minute remains;
- `monthly_tokens_limit`: monthly LLM tokens, from `DEFAULT_MONTHLY_TOKENS_LIMIT`;
- `conversation_max_duration`: maximum conversation seconds, from `DEFAULT_CONVERSATION_MAX_DURATION`;
- `conversation_inactivity_timeout`: inactivity seconds, from `DEFAULT_CONVERSATION_INACTIVITY_TIMEOUT`.

Zero means unlimited for weekly sessions, daily/weekly minutes, and monthly tokens. Maximum duration and
inactivity are bounded settings instead: configuration and profile updates accept 900 or 1800 seconds for
maximum duration, and 60, 180, or 300 seconds for inactivity. Zero is not an unlimited option for these
settings. Changing a default affects new users only; existing users keep their persisted values.

`GET /api/auth/quota` returns the authenticated user's current usage and limits. The voice WebSocket
checks token, session, and minute quotas before admission and caps the session at the smallest remaining
balance; the wire-level errors are defined in `api-endpoints.instructions.md`.

## Maintenance mode

Maintenance is a Redis runtime flag managed from Admin > System and exposed through public config.
It blocks chat, voice conversation, Listening, Reading, game creation, and new Grammar Practice
generation for non-admin users with HTTP `503` or WebSocket close 1013. Administrators bypass
maintenance. Saved game and practice sessions, memory management, and other learning areas remain
available.

Redis failure while checking maintenance is fail-open. Maintenance is checked when requests or WebSocket
sessions start; changing the flag does not terminate existing sessions. `MaintenanceGate` replaces the
affected pages, but open clients do not receive push updates when the flag changes.

## Administration

Administrators may override any user's conversation and token quotas from the admin user page. Updates
reload and lock the user row and commit all explicit overrides together. Quota administration is always
available.
