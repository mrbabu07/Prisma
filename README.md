# RentNest Backend

RentNest is a role-based rental property REST API for tenants, landlords, and administrators. It provides property discovery, rental applications, transactional lease creation, verified reviews, and real Stripe Checkout payments.

## Technology

- Node.js, Express 5, and TypeScript
- PostgreSQL, Prisma ORM, migrations, and idempotent seed data
- JWT authentication, bcrypt password hashing, and role/ownership authorization
- Zod validation and consistent JSON errors
- Stripe Checkout, signed webhooks, and payment status tracking
- OpenAPI 3.0 and Swagger UI
- Vitest and Supertest

## Local Setup

Requirements: Node.js 20+ and PostgreSQL.

```bash
npm install
cp .env.example .env
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

Update `DATABASE_URL`, `JWT_SECRET`, and Stripe values in `.env` before running the API. The local server starts at `http://localhost:5000`.

## Documentation

- Swagger UI: `http://localhost:5000/api-docs`
- OpenAPI JSON: `http://localhost:5000/api-docs.json`
- Health check: `http://localhost:5000/health`
- API prefix: `http://localhost:5000/api/v1`

Use the Swagger **Authorize** button with the JWT returned by login. Every protected request needs `Authorization: Bearer <token>`.

## Seed Credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@rentnest.com` | `Admin123!` |
| Landlord | `landlord@rentnest.com` | `Demo123!` |
| Tenant | `tenant@rentnest.com` | `Demo123!` |

The admin email and password come from `ADMIN_EMAIL` and `ADMIN_PASSWORD`; the values above are the defaults in `.env.example`. Use a strong deployment password and provide that value in the assignment submission.

## API Overview

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/auth/register` | Public tenant/landlord registration |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authenticated |
| GET | `/properties` | Public, filtered and paginated |
| GET | `/properties/:id` | Public |
| POST | `/properties` | Landlord |
| PATCH | `/properties/:id` | Owner or admin |
| DELETE | `/properties/:id` | Owner or admin |
| POST | `/applications` | Tenant |
| GET | `/applications/mine` | Tenant |
| GET | `/applications/received` | Landlord |
| PATCH | `/applications/:id/status` | Property owner |
| PATCH | `/applications/:id/cancel` | Applicant |
| GET | `/leases` | Tenant or landlord |
| POST | `/payments/checkout` | Tenant |
| GET | `/payments/mine` | Tenant |
| GET | `/payments/confirm/:sessionId` | Payment owner or admin |
| POST | `/payments/webhook` | Signed Stripe webhook |
| POST | `/reviews` | Tenant with lease history |
| GET | `/admin/dashboard` | Admin |
| GET | `/admin/users` | Admin |
| PATCH | `/admin/users/:id/status` | Admin |
| GET | `/admin/payments` | Admin |

Full request schemas, filters, status codes, and responses are available in Swagger.

## Error Contract

Validation, authentication, authorization, conflicts, missing records, unknown routes, and unexpected errors use one shape:

```json
{
  "success": false,
  "message": "Validation failed",
  "errorDetails": [
    { "field": "email", "message": "Invalid email" }
  ]
}
```

## Useful Commands

```bash
npm run dev              # Development server with reload
npm run build            # TypeScript production build
npm test                 # Integration tests
npm run prisma:migrate   # Create/apply a development migration
npm run prisma:deploy    # Apply checked-in migrations in production
npm run prisma:seed      # Seed admin and demo records
```

## Deployment

`render.yaml` defines the API and managed PostgreSQL database for a Render Blueprint. Configure `CLIENT_URL`, `API_BASE_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `ADMIN_PASSWORD` in Render. After deployment, register the public `/api/v1/payments/webhook` URL in Stripe.

## Submission Checklist

- Add the GitHub repository URL.
- Add the deployed API URL.
- Submit the deployed `/api-docs` URL.
- Record a 3-5 minute demo showing all three roles, CRUD, validation errors, and Stripe payment.
- Submit the deployed admin email and password.
