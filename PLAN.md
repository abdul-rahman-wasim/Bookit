# BookIt: plan

A small booking platform built as two microservices, used to learn Node.js, Express, MongoDB, AWS (via LocalStack), Kubernetes and CI.

## Architecture

```
                         ┌──────────────────────┐
  Browser ──────────────▶│  web (Vite + React)  │ :5173
     │                   └──────────┬───────────┘
     │ POST file directly           │ REST /api/v1 + JWT
     │ (pre-signed POST)            ▼
     │                   ┌──────────────────────┐   Mongo db: bookit_booking
     │                   │   booking-service    │──▶ users, services,
     │                   │ Express · Mongoose   │    bookings (+ embedded pendingEvents)
     │                   └───┬──────────────┬───┘ :4000
     ▼                       │ presign      │ outbox relay → SendMessage
┌──────────┐                 ▼              ▼
│    S3    │◀────────────────┘     ┌──────────────────┐   maxReceiveCount 5   ┌─────────┐
│ bookit-  │                       │ SQS booking-     │──────────────────────▶│   DLQ   │
│ attach.  │                       │ events (standard)│                       └─────────┘
└──────────┘                       └───────┬──────────┘
                                           ▲    │ long-poll ReceiveMessage
  EventBridge cron (daily) ──▶ ┌───────────┴─┐  ▼
  (k8s: CronJob, same code)    │  reminder   │ ┌──────────────────────┐  Mongo db: bookit_notifications
                               │  job        │ │ notification-service │──▶ notifications (unique eventId)
                               └──────┬──────┘ │ consumer + Express   │ :4001
       GET /internal/bookings?date=…  │        └──────────┬───────────┘
       (x-internal-key)  ─────────────┘                   │ Publish
                                                          ▼
                                                   SNS topic / ConsoleNotifier
```

Local AWS: LocalStack (:4566) for S3, SQS, SNS, Lambda and EventBridge.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | pnpm monorepo, apps import only `packages/*` | One owner and a shared contract; services stay independently deployable (separate images, databases, and communication only over HTTP/SQS). With multiple teams we'd split the repos and publish the contract with versions. |
| D2 | `packages/contracts`: Zod schemas for API + events, exported as TS source (no build) | Single source of truth for validation, types, OpenAPI and the frontend client (Altair pattern). Contracts only: no models, no logic. |
| D3 | One database per service | Data ownership; services share data through APIs and events, never tables. |
| D4 | **Embedded outbox**: `pendingEvents[]` inside the booking document, written in the same single-document write as the booking change | Mongo writes to one document are atomic, so we get the outbox guarantee without a replica set or transactions. Limit: works only while one booking is the consistency boundary. |
| D5 | Relay claims a booking with `findOneAndUpdate` + `outboxLockedUntil`, sends, then `$pull`s the sent events | Safe with several pods. A crash between send and `$pull` re-sends, so delivery is at-least-once by design. |
| D6 | SQS standard queue + DLQ, visibility 30s, long poll 20s | At-least-once delivery, so the consumer must be idempotent. FIFO dedup only covers 5 minutes, so it doesn't replace idempotency. |
| D7 | Idempotent consumer: unique `notifications.eventId` plus a status-aware retry (see R2) | No duplicate notifications on redelivery, and no lost notifications after a crash. |
| D8 | Reminder job reads data through the booking-service internal API (option A) | Keeps D3; the Lambda checks the response against the contract. Deterministic eventId `reminder:{bookingId}:{startsAt}`. |
| D9 | Express 5, Node 24 LTS, AWS SDK v3, pino, Zod-validated config | Current defaults; Express 5 sends async errors to the error handler without wrappers. |
| D10 | JWT access token (1h, HS256 pinned, claims only `sub` + `ver`), per-user `tokenVersion` for revocation, bcrypt via `bcryptjs` (pure JS, so no native build step), roles customer/admin read from the DB per request | Mirrors the Go RBAC experience. Refresh tokens left out on purpose. |
| D11 | Jest + Supertest + mongodb-memory-server + aws-sdk-client-mock | User's requested stack; the most common in Node job ads. |
| D12 | Services bundled with tsup for Docker; multi-stage, non-root images | Small images that contain only that service. |

## Event contract

```ts
{
  eventId: string,        // uuid, or deterministic for reminders
  type: "booking.created" | "booking.cancelled" | "booking.reminder",
  version: 1,
  occurredAt: string,     // ISO UTC
  correlationId: string,  // from the originating HTTP request id
  source: "booking-service" | "reminder-job",
  data: {
    bookingId, serviceId, serviceName, startsAt,
    customer: { id, name, email }   // event-carried state (see R7)
  }
}
```

