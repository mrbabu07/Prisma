import { Role } from "@prisma/client";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, authorize } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { AppError } from "../../utils/AppError";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { reviewSchema } from "./review.schema";

const router = Router();

router.post("/", authenticate, authorize(Role.TENANT), validateRequest({ body: reviewSchema }), catchAsync(async (req, res) => {
  const lease = await prisma.lease.findFirst({ where: { tenantId: req.user!.id, propertyId: req.body.propertyId } });
  if (!lease) throw new AppError(403, "Only tenants with lease history can review this property");
  const review = await prisma.review.upsert({
    where: { propertyId_tenantId: { propertyId: req.body.propertyId, tenantId: req.user!.id } },
    create: { ...req.body, tenantId: req.user!.id },
    update: { rating: req.body.rating, comment: req.body.comment },
    include: { tenant: { select: { id: true, name: true } } },
  });
  sendResponse(res, { statusCode: 201, message: "Review saved successfully", data: review });
}));

export const reviewRouter = router;
