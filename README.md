# BookIt

A small appointment-booking platform built as microservices, to learn Node.js, Express, MongoDB, AWS (via LocalStack), Kubernetes and CI end to end.

> **Status:** work in progress. The booking service's foundation and authentication are done; see [Progress](#progress).

## What it will do

Customers book time slots for services (e.g. a haircut); admins manage the services. Booking events flow through SQS to a notification service, and a scheduled job sends reminders.

| Part | Tech |
|---|---|
| `booking-service` | Express 5, TypeScript, Mongoose, Zod, JWT |
| `notification-service` | Idempotent SQS consumer, SNS |
| `reminder-job` | AWS Lambda, also run as a Kubernetes CronJob |
| `web` | React + Vite |
| Infrastructure | Docker Compose, LocalStack, minikube, GitHub Actions |

The architecture diagram, design decisions and their trade-offs are in [PLAN.md](PLAN.md).

## Progress

- [ ] **a.** Booking service (in progress)
  - [x] App skeleton: security headers, CORS allow-list, problem+json errors, health checks, structured logs with request ids, graceful shutdown
  - [x] Auth: register, login, `/auth/me`; bcrypt, JWT with per-user revocation, login rate limit
  - [ ] Services, bookings, pagination, OpenAPI docs
- [ ] **b.** Docker Compose + LocalStack, S3 attachments
- [ ] **c.** SQS outbox relay + notification service
- [ ] **d.** Reminder job (Lambda + CLI)
- [ ] **e.** React frontend
- [ ] **f.** Kubernetes (minikube)
- [ ] **g.** CI + full README

## Running it

Requirements: Node 24 and pnpm 11.

```bash
pnpm install
pnpm test          # all tests; the first run downloads a MongoDB binary (~80 MB)
pnpm typecheck
pnpm lint
```

To run the booking service locally you need MongoDB on `localhost:27017`, for example:

```bash
docker run -d --name bookit-mongo -p 27017:27017 mongo:8.0
cp apps/booking-service/.env.example apps/booking-service/.env   # then set JWT_SECRET
pnpm --filter @bookit/booking-service dev                         # http://localhost:4000/health/live
```

Docker Compose for the whole stack arrives in milestone b.

## Repository layout

```
apps/booking-service/   Express API (auth, services, bookings)
packages/contracts/     Zod schemas shared by the services and the frontend
PLAN.md                 architecture, decisions, milestones
```

## License

[MIT](LICENSE)