## Data model (Mongo)

| Collection | Fields | Indexes |
|---|---|---|
| users | email (lowercased), passwordHash, name, role, timestamps | unique `email` |
| services | name, description, durationMinutes, priceCents, active, timestamps | `{active, name, _id}` |
| bookings | userId, serviceId, startsAt, endsAt (UTC), status `confirmed\|cancelled`, attachments[], pendingEvents[], outboxLockedUntil, timestamps | partial unique `{serviceId, startsAt}` where confirmed; `{userId, startsAt}`; `{status, startsAt}`; an index for finding bookings with pending events |
| notifications | eventId, type, bookingId, channel, recipient, status `processing\|sent\|failed`, attempts, lastError, sentAt, createdAt | unique `eventId`; TTL on `createdAt` (90 days) |

## API (booking-service, `/api/v1`)

| Method | Path | Auth |
|---|---|---|
| POST | /auth/register (always creates a customer) | public |
| POST | /auth/login | public, rate-limited |
| GET | /auth/me | user |
| GET | /services | public |
| POST, PATCH | /services, /services/:id | admin |
| GET | /bookings (own; admin sees all) `?page&limit&status` | user |
| POST | /bookings | user |
| GET | /bookings/:id | owner/admin |
| POST | /bookings/:id/cancel | owner/admin |
| POST | /bookings/:id/attachments/upload-url | owner |
| POST | /bookings/:id/attachments (confirm) | owner |
| GET | /bookings/:id/attachments/:attachmentId/download-url | owner/admin |
| GET | /internal/bookings?date=YYYY-MM-DD | x-internal-key |
| GET | /health/live, /health/ready, /docs, /openapi.json | public |

notification-service: `GET /health/live`, `GET /health/ready`, `GET /api/v1/notifications?bookingId` (admin).

## Folder structure

```
bookit/
├── apps/
│   ├── booking-service/
│   │   ├── src/
│   │   │   ├── app.ts  server.ts  config.ts  db.ts
│   │   │   ├── middleware/      # auth, validate, error-handler, request-id
│   │   │   ├── modules/{auth,users,services,bookings,attachments,internal}/
│   │   │   ├── outbox/          # relay, sqs publisher
│   │   │   ├── openapi/
│   │   │   └── lib/             # errors, pagination, logger, clock
│   │   ├── scripts/seed.ts      # admin user + sample services
│   │   ├── test/{unit,integration}/
│   │   └── Dockerfile
│   ├── notification-service/
│   │   ├── src/{consumer,notifications,notifiers}/  app.ts  server.ts  config.ts
│   │   ├── test/
│   │   └── Dockerfile
│   ├── reminder-job/
│   │   └── src/
│   │       ├── run-reminders.ts # pure logic: fetch → build events → send
│   │       ├── lambda.ts        # Lambda entry (EventBridge)
│   │       └── cli.ts           # k8s CronJob entry
│   └── web/                     # Vite + React + TS
├── packages/
│   └── contracts/src/{api/*,events.ts}
├── infra/
│   ├── localstack/init-aws.sh
│   ├── iam/*.json
│   └── k8s/                     # kustomize base
├── docs/adr/                    # short ADRs for D1, D4, D8 …
├── .github/workflows/ci.yml
├── docker-compose.yml
├── package.json  pnpm-workspace.yaml  tsconfig.base.json  eslint.config.js
├── .env.example
└── README.md
```

## Testing strategy

Test behaviour that would hurt if it broke, not every function. Most tests go through HTTP with Supertest (the "testing trophy": integration first), because that is how clients use the API and it survives refactors.

**Always test:**
- Business rules: slot grid and double booking (R1), cancel rules, pagination limits.
- Security: authentication, roles, ownership checks (R6), operator injection (R8), login rate limit.
- Reliability: the outbox write and relay, the idempotent consumer (R2), poison-message handling (R3).
- Each contract boundary once: request validation gives a 400, and responses don't leak fields such as `passwordHash`.

**Unit-test only** pure logic with many cases (e.g. slot calculation, error classification).

**Don't test:** framework or library behaviour (Express routing, helmet's header list), plain wiring, or trivial code. One happy path plus the meaningful failure cases per endpoint; no coverage target.

## Milestones

- [ ] **a.** Booking service: monorepo scaffold, contracts, Express setup, models, auth, CRUD, validation, embedded outbox write, tests
- [ ] **b.** Docker Compose + LocalStack; S3 attachments (pre-signed POST)
- [ ] **c.** Outbox relay → SQS; notification-service with idempotent consumer
- [ ] **d.** Reminder job (Lambda + CLI entry)
- [ ] **e.** React frontend
- [ ] **f.** Kubernetes manifests on minikube (reminder runs as a CronJob)
- [ ] **g.** GitHub Actions CI (path filters) + README with diagram and setup steps
- [ ] **End:** CV entry + 2-minute verbal walkthrough

