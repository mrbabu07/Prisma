import { PaymentStatus, Role } from "@prisma/client";
import { Router, type RequestHandler } from "express";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { stripe } from "../../config/stripe";
import { authenticate, authorize } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { AppError } from "../../utils/AppError";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { createCheckoutSchema, sessionIdSchema } from "./payment.schema";

const router = Router();

const requireStripe = () => {
  if (!stripe) throw new AppError(503, "Stripe is not configured on this server");
  return stripe;
};

router.use(authenticate);

router.post("/checkout", authorize(Role.TENANT), validateRequest({ body: createCheckoutSchema }), catchAsync(async (req, res) => {
  const lease = await prisma.lease.findUnique({ where: { id: req.body.leaseId }, include: { property: true } });
  if (!lease) throw new AppError(404, "Lease was not found");
  if (lease.tenantId !== req.user!.id) throw new AppError(403, "You can only pay for your own lease");
  if (lease.status !== "ACTIVE") throw new AppError(409, "Payments can only be created for an active lease");

  const payment = await prisma.payment.create({
    data: { amount: lease.monthlyRent, leaseId: lease.id, tenantId: req.user!.id },
  });
  const checkout = await requireStripe().checkout.sessions.create({
    mode: "payment",
    customer_email: req.user!.email,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: payment.currency,
        unit_amount: Math.round(Number(payment.amount) * 100),
        product_data: { name: `Monthly rent: ${lease.property.title}`, description: lease.property.address },
      },
    }],
    metadata: { paymentId: payment.id, leaseId: lease.id, tenantId: req.user!.id },
    success_url: `${env.CLIENT_URL}/payments/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/payments/cancelled`,
  });
  const saved = await prisma.payment.update({ where: { id: payment.id }, data: { stripeSessionId: checkout.id } });
  sendResponse(res, { statusCode: 201, message: "Stripe checkout session created successfully", data: { payment: saved, checkoutUrl: checkout.url } });
}));

router.get("/mine", authorize(Role.TENANT), catchAsync(async (req, res) => {
  const payments = await prisma.payment.findMany({
    where: { tenantId: req.user!.id }, include: { lease: { include: { property: true } } }, orderBy: { createdAt: "desc" },
  });
  sendResponse(res, { message: "Payment history retrieved successfully", data: payments });
}));

router.get("/confirm/:sessionId", authorize(Role.TENANT, Role.ADMIN), validateRequest({ params: sessionIdSchema }), catchAsync(async (req, res) => {
  const sessionId = String(req.params.sessionId);
  const payment = await prisma.payment.findUnique({ where: { stripeSessionId: sessionId } });
  if (!payment) throw new AppError(404, "Payment was not found");
  if (req.user!.role !== Role.ADMIN && payment.tenantId !== req.user!.id) throw new AppError(403, "You cannot access this payment");

  const session = await requireStripe().checkout.sessions.retrieve(sessionId);
  const updated = session.payment_status === "paid"
    ? await prisma.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.PAID, paidAt: payment.paidAt ?? new Date(), stripePaymentIntentId: String(session.payment_intent) },
    })
    : payment;
  sendResponse(res, { message: "Payment status confirmed successfully", data: updated });
}));

export const stripeWebhookHandler: RequestHandler = async (req, res, next) => {
  try {
    const signature = req.headers["stripe-signature"];
    if (!signature || !env.STRIPE_WEBHOOK_SECRET) throw new AppError(400, "Stripe webhook signature configuration is missing");
    const event = requireStripe().webhooks.constructEvent(req.body, signature, env.STRIPE_WEBHOOK_SECRET);

    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object;
      const paymentId = session.metadata?.paymentId;
      if (paymentId) {
        await prisma.payment.updateMany({
          where: { id: paymentId, status: PaymentStatus.PENDING },
          data: { status: PaymentStatus.PAID, paidAt: new Date(), stripePaymentIntentId: String(session.payment_intent) },
        });
      }
    } else if (event.type === "checkout.session.async_payment_failed") {
      const paymentId = event.data.object.metadata?.paymentId;
      if (paymentId) await prisma.payment.updateMany({ where: { id: paymentId, status: PaymentStatus.PENDING }, data: { status: PaymentStatus.FAILED } });
    }
    res.json({ success: true, message: "Webhook received", data: { received: true } });
  } catch (error) {
    next(error);
  }
};

export const paymentRouter = router;
