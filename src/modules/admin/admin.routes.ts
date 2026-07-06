import { Role } from "@prisma/client";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, authorize } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { AppError } from "../../utils/AppError";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { adminListQuerySchema, userIdSchema, userStatusSchema } from "./admin.schema";

const router = Router();
router.use(authenticate, authorize(Role.ADMIN));

router.get("/dashboard", catchAsync(async (_req, res) => {
  const [users, properties, applications, activeLeases, paid] = await prisma.$transaction([
    prisma.user.count(), prisma.property.count(), prisma.application.count(),
    prisma.lease.count({ where: { status: "ACTIVE" } }),
    prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amount: true }, _count: true }),
  ]);
  sendResponse(res, { message: "Admin dashboard retrieved successfully", data: {
    users, properties, applications, activeLeases,
    completedPayments: paid._count, totalRevenue: paid._sum.amount ?? 0,
  } });
}));

router.get("/users", validateRequest({ query: adminListQuerySchema }), catchAsync(async (req, res) => {
  const { page, limit, role } = req.query as any;
  const where = { role };
  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({ where, select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true }, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" } }),
    prisma.user.count({ where }),
  ]);
  sendResponse(res, { message: "Users retrieved successfully", data: users, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}));

router.patch("/users/:id/status", validateRequest({ params: userIdSchema, body: userStatusSchema }), catchAsync(async (req, res) => {
  const userId = String(req.params.id);
  if (userId === req.user!.id && !req.body.isActive) throw new AppError(400, "You cannot deactivate your own admin account");
  const user = await prisma.user.update({
    where: { id: userId }, data: { isActive: req.body.isActive },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });
  sendResponse(res, { message: `User ${user.isActive ? "activated" : "deactivated"} successfully`, data: user });
}));

router.get("/payments", catchAsync(async (_req, res) => {
  const payments = await prisma.payment.findMany({
    include: { tenant: { select: { id: true, name: true, email: true } }, lease: { include: { property: true } } },
    orderBy: { createdAt: "desc" },
  });
  sendResponse(res, { message: "Payments retrieved successfully", data: payments });
}));

export const adminRouter = router;