## Architecture review: accepted changes (approved 2026-12-07)

| # | Gap | Proposal |
|---|---|---|
| R1 | Unique `{serviceId, startsAt}` doesn't stop *overlapping* bookings (10:00–11:00 vs 10:30) | Fixed slots: `startsAt` must sit on the service's `durationMinutes` grid within opening hours, one booking per slot. Then the exact-match index is correct. Overlap/range checks are explained as the next step. |
| R2 | Consumer flow "insert → send → mark sent": if it crashes after insert but before send, the redelivery hits a duplicate key and skips, so **the notification is never sent** | Status-aware handling: on duplicate key, if `sent` → ack; if `processing` → retry the send. Honest framing: effectively-once; a crash between send and mark can still duplicate, since exactly-once to an external system is impossible. |
| R3 | Poison messages: a schema-invalid message is retried 5 times before reaching the DLQ | Classify errors: non-retryable (bad schema, unknown type/version) → record `failed` and delete; retryable (network, SNS) → leave it for redelivery and eventually the DLQ. |
| R4 | A pre-signed **PUT** can't enforce file size | Pre-signed **POST** with `content-length-range` and a content-type allowlist. Key generated by the server (`bookings/{id}/{uuid}`), never by the client. S3 lifecycle rule expires unconfirmed uploads. |
| R5 | LocalStack can't run a Lambda inside minikube (it needs a Docker socket; the Kubernetes executor is a paid feature) | Reminder logic in a pure function with two entrypoints: Lambda (Compose/LocalStack) and CLI (k8s CronJob). This also shows the code is portable. |
| R6 | Object-level authorization (IDOR): a customer reading or cancelling someone else's booking | Ownership check in the service layer for every `:id` route, with tests for it. |
| R7 | The notification service needs the customer's email but must not read the booking DB | Event-carried state: put the customer name/email snapshot in the event. Trade-off: PII sits in the queue (documented). SNS fans out to subscribers; real per-user email would use SES. |
| R8 | NoSQL operator injection (`{"email": {"$gt": ""}}`) | Strict Zod objects reject it, plus Mongoose `sanitizeFilter` as defence in depth. Good Mongo-vs-SQL talking point. |
| R9 | Security baseline missing | helmet, CORS allowlist, JSON body limit, rate limit on login, generic login error (no user enumeration), JWT alg pinned. |
| R10 | Tracing across async hops | `x-request-id` → `correlationId` in the event → consumer logs, so one id traces HTTP → SQS → notification. |
| R11 | No schema migrations in Mongo (vs goose) | `autoIndex` off outside dev; an explicit `syncIndexes` script runs on deploy. Explained against goose. |
| R12 | Admin bootstrap | Register always creates customers; a seed script creates the admin. |
| R13 | Time zones and "tomorrow" | Store UTC; "tomorrow" = next UTC calendar day (configurable later); clock injected for tests. |
| R14 | Error format | RFC 9457 `application/problem+json`, with Zod issues mapped to `errors[]`. |
| R15 | Kubernetes production basics | Readiness/liveness probes, resource requests/limits, non-root `securityContext`, graceful SIGTERM; note that Secrets are only base64 (real setup: External Secrets / Secrets Manager). |
| R16 | Decisions are invisible to reviewers | `docs/adr/` with short ADRs (monorepo, embedded outbox, internal API, pre-signed POST). |
| R17 | Frontend token storage | Bearer token in `sessionStorage`, with the XSS trade-off documented; httpOnly cookie + CSRF as the alternative. |

**Stretch (only if time):** `Idempotency-Key` header on `POST /bookings`, a Compose end-to-end smoke test in CI, commitlint in CI, Prometheus `/metrics`.

## Risks

- **LocalStack licensing:** check at milestone b whether the image now needs a (free) auth token.
- **IAM is not enforced by LocalStack Community.** The policies are accurate documentation, mapped to EKS Pod Identity / IRSA in real AWS.
- **Lambda → booking-service in LocalStack** needs `LAMBDA_DOCKER_NETWORK`. Fallback: invoke it manually with `awslocal`.
- **Rate limit behind a proxy:** set `trust proxy` to the exact hop count (never `true`) when adding the ingress in milestone f; otherwise all clients share one IP, or spoofed `X-Forwarded-For` headers bypass the limit.

## Out of scope

Refresh tokens, payments, rescheduling, multi-tenant, real email/SMS delivery, malware scanning of uploads, real AWS deployment.
