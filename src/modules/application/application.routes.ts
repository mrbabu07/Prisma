import { ApplicationStatus, PropertyStatus, Role } from "@prisma/client";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, authorize } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { AppError } from "../../utils/AppError";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { applicationIdSchema, createApplicationSchema, decideApplicationSchema } from "./application.schema";

const router = Router();
const applicationInclude = {
  property: { include: { owner: { select: { id: true, name: true, email: true } } } },
  tenant: { select: { id: true, name: true, email: true, phone: true } },
  lease: true,
} as const;

router.use(authenticate);

router.post("/", authorize(Role.TENANT), validateRequest({ body: createApplicationSchema }), catchAsync(async (req, res) => {
  const property = await prisma.property.findUnique({ where: { id: req.body.propertyId } });
  if (!property) throw new AppError(404, "Property was not found");
  if (property.status !== PropertyStatus.AVAILABLE) throw new AppError(409, "Property is not available for applications");

  const application = await prisma.application.create({
    data: { ...req.body, tenantId: req.user!.id },
    include: applicationInclude,
  });
  sendResponse(res, { statusCode: 201, message: "Rental application submitted successfully", data: application });
}));

router.get("/mine", authorize(Role.TENANT), catchAsync(async (req, res) => {
  const applications = await prisma.application.findMany({
    where: { tenantId: req.user!.id }, include: applicationInclude, orderBy: { createdAt: "desc" },
  });
  sendResponse(res, { message: "Your applications were retrieved successfully", data: applications });
}));

router.get("/received", authorize(Role.LANDLORD), catchAsync(async (req, res) => {
  const applications = await prisma.application.findMany({
    where: { property: { ownerId: req.user!.id } }, include: applicationInclude, orderBy: { createdAt: "desc" },
  });
  sendResponse(res, { message: "Received applications were retrieved successfully", data: applications });
}));

router.patch("/:id/status", authorize(Role.LANDLORD), validateRequest({ params: applicationIdSchema, body: decideApplicationSchema }), catchAsync(async (req, res) => {
  const application = await prisma.application.findUnique({ where: { id: String(req.params.id) }, include: { property: true } });
  if (!application) throw new AppError(404, "Application was not found");
  if (application.property.ownerId !== req.user!.id) throw new AppError(403, "You can only decide applications for your properties");
  if (application.status !== ApplicationStatus.PENDING) throw new AppError(409, "This application has already been decided");

  if (req.body.status === ApplicationStatus.REJECTED) {
    const rejected = await prisma.application.update({ where: { id: application.id }, data: { status: ApplicationStatus.REJECTED }, include: applicationInclude });
    return sendResponse(res, { message: "Application rejected successfully", data: rejected });
  }

  const approved = await prisma.$transaction(async (tx) => {
    const currentProperty = await tx.property.findUnique({ where: { id: application.propertyId } });
    if (currentProperty?.status !== PropertyStatus.AVAILABLE) throw new AppError(409, "Property is no longer available");

    await tx.application.updateMany({
      where: { propertyId: application.propertyId, id: { not: application.id }, status: ApplicationStatus.PENDING },
      data: { status: ApplicationStatus.REJECTED },
    });
    await tx.property.update({ where: { id: application.propertyId }, data: { status: PropertyStatus.RENTED } });
    return tx.application.update({
      where: { id: application.id },
      data: {
        status: ApplicationStatus.APPROVED,
        lease: { create: {
          startDate: req.body.startDate!, endDate: req.body.endDate!,
          monthlyRent: application.property.rent, securityFee: application.property.securityFee,
          propertyId: application.propertyId, tenantId: application.tenantId,
        } },
      },
      include: applicationInclude,
    });
  });
  sendResponse(res, { message: "Application approved and lease created successfully", data: approved });
}));

router.patch("/:id/cancel", authorize(Role.TENANT), validateRequest({ params: applicationIdSchema }), catchAsync(async (req, res) => {
  const application = await prisma.application.findUnique({ where: { id: String(req.params.id) } });
  if (!application) throw new AppError(404, "Application was not found");
  if (application.tenantId !== req.user!.id) throw new AppError(403, "You can only cancel your own applications");
  if (application.status !== ApplicationStatus.PENDING) throw new AppError(409, "Only pending applications can be cancelled");
  const cancelled = await prisma.application.update({ where: { id: application.id }, data: { status: ApplicationStatus.CANCELLED }, include: applicationInclude });
  sendResponse(res, { message: "Application cancelled successfully", data: cancelled });
}));

export const applicationRouter = router;
