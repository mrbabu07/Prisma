# Stripe Payment Setup

RentNest uses hosted Stripe Checkout. A tenant supplies only a lease ID; the API reads the authoritative monthly rent from that lease and creates a pending `Payment` record before requesting a Stripe session.

## Local Test Mode

1. Copy the Stripe test secret (`sk_test_...`) into `STRIPE_SECRET_KEY`.
2. Install and authenticate the Stripe CLI.
3. Forward Stripe events to the local API:

```bash
stripe listen --forward-to localhost:5000/api/v1/payments/webhook
```

4. Copy the displayed `whsec_...` value into `STRIPE_WEBHOOK_SECRET` and restart the API.
5. Login as the seeded tenant, obtain an active lease, and call `POST /api/v1/payments/checkout` with its ID.
6. Open the returned `checkoutUrl` and use Stripe test card `4242 4242 4242 4242`, any future expiry, and any CVC.
7. Check `GET /api/v1/payments/mine` or `GET /api/v1/payments/confirm/:sessionId` for `PAID` status.

## Production/Test Deployment

Create a webhook endpoint in the Stripe dashboard using:

```text
https://YOUR_API_HOST/api/v1/payments/webhook
```

Subscribe to:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`

Store its signing secret in `STRIPE_WEBHOOK_SECRET`. Never expose `STRIPE_SECRET_KEY` or the webhook secret in Git, Swagger examples, screenshots, or the demo video.

## Status Integrity

- `PENDING` is created before checkout.
- `PAID` is set from a verified webhook or direct Stripe session confirmation.
- `FAILED` is set from Stripe's asynchronous payment failure event.
- Webhook updates are idempotent and only transition pending records.
- Stripe session IDs and payment intent IDs are unique in PostgreSQL.
